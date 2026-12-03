import type { EntregaConcluida, EntregaIniciada, EntregaMalSucedida, PedidoCancelado, ResumoParaEntrega } from '@comanda/contratos';
import { exigir } from '../../../comum/dominio/erro-de-dominio';
import { novoId } from '../../../comum/dominio/id';
import { Quantia } from '../../../comum/dominio/quantia';
import { Telefone } from '../../../comum/dominio/telefone';
import type { EntregaDoFechamento, FachadaDeEntregas, FachadaDePedidos } from '../../../comum/fachadas';
import { type CanalTempoReal, salaDaFila } from '../../../comum/infra/canal-tempo-real';
import { tenantAtual } from '../../../comum/infra/contexto-do-tenant';
import { ConflitoDeVersao } from '../../../comum/infra/erros';
import { Entrega, type ResultadoDaEntrega, type VisaoDaEntrega } from '../dominio/entrega';
import { Entregador } from '../dominio/entregador';
import { linkDoWhatsApp, mensagemDoEntregador } from '../dominio/mensagem-do-entregador';
import type { RepositorioDeEntregas, SessaoDeEntregas } from '../infra/repositorio-de-entregas';

/** Um dos entregadores guardados, ou um novo (nome e WhatsApp digitados no envio). */
export type EscolhaDoEntregador = { id: string } | { nome: string; telefone: string };

export interface PedidoDeEnvio {
  idsPedidos: string[];
  entregador: EscolhaDoEntregador;
}

export interface VisaoDoEntregador {
  id: string;
  nome: string;
  telefone: string;
}

/** O que o painel recebe ao enviar: o link que abre o WhatsApp com a mensagem pronta. */
export interface EnvioAoEntregador {
  linkDoWhatsApp: string;
  mensagem: string;
  entregador: VisaoDoEntregador;
  entregas: { idEntrega: string; idPedido: string; numero: number }[];
}

/** Uma entrega na fila do painel: quem levou, quando saiu e como terminou. */
export interface EntregaNoPainel {
  idEntrega: string;
  idPedido: string;
  numero: number;
  entregador: string;
  enviadaEm: string;
  saiuEm?: string;
  resultado?: ResultadoDaEntrega;
  motivo?: string;
}

/** Mais pedidos que isso numa mensagem só fica difícil de ler no celular do entregador. */
const MAXIMO_POR_ENVIO = 8;
/** A fila do painel mostra as entregas abertas e as das últimas 12 horas. */
const JANELA_DO_PAINEL_MS = 12 * 60 * 60 * 1000;

const visaoDoEntregador = (e: Entregador): VisaoDoEntregador => ({ id: e.id, nome: e.nome, telefone: e.telefone.digitos });

/**
 * ControladorDeEntregas: o caso de uso Realizar Entrega (UC17, DC-22 a DC-26). O painel
 * envia; o entregador usa a página do link, sem login. Os eventos saem pela outbox de
 * Entregas e mudam o Pedido e o Pagamento pelo distribuidor.
 */
export class ControladorDeEntregas implements FachadaDeEntregas {
  constructor(
    private readonly repositorio: RepositorioDeEntregas,
    private readonly pedidos: FachadaDePedidos,
    private readonly relogio: () => Date = () => new Date(),
    private readonly canal?: CanalTempoReal,
  ) {}

  /**
   * DC-22 (enviarEntrega), com o envio agrupado de 25/11/2026: vários pedidos prontos ao
   * mesmo entregador, numa mensagem só, cada um com a sua Entrega e o seu link.
   * `origem` é o endereço da loja (https://dominio), para montar os links.
   */
  async enviarEntregas(pedido: PedidoDeEnvio, origem: string): Promise<EnvioAoEntregador> {
    const ids = [...new Set(pedido.idsPedidos)];
    exigir(ids.length > 0, 'SEM_PEDIDOS', 'Escolha pelo menos um pedido para enviar.');
    exigir(ids.length <= MAXIMO_POR_ENVIO, 'ENVIO_GRANDE', `Envie no máximo ${MAXIMO_POR_ENVIO} pedidos por mensagem.`);
    // Os resumos vêm do Pedidos antes da transação de Entregas (regra R6: nada de segurar
    // a transação de um módulo esperando outro).
    const resumos: ResumoParaEntrega[] = [];
    for (const id of ids) resumos.push(await this.pedidos.resumoParaEntrega(id));

    const { entregador, criadas } = await this.repetirSeConflito(async (s, agora) => {
      const escolhido = await this.escolherEntregador(s, pedido.entregador);
      await s.salvarEntregador(escolhido, agora);
      const novas: { entrega: Entrega; token: string }[] = [];
      for (const r of resumos) {
        const aberta = await s.entregaAbertaDoPedido(r.idPedido);
        exigir(!aberta, 'PEDIDO_JA_ENVIADO', `O pedido nº ${r.numero} já está com ${aberta?.entregador.nome ?? 'outro entregador'}.`);
        const nova = Entrega.criar(r, escolhido, agora);
        await s.salvarEntrega(nova.entrega);
        novas.push(nova);
      }
      return { entregador: escolhido, criadas: novas };
    });

    const mensagem = mensagemDoEntregador(
      tenantAtual().nome,
      entregador.nome,
      criadas.map(({ entrega, token }) => {
        const v = entrega.visao();
        return {
          ...v,
          linkRota: v.linkRota ?? Entrega.montarLinkDeRota(v.endereco),
          linkDaEntrega: `${origem}/entrega/${token}`,
        };
      }),
    );
    this.avisarFila();
    return {
      linkDoWhatsApp: linkDoWhatsApp(entregador.telefone, mensagem),
      mensagem,
      entregador: visaoDoEntregador(entregador),
      entregas: criadas.map(({ entrega }) => ({ idEntrega: entrega.id, idPedido: entrega.idPedido, numero: entrega.numeroDoPedido })),
    };
  }

