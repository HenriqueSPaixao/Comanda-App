import type { Cobranca, DevolucaoDoPagamento, EscolhaNoCombo, FormaDePagamento, ItemCotado, PromocoesDoPedido, ResumoParaEntrega, StatusDoPagamento, TipoDeBaixa } from '@comanda/contratos';

/**
 * Fachadas que um módulo oferece aos outros (regra R1 do artefato 18).
 * Quem chama depende só destas interfaces e dos dados do pacote `contratos`, nunca
 * das classes do outro módulo. No monólito, o NestJS entrega o controlador do
 * módulo; na implantação distribuída, entra um cliente HTTP com a mesma interface.
 */

/** Cardápio → Pedidos (DC-08). */
export interface FachadaDoCardapio {
  cotar(idItem: string, idsOpcoes: string[], idSegundoSabor?: string): Promise<ItemCotado>;
  /** Preço do combo com as escolhas do cliente (RF-81). */
  cotarCombo(idCombo: string, escolhas: EscolhaNoCombo[]): Promise<ItemCotado>;
  /** Promoções sobre o pedido inteiro valendo agora: 2ª pizza e entrega grátis (RF-82). */
  promocoesDoPedido(): Promise<PromocoesDoPedido>;
}

export interface PedidoDeCobranca {
  idPedido: string;
  forma: FormaDePagamento;
  valorCentavos: number;
  trocoParaCentavos?: number;
}

/** Pagamentos → Pedidos (DC-16). */
export interface FachadaDePagamentos {
  /** Idempotente por pedido: pedir de novo devolve a mesma cobrança. */
  solicitarCobranca(pedido: PedidoDeCobranca): Promise<Cobranca>;
  consultarCobranca(idPagamento: string): Promise<Cobranca>;
  /** O gestor conferiu no gateway o Pix pago com outro valor e liberou (decisão de 26/11/2026). */
  liberarPixDivergente(idPagamento: string, quem: { id: string; nome: string }): Promise<void>;
  /** Fila e fechamento do dia (27/11/2026): a situação de vários pagamentos de uma vez. */
  situacoesDosPagamentos(ids: readonly string[]): Promise<SituacaoDoPagamento[]>;
}

export interface SituacaoDoPagamento {
  idPagamento: string;
  status: StatusDoPagamento;
  valorCentavos: number;
  valorRecebidoCentavos?: number;
  /** Quando a loja precisa devolver à mão: por quê (ex.: o gateway recusou o estorno). */
  motivoDevolucao?: string;
}

/** Plataforma → tarefas periódicas que passam loja por loja (ex.: a conferência dos Pix). */
export interface ListaDeLojas {
  todas(): Promise<{ id: string; nome: string; dominio: string }[]>;
}

/** Pedidos → Entregas (DC-22, mensagem 1). */
export interface FachadaDePedidos {
  /** Só pedido de entrega pronto; os outros são recusados com a explicação. */
  resumoParaEntrega(idPedido: string): Promise<ResumoParaEntrega>;
  /** Fechamento do dia (27/11/2026): os pedidos do dia e os de outros dias entregues hoje. */
  pedidosParaOFechamento(dia: string, idsExtras: readonly string[]): Promise<PedidoDoFechamento[]>;
}

/** O pedido como o fechamento do dia precisa (Pedidos → Relatórios, 27/11/2026). */
export interface PedidoDoFechamento {
  idPedido: string;
  numero: number;
  /** O dia da numeração (AAAA-MM-DD): é o dia da venda. */
  dia: string;
  confirmadoEm: string;
  status: 'AguardandoPagamento' | 'EmProducao' | 'Pronto' | 'SaiuParaEntrega' | 'Entregue' | 'Cancelado';
  tipo: 'Entrega' | 'Retirada';
  canal: string;
  forma: FormaDePagamento;
  modalidadeDoCartao?: 'Credito' | 'Debito';
  totalCentavos: number;
  /** A taxa que o cliente pagou (zero na entrega grátis). */
  taxaCobradaCentavos: number;
  /** A taxa do bairro, que vai para o entregador mesmo quando o cliente ganhou a entrega grátis. */
  taxaDoBairroCentavos: number;
  /** O que o cliente economizou com as promoções. */
  descontosCentavos: number;
  idPagamento?: string;
  cancelamento?: {
    motivo: 'PixExpirado' | 'PelaLoja';
    texto?: string;
    quem?: string;
    devolucao?: DevolucaoDoPagamento;
    compensacao?: string;
  };
}

/** Entregas → Relatórios (fechamento do dia, 27/11/2026). */
export interface FachadaDeEntregas {
  entregasConcluidasNoDia(dia: string): Promise<EntregaDoFechamento[]>;
}

export interface EntregaDoFechamento {
  idPedido: string;
  numero: number;
  entregador: { id: string; nome: string; telefone: string };
  tipoBaixa: TipoDeBaixa;
  valorRecebidoCentavos: number;
  trocoCentavos: number;
}

/** Tokens de injeção das Fachadas (strings, para não importar classes de outro módulo). */
export const FACHADA_DO_CARDAPIO = 'FachadaDoCardapio';
export const FACHADA_DE_PAGAMENTOS = 'FachadaDePagamentos';
export const FACHADA_DE_PEDIDOS = 'FachadaDePedidos';
export const LISTA_DE_LOJAS = 'ListaDeLojas';
export const FACHADA_DE_ENTREGAS = 'FachadaDeEntregas';
