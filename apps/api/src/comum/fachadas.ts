import type { Cobranca, FormaDePagamento, ItemCotado } from '@comanda/contratos';

/**
 * Fachadas que um módulo oferece aos outros (regra R1 do artefato 18).
 * Quem chama depende só destas interfaces e dos dados do pacote `contratos`, nunca
 * das classes do outro módulo. No monólito, o NestJS entrega o controlador do
 * módulo; na implantação distribuída, entra um cliente HTTP com a mesma interface.
 */

/** Cardápio → Pedidos (DC-08). */
export interface FachadaDoCardapio {
  cotar(idItem: string, idsOpcoes: string[], idSegundoSabor?: string): Promise<ItemCotado>;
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

/** Tokens de injeção das Fachadas (strings, para não importar classes de outro módulo). */
export const FACHADA_DO_CARDAPIO = 'FachadaDoCardapio';
export const FACHADA_DE_PAGAMENTOS = 'FachadaDePagamentos';
