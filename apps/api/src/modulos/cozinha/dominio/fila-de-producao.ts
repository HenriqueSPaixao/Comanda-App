import type { DadosDaComanda } from '@comanda/contratos';
import { exigir } from '../../../comum/dominio/erro-de-dominio';
import { novoId } from '../../../comum/dominio/id';
import { ComandaDeProducao, type ResumoDaComanda, type TemposPrevistos } from './comanda-de-producao';

export interface VisaoDaFila {
  /** Na ordem da fila: o próximo é o primeiro (trilho da KD-01). */
  naFila: ResumoDaComanda[];
  /** Prontos ainda na loja, do mais antigo para o mais novo (faixa E da KD-01). */
  prontos: ResumoDaComanda[];
}

/** Fila única da loja para todos os canais (RF-69); pedido novo entra no fim (RF-70). */
export class FilaDeProducao {
  private constructor(
    readonly id: string,
    readonly idLoja: string,
    private temposPrevistos: TemposPrevistos,
    private readonly comandas: ComandaDeProducao[],
  ) {}

  static criar(idLoja: string): FilaDeProducao {
    return new FilaDeProducao(novoId(), idLoja, { Preparando: 15, NoForno: 12 }, []);
  }

  static reconstituir(dados: {
    id: string;
    idLoja: string;
    temposPrevistos: TemposPrevistos;
    comandas: ComandaDeProducao[];
  }): FilaDeProducao {
    return new FilaDeProducao(dados.id, dados.idLoja, { ...dados.temposPrevistos }, [...dados.comandas]);
  }

  get todasAsComandas(): readonly ComandaDeProducao[] {
    return this.comandas;
  }

  definirTemposPrevistos(tempos: TemposPrevistos): void {
    exigir(
      Object.values(tempos).every((t) => Number.isInteger(t) && t > 0),
      'TEMPO_INVALIDO',
      'Os tempos previstos devem ser números inteiros de minutos.',
    );
    this.temposPrevistos = { ...tempos };
  }

  /** DC-19, 2. Evento repetido não duplica a comanda: devolve falso. */
  incluir(dados: DadosDaComanda, agora: Date): boolean {
    if (this.comandas.some((c) => c.idPedido === dados.idPedido)) return false;
    const ultima = this.comandas.reduce((max, c) => Math.max(max, c.posicao), 0);
    this.comandas.push(ComandaDeProducao.criar(dados, ultima + 1, agora));
    return true;
  }

  /** DC-21, 2. Devolve verdadeiro quando a comanda fica pronta. */
  avancar(idPedido: string, agora: Date): boolean {
    const comanda = this.comandas.find((c) => c.idPedido === idPedido);
    exigir(comanda, 'COMANDA_INEXISTENTE', 'Pedido não está na fila da cozinha.');
    return comanda.avancar(agora, this.temposPrevistos);
  }

  /**
   * DC-29: o pedido saiu para entrega (EntregaIniciada) ou foi retirado (PedidoRetirado).
   * Pedido que não está na fila é ignorado; evento repetido devolve falso.
   */
  despachar(idPedido: string, agora: Date): boolean {
    const comanda = this.comandas.find((c) => c.idPedido === idPedido);
    if (!comanda) return false;
    return comanda.despachar(agora);
  }

  /** DC-20, 2. */
  visao(agora: Date): VisaoDaFila {
    const naFila = this.comandas
      .filter((c) => !c.pronta)
      .sort((a, b) => a.posicao - b.posicao)
      .map((c) => c.resumo(agora));
    const prontos = this.comandas
      .filter((c) => c.pronta && !c.despachada)
      .sort((a, b) => (a.prontaEm?.getTime() ?? 0) - (b.prontaEm?.getTime() ?? 0))
      .map((c) => c.resumo(agora));
    return { naFila, prontos };
  }
}
