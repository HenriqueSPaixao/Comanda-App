import type { EntregaIniciada, PedidoAptoParaProducao, PedidoCancelado, PedidoPronto, PedidoRetirado } from '@comanda/contratos';
import { novoId } from '../../../comum/dominio/id';
import { CanalTempoReal, salaDaFila } from '../../../comum/infra/canal-tempo-real';
import { tenantAtual } from '../../../comum/infra/contexto-do-tenant';
import { ConflitoDeVersao } from '../../../comum/infra/erros';
import type { AcaoEsperada } from '../dominio/comanda-de-producao';
import type { DadosDaFase } from '../dominio/fase-de-producao';
import type { VisaoDaFila } from '../dominio/fila-de-producao';
import type { RepositorioDeFilas, SessaoDaCozinha } from '../infra/repositorio-de-filas';

/**
 * ControladorDaCozinha: a Fachada do módulo Cozinha (artefato 18 §3.1) e o
 * controlador do caso de uso Acompanhar Produção (UC16, DC-19 a DC-21, DC-29).
 * Depois de gravar, avisa as telas da loja pelo canal de tempo real (RF-73).
 */
export class ControladorDaCozinha {
  constructor(
    private readonly repositorio: RepositorioDeFilas,
    private readonly canal: CanalTempoReal = new CanalTempoReal(),
    private readonly relogio: () => Date = () => new Date(),
  ) {}

  /** DC-20: KD-01 de cada estação e fila do painel. */
  consultarFila(): Promise<VisaoDaFila> {
    return this.repositorio.emTransacao(async (s) => (await s.fila()).visao(this.relogio()));
  }

  /**
   * DC-21: o toque no botão do ticket. Concluir a última fase deixa o pedido pronto e
   * publica PedidoPronto (CO-05). `esperada` é o que o tablet mostrava: se outro
   * tablet já mexeu no pedido, o toque é recusado em vez de avançar duas vezes.
   */
  avancar(idPedido: string, esperada?: AcaoEsperada): Promise<VisaoDaFila> {
    return this.mudar(async (s, agora) => {
      const fila = await s.fila();
      if (fila.avancar(idPedido, agora, esperada)) await s.publicar(this.pronto(idPedido, agora), idPedido);
      await s.salvar(fila);
      return fila.visao(agora);
    });
  }

  /** RF-71 (01/12/2026): o balcão muda a ordem da fila; os tablets veem na hora. */
  mover(idPedido: string, para: 'primeiro' | 'subir' | 'descer'): Promise<VisaoDaFila> {
    return this.mudar(async (s, agora) => {
      const fila = await s.fila();
      if (fila.mover(idPedido, para)) await s.salvar(fila);
      return fila.visao(agora);
    });
  }

  /** O painel configura as fases (decisão de 20/11/2026). */
  configurarFases(fases: DadosDaFase[]): Promise<VisaoDaFila> {
    return this.mudar(async (s, agora) => {
      const fila = await s.fila();
      fila.configurarFases(fases);
      await s.salvar(fila);
      return fila.visao(agora);
    });
  }

  /** Ambiente local: esvazia as telas da cozinha (aba Testes do painel). */
  esvaziarParaTeste(): Promise<{ removidos: number }> {
    return this.mudar(async (s, agora) => {
      const fila = await s.fila();
      const removidos = fila.esvaziarParaTeste(agora);
      await s.salvar(fila);
      return { removidos };
    });
  }

  /** DC-19: pedido apto entra no fim da fila. Evento repetido não muda nada. */
  aoReceberPedidoApto(evento: PedidoAptoParaProducao): Promise<void> {
    return this.mudarPorEvento(evento.id, async (s, agora) => {
      const fila = await s.fila();
      if (!fila.incluir(evento.dados, agora)) return false;
      await s.salvar(fila);
      return true;
    });
  }

  /** DC-29: o pedido saiu para entrega ou foi retirado; sai da faixa de prontos. */
  aoReceberSaida(evento: EntregaIniciada | PedidoRetirado): Promise<void> {
    return this.mudarPorEvento(evento.id, async (s, agora) => {
      const fila = await s.fila();
      if (!fila.despachar(evento.dados.idPedido, agora)) return false;
      await s.salvar(fila);
      return true;
    });
  }

  /** UC08 (27/11/2026): a loja cancelou o pedido; a comanda sai das telas na hora. */
  aoReceberPedidoCancelado(evento: PedidoCancelado): Promise<void> {
    return this.mudarPorEvento(evento.id, async (s, agora) => {
      const fila = await s.fila();
      if (!fila.cancelar(evento.dados.idPedido, agora)) return false;
      await s.salvar(fila);
      return true;
    });
  }

  /** Grava (repetindo se outro tablet gravou ao mesmo tempo) e avisa as telas. */
  private async mudar<T>(fn: (s: SessaoDaCozinha, agora: Date) => Promise<T>): Promise<T> {
    for (let tentativa = 1; ; tentativa++) {
      try {
        const resultado = await this.repositorio.emTransacao((s) => fn(s, this.relogio()));
        this.avisarFila();
        return resultado;
      } catch (erro) {
        if (!(erro instanceof ConflitoDeVersao) || tentativa >= 3) throw erro;
      }
    }
  }

  private async mudarPorEvento(
    idEvento: string,
    fn: (s: SessaoDaCozinha, agora: Date) => Promise<boolean>,
  ): Promise<void> {
    const mudou = await this.mudarSemAviso(async (s, agora) => {
      if (!(await s.registrarNaInbox(idEvento, 'cozinha'))) return false;
      return fn(s, agora);
    });
    if (mudou) this.avisarFila();
  }

  private async mudarSemAviso(fn: (s: SessaoDaCozinha, agora: Date) => Promise<boolean>): Promise<boolean> {
    for (let tentativa = 1; ; tentativa++) {
      try {
        return await this.repositorio.emTransacao((s) => fn(s, this.relogio()));
      } catch (erro) {
        if (!(erro instanceof ConflitoDeVersao) || tentativa >= 3) throw erro;
      }
    }
  }

  private avisarFila(): void {
    this.canal.avisar({ sala: salaDaFila(tenantAtual().idTenant), evento: 'fila', dados: {} });
  }

  private pronto(idPedido: string, agora: Date): PedidoPronto {
    return {
      id: novoId(),
      tipo: 'PedidoPronto',
      idTenant: tenantAtual().idTenant,
      ocorridoEm: agora.toISOString(),
      dados: { idPedido },
    };
  }
}
