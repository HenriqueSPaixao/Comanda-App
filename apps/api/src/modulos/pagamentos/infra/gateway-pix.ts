/** Situação da cobrança segundo o gateway: a única fonte de verdade do Pix (DC-17, 2). */
export type SituacaoNoGateway = 'Pendente' | 'Paga' | 'Expirada';

/** O que o gateway devolve ao criar ou consultar uma cobrança Pix (DC-16, 3). */
export interface CobrancaPixNoGateway {
  idTransacao: string;
  situacao: SituacaoNoGateway;
  valorCentavos: number;
  /** O id do pagamento que o Comanda mandou ao criar a cobrança, quando o gateway devolve. */
  referencia?: string;
  /** Imagem do QR (data URI), quando o gateway manda. */
  qrCode?: string;
  copiaECola: string;
}

/** O webhook como chegou, antes de qualquer validação. */
export interface NotificacaoRecebida {
  /** Parâmetros da URL (`?data.id=…&type=order`). */
  consulta: Record<string, string>;
  cabecalhos: Record<string, string | undefined>;
  corpo: unknown;
}

/**
 * O que dá para saber da notificação sem consultar o gateway. Ela nunca diz se o Pix
 * foi pago: diz só qual cobrança mudou, e o Pagamentos pergunta ao gateway (DC-17).
 */
export interface LeituraDaNotificacao {
  assinaturaValida: boolean;
  /** Ausente quando a notificação é de outro assunto (ex.: teste do painel do gateway). */
  idTransacao?: string;
}

/**
 * AdaptadorDoGateway (padrão Adaptador): o Pagamentos só conhece esta interface.
 * Trocar de gateway mexe só na classe que a implementa.
 */
export interface AdaptadorDoGateway {
  readonly nome: string;
  /** Gateway simulado do ambiente local: a tela oferece "Simular pagamento". */
  readonly simulado: boolean;
  /** Idempotente por `idPagamento`: repetir a chamada não cria outra cobrança. */
  criarCobrancaPix(idPagamento: string, valorCentavos: number): Promise<CobrancaPixNoGateway>;
  consultarCobrancaPix(idTransacao: string): Promise<CobrancaPixNoGateway>;
  lerNotificacao(notificacao: NotificacaoRecebida): LeituraDaNotificacao;
}

const PREFIXO_SIMULADO = 'simulado-';

/**
 * Gateway simulado do ambiente local: deixa o fluxo do Pix acontecer sem cobrar
 * ninguém. O código é propositalmente inválido para qualquer banco, e o "pagamento"
 * vem do botão "Simular pagamento" da LJ-04 (só existe com este gateway).
 */
export class GatewaySimulado implements AdaptadorDoGateway {
  readonly nome = 'simulado';
  readonly simulado = true;
  /** Cobranças pagas nesta execução do app (some ao reiniciar; o banco já guardou a aprovação). */
  private readonly pagas = new Map<string, number>();

  async criarCobrancaPix(idPagamento: string, valorCentavos: number): Promise<CobrancaPixNoGateway> {
    return { ...(await this.consultarCobrancaPix(`${PREFIXO_SIMULADO}${idPagamento}`)), valorCentavos };
  }

  async consultarCobrancaPix(idTransacao: string): Promise<CobrancaPixNoGateway> {
    const pago = this.pagas.get(idTransacao);
    return {
      idTransacao,
      situacao: pago === undefined ? 'Pendente' : 'Paga',
      valorCentavos: pago ?? 0,
      referencia: idTransacao.slice(PREFIXO_SIMULADO.length),
      copiaECola: `PIX SIMULADO - NAO PAGUE - ${idTransacao.slice(-12).toUpperCase()}`,
    };
  }

  /** O "banco" do teste: marca a cobrança como paga, como o cliente faria no app do banco. */
  pagar(idTransacao: string, valorCentavos: number): void {
    this.pagas.set(idTransacao, valorCentavos);
  }

  /** Aceita qualquer notificação de cobrança simulada: quem decide é a consulta acima. */
  lerNotificacao(notificacao: NotificacaoRecebida): LeituraDaNotificacao {
    const corpo = notificacao.corpo as { idTransacao?: unknown } | undefined;
    const id = typeof corpo?.idTransacao === 'string' ? corpo.idTransacao : undefined;
    const valido = id?.startsWith(PREFIXO_SIMULADO) ?? false;
    return { assinaturaValida: valido, ...(valido && id ? { idTransacao: id } : {}) };
  }
}
