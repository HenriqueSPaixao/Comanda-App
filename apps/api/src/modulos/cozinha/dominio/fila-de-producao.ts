import type { DadosDaComanda } from '@comanda/contratos';
import { exigir } from '../../../comum/dominio/erro-de-dominio';
import { novoId } from '../../../comum/dominio/id';
import { type AcaoEsperada, ComandaDeProducao, type ResumoDaComanda } from './comanda-de-producao';
import { type DadosDaFase, type FaseDeProducao, fasesPadrao, validarFases } from './fase-de-producao';

export interface VisaoDaFila {
  /** As fases da loja, na ordem: cada uma é uma tela de estação. */
  fases: FaseDeProducao[];
  /** Na ordem da fila: o próximo é o primeiro. Cada tela filtra a sua fase. */
  naFila: ResumoDaComanda[];
  /** Prontos ainda na loja, do mais antigo para o mais novo. */
  prontos: ResumoDaComanda[];
}

/**
 * Fila única da loja para todos os canais (RF-69); pedido novo entra no fim (RF-70).
 * As fases são da loja (decisão de 20/11/2026); dentro de uma fase, todos os tablets
 * veem a mesma fila, e quem toca "Começar" pega o pedido.
 */
export class FilaDeProducao {
  private constructor(
    readonly id: string,
    readonly idLoja: string,
    private fases: FaseDeProducao[],
    private readonly comandas: ComandaDeProducao[],
    /** Maior posição já usada, inclusive por pedidos que já saíram da fila. */
    private ultimaPosicao: number,
  ) {}

  static criar(idLoja: string): FilaDeProducao {
    return new FilaDeProducao(novoId(), idLoja, fasesPadrao(), [], 0);
  }

  static reconstituir(dados: {
    id: string;
    idLoja: string;
    fases: FaseDeProducao[];
    comandas: ComandaDeProducao[];
    ultimaPosicao?: number;
  }): FilaDeProducao {
    return new FilaDeProducao(
      dados.id,
      dados.idLoja,
      dados.fases.map((f) => ({ ...f })),
      [...dados.comandas],
      dados.ultimaPosicao ?? 0,
    );
  }

  get todasAsComandas(): readonly ComandaDeProducao[] {
    return this.comandas;
  }
  get fasesDaLoja(): readonly FaseDeProducao[] {
    return this.fases;
  }

  /** O painel define as fases. Pedidos já na fila seguem o roteiro com que entraram. */
  configurarFases(fases: readonly DadosDaFase[]): void {
    this.fases = validarFases(fases);
  }

  /** DC-19, 2. Evento repetido não duplica a comanda: devolve falso. */
  incluir(dados: DadosDaComanda, agora: Date): boolean {
    if (this.comandas.some((c) => c.idPedido === dados.idPedido)) return false;
    const posicao = Math.max(this.ultimaPosicao, ...this.comandas.map((c) => c.posicao)) + 1;
    this.comandas.push(ComandaDeProducao.criar(dados, posicao, agora, this.fases));
    this.ultimaPosicao = posicao;
    return true;
  }

  /** DC-21, 2. Devolve verdadeiro quando o pedido fica pronto. */
  avancar(idPedido: string, agora: Date, esperada?: AcaoEsperada): boolean {
    return this.comanda(idPedido).avancar(agora, esperada);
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

  /** UC08 (27/11/2026): o pedido cancelado sai das telas. Pedido que não está na fila é ignorado. */
  cancelar(idPedido: string, agora: Date): boolean {
    const comanda = this.comandas.find((c) => c.idPedido === idPedido);
    return comanda ? comanda.cancelar(agora) : false;
  }

  /** Ambiente local (gerador de testes): esvazia as telas da cozinha. Devolve quantos saíram. */
  esvaziarParaTeste(agora: Date): number {
    const naCozinha = this.comandas.filter((c) => !c.despachada);
    for (const c of naCozinha) c.descartarParaTeste(agora);
    return naCozinha.length;
  }

  /** DC-20, 2. */
  visao(agora: Date): VisaoDaFila {
    const naFila = this.comandas
      .filter((c) => !c.pronta && !c.cancelada)
      .sort((a, b) => a.posicao - b.posicao)
      .map((c) => c.resumo(agora));
    const prontos = this.comandas
      .filter((c) => c.pronta && !c.despachada && !c.cancelada)
      .sort((a, b) => (a.prontaEm?.getTime() ?? 0) - (b.prontaEm?.getTime() ?? 0))
      .map((c) => c.resumo(agora));
    return { fases: this.fases.map((f) => ({ ...f })), naFila, prontos };
  }

  private comanda(idPedido: string): ComandaDeProducao {
    const comanda = this.comandas.find((c) => c.idPedido === idPedido);
    exigir(comanda, 'COMANDA_INEXISTENTE', 'Este pedido não está na fila da cozinha.');
    return comanda;
  }
}