  /** DC-23: a página do entregador (EN-01). Fechada, só leitura. */
  abrirEntrega(token: string): Promise<VisaoDaEntrega> {
    return this.repositorio.emTransacao(async (s) => (await s.entregaPorToken(token)).visao());
  }

  /** DC-24: "Saí para entrega". Toque repetido não publica de novo. */
  iniciarEntrega(token: string): Promise<VisaoDaEntrega> {
    return this.mudar(token, async (s, entrega, agora) => {
      if (!entrega.iniciar(agora)) return;
      await s.salvarEntrega(entrega);
      await s.publicar(this.evento<EntregaIniciada>('EntregaIniciada', agora, { idPedido: entrega.idPedido, idEntrega: entrega.id }), entrega.id);
    });
  }

  /** DC-25 (CO-06): "Entreguei", com o valor recebido e o troco no dinheiro. */
  registrarBaixa(token: string, recebimento: { valorRecebidoCentavos: number; trocoCentavos: number }): Promise<VisaoDaEntrega> {
    return this.mudar(token, async (s, entrega, agora) => {
      const baixa = entrega.concluir(Quantia.deCentavos(recebimento.valorRecebidoCentavos), Quantia.deCentavos(recebimento.trocoCentavos), agora);
      await s.salvarEntrega(entrega);
      await s.publicar(
        this.evento<EntregaConcluida>('EntregaConcluida', agora, {
          idPedido: entrega.idPedido,
          idEntrega: entrega.id,
          idPagamento: entrega.idPagamento,
          tipoBaixa: baixa.tipoBaixa,
          valorRecebidoCentavos: baixa.valorRecebido.centavos,
          trocoCentavos: baixa.troco.centavos,
        }),
        entrega.id,
      );
    });
  }

  /** DC-26: "Não consegui entregar". O pedido volta à fila do painel com o motivo. */
  registrarInsucesso(token: string, motivo: string): Promise<VisaoDaEntrega> {
    return this.mudar(token, async (s, entrega, agora) => {
      entrega.registrarInsucesso(motivo, agora);
      await s.salvarEntrega(entrega);
      await s.publicar(
        this.evento<EntregaMalSucedida>('EntregaMalSucedida', agora, {
          idPedido: entrega.idPedido,
          idEntrega: entrega.id,
          motivo: entrega.motivoDoInsucesso ?? motivo.trim(),
        }),
        entrega.id,
      );
    });
  }

  /** Os botões do envio, do último usado para o mais antigo. */
  listarEntregadores(): Promise<VisaoDoEntregador[]> {
    return this.repositorio.emTransacao(async (s) => (await s.entregadores()).map(visaoDoEntregador));
  }

  async atualizarEntregador(id: string, nome: string, telefone: string): Promise<VisaoDoEntregador> {
    return this.repetirSeConflito(async (s) => {
      const entregador = await s.entregador(id);
      entregador.atualizar(nome, telefone);
      await s.salvarEntregador(entregador);
      return visaoDoEntregador(entregador);
    });
  }

  async tirarEntregadorDaLista(id: string): Promise<{ nome: string }> {
    return this.repositorio.emTransacao(async (s) => {
      const entregador = await s.entregador(id);
      entregador.tirarDaLista();
      await s.salvarEntregador(entregador);
      return { nome: entregador.nome };
    });
  }

