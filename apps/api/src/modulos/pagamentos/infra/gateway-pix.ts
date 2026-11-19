/** O que o gateway devolve ao criar uma cobrança Pix (DC-16, 3). */
export interface CobrancaPixNoGateway {
  idTransacao: string;
  /** Imagem do QR (data URI), quando o gateway manda. */
  qrCode?: string;
  copiaECola: string;
}

/**
 * AdaptadorDoGateway (padrão Adaptador): o Pagamentos só conhece esta interface.
 * Na rodada 3 entra o adaptador do Mercado Pago, com webhook (UC04).
 */
export interface AdaptadorDoGateway {
  readonly nome: string;
  criarCobrancaPix(idPagamento: string, valorCentavos: number): Promise<CobrancaPixNoGateway>;
  consultarCobrancaPix(idTransacao: string): Promise<CobrancaPixNoGateway>;
}

/**
 * Gateway simulado da rodada 2: deixa o fluxo do Pix aparecer na tela sem cobrar
 * ninguém. O código é propositalmente inválido para qualquer banco.
 */
export class GatewaySimulado implements AdaptadorDoGateway {
  readonly nome = 'simulado';

  async criarCobrancaPix(idPagamento: string): Promise<CobrancaPixNoGateway> {
    return this.consultarCobrancaPix(`simulado-${idPagamento}`);
  }

  async consultarCobrancaPix(idTransacao: string): Promise<CobrancaPixNoGateway> {
    return { idTransacao, copiaECola: `PIX SIMULADO - NAO PAGUE - ${idTransacao.slice(-12).toUpperCase()}` };
  }
}
