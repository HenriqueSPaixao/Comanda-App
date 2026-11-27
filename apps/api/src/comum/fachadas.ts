import type { Cobranca, EscolhaNoCombo, FormaDePagamento, ItemCotado, PromocoesDoPedido, ResumoParaEntrega } from '@comanda/contratos';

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
}

/** Pedidos → Entregas (DC-22, mensagem 1). */
export interface FachadaDePedidos {
  /** Só pedido de entrega pronto; os outros são recusados com a explicação. */
  resumoParaEntrega(idPedido: string): Promise<ResumoParaEntrega>;
}

/** Tokens de injeção das Fachadas (strings, para não importar classes de outro módulo). */
export const FACHADA_DO_CARDAPIO = 'FachadaDoCardapio';
export const FACHADA_DE_PAGAMENTOS = 'FachadaDePagamentos';
export const FACHADA_DE_PEDIDOS = 'FachadaDePedidos';