  /** A fila do painel junta isto aos pedidos pelo id do pedido (CO-D47). */
  entregasDoPainel(): Promise<EntregaNoPainel[]> {
    const desde = new Date(this.relogio().getTime() - JANELA_DO_PAINEL_MS);
    return this.repositorio.emTransacao(async (s) =>
      (await s.entregasDesde(desde)).map((e) => {
        const v: EntregaNoPainel = {
          idEntrega: e.id,
          idPedido: e.idPedido,
          numero: e.numeroDoPedido,
          entregador: e.entregador.nome,
          enviadaEm: e.enviadaEm.toISOString(),
        };
        if (e.saiuEm) v.saiuEm = e.saiuEm.toISOString();
        if (e.resultado) v.resultado = e.resultado;
        if (e.motivoDoInsucesso) v.motivo = e.motivoDoInsucesso;
        return v;
      }),
    );
  }

  /**
   * Guardado: pelo id (volta para a lista se tinha saído). Novo: o mesmo WhatsApp já
   * guardado reaproveita o registro, com o nome digitado agora.
   */
  private async escolherEntregador(s: SessaoDeEntregas, escolha: EscolhaDoEntregador): Promise<Entregador> {
    if ('id' in escolha) {
      const guardado = await s.entregador(escolha.id);
      if (!guardado.ativo) guardado.voltarParaALista(guardado.nome);
      return guardado;
    }
    const existente = await s.entregadorPorTelefone(Telefone.de(escolha.telefone).digitos);
    if (!existente) return Entregador.criar(escolha.nome, escolha.telefone);
    existente.voltarParaALista(escolha.nome);
    return existente;
  }

  private async mudar(token: string, fn: (s: SessaoDeEntregas, entrega: Entrega, agora: Date) => Promise<void>): Promise<VisaoDaEntrega> {
    const visao = await this.repetirSeConflito(async (s, agora) => {
      const entrega = await s.entregaPorToken(token);
      await fn(s, entrega, agora);
      return entrega.visao();
    });
    this.avisarFila();
    return visao;
  }

  /** Bloqueio otimista: dois toques ao mesmo tempo, o segundo relê e tenta de novo. */
  private async repetirSeConflito<T>(fn: (s: SessaoDeEntregas, agora: Date) => Promise<T>): Promise<T> {
    for (let tentativa = 1; ; tentativa++) {
      try {
        return await this.repositorio.emTransacao((s) => fn(s, this.relogio()));
      } catch (erro) {
        if (!(erro instanceof ConflitoDeVersao) || tentativa >= 3) throw erro;
      }
    }
  }

  private evento<E extends EntregaIniciada | EntregaConcluida | EntregaMalSucedida>(tipo: E['tipo'], agora: Date, dados: E['dados']): E {
    return { id: novoId(), tipo, idTenant: tenantAtual().idTenant, ocorridoEm: agora.toISOString(), dados } as E;
  }

  private avisarFila(): void {
    this.canal?.avisar({ sala: salaDaFila(tenantAtual().idTenant), evento: 'fila', dados: {} });
  }

  /**
   * UC08 (27/11/2026): a loja cancelou o pedido. A entrega aberta fecha como cancelada, e o link
   * do entregador passa a avisar. Evento repetido não muda nada (inbox).
   */
  async aoReceberPedidoCancelado(evento: PedidoCancelado): Promise<void> {
    const agora = this.relogio();
    const fechou = await this.repositorio.emTransacao(async (s) => {
      if (!(await s.registrarNaInbox(evento.id, 'entregas'))) return false;
      const entrega = await s.entregaAbertaDoPedido(evento.dados.idPedido);
      if (!entrega?.cancelar(agora)) return false;
      await s.salvarEntrega(entrega);
      return true;
    });
    if (fechou) this.canal?.avisar({ sala: salaDaFila(tenantAtual().idTenant), evento: 'fila', dados: {} });
  }

  /** Fechamento do dia (27/11/2026): as entregas concluídas no dia, com o entregador e a baixa. */
  entregasConcluidasNoDia(dia: string): Promise<EntregaDoFechamento[]> {
    return this.repositorio.emTransacao(async (s) =>
      (await s.entregasConcluidasNoDia(dia)).map((e) => ({
        idPedido: e.idPedido,
        numero: e.numeroDoPedido,
        entregador: { id: e.entregador.id, nome: e.entregador.nome, telefone: e.entregador.telefone.digitos },
        tipoBaixa: e.baixa?.tipoBaixa ?? 'JaPagoOnline',
        valorRecebidoCentavos: e.baixa?.valorRecebido.centavos ?? 0,
        trocoCentavos: e.baixa?.troco.centavos ?? 0,
      })),
    );
  }

}
