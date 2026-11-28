import { exigir } from '../../../comum/dominio/erro-de-dominio';
import { instanteDoId } from '../../../comum/dominio/id';

/** Situação da cobrança segundo o gateway: a única fonte de verdade do Pix (DC-17, 2). */
export type SituacaoNoGateway = 'Pendente' | 'Paga' | 'Expirada' | 'Estornada';

/** O gateway recusou o estorno de vez (ex.: sem saldo, prazo vencido): a loja devolve à mão. */
export class EstornoRecusado extends Error {
  constructor(motivo: string) {
    super(motivo);
    this.name = 'EstornoRecusado';
  }
}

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
  /**
   * Estorno total do Pix pago (UC08). Idempotente pela chave. Recusa definitiva: EstornoRecusado;
   * gateway fora do ar: ServicoExternoIndisponivel (a conferência tenta de novo).
   */
  estornarPix(idTransacao: string, chaveDeIdempotencia: string): Promise<void>;
  /** Cancela a cobrança que ninguém pagou; já paga ou já cancelada não muda nada. */
  cancelarCobrancaPix(idTransacao: string, chaveDeIdempotencia: string): Promise<void>;
}

const PREFIXO_SIMULADO = 'simulado-';
/** Validade do Pix simulado: a mesma do Mercado Pago (30 min, o mínimo que ele aceita). */
const VALIDADE_DO_PIX_MS = 30 * 60_000;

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
  /** Vencidas à mão pelo teste, antes dos 30 min, e as canceladas. */
  private readonly vencidas = new Set<string>();
  private readonly estornadas = new Set<string>();
  /** O teste liga para o "banco" recusar o estorno (sem saldo). */
  recusarEstornos = false;

  constructor(private readonly relogio: () => Date = () => new Date()) {}

  async criarCobrancaPix(idPagamento: string, valorCentavos: number): Promise<CobrancaPixNoGateway> {
    return { ...(await this.consultarCobrancaPix(`${PREFIXO_SIMULADO}${idPagamento}`)), valorCentavos };
  }

  async consultarCobrancaPix(idTransacao: string): Promise<CobrancaPixNoGateway> {
    const pago = this.pagas.get(idTransacao);
    return {
      idTransacao,
      situacao: this.estornadas.has(idTransacao) ? 'Estornada' : pago !== undefined ? 'Paga' : this.venceu(idTransacao) ? 'Expirada' : 'Pendente',
      valorCentavos: pago ?? 0,
      referencia: idTransacao.slice(PREFIXO_SIMULADO.length),
      copiaECola: `PIX SIMULADO - NAO PAGUE - ${idTransacao.slice(-12).toUpperCase()}`,
    };
  }

  /** O "banco" do teste: marca a cobrança como paga, como o cliente faria no app do banco. */
  pagar(idTransacao: string, valorCentavos: number): void {
    exigir(!this.venceu(idTransacao), 'PIX_EXPIRADO', 'Este Pix expirou e não pode mais ser pago.');
    this.pagas.set(idTransacao, valorCentavos);
  }

  async estornarPix(idTransacao: string, _chaveDeIdempotencia?: string): Promise<void> {
    if (this.recusarEstornos) throw new EstornoRecusado('O banco recusou o estorno: saldo insuficiente (simulado).');
    if (!this.pagas.has(idTransacao)) throw new EstornoRecusado('Este Pix não foi pago: não há o que estornar.');
    this.estornadas.add(idTransacao);
  }

  async cancelarCobrancaPix(idTransacao: string, _chaveDeIdempotencia?: string): Promise<void> {
    if (!this.pagas.has(idTransacao)) this.vencidas.add(idTransacao);
  }

  /** O teste vence o Pix na hora, sem esperar os 30 min. */
  expirar(idTransacao: string): void {
    this.vencidas.add(idTransacao);
  }

  /**
   * Vencida à mão ou criada há 30 min ou mais. O instante sai do id do pagamento (UUID v7),
   * então a conta continua certa depois de reiniciar o app.
   */
  private venceu(idTransacao: string): boolean {
    if (this.vencidas.has(idTransacao)) return true;
    const criada = instanteDoId(idTransacao.slice(PREFIXO_SIMULADO.length));
    return criada !== undefined && this.relogio().getTime() >= criada + VALIDADE_DO_PIX_MS;
  }

  /** Aceita qualquer notificação de cobrança simulada: quem decide é a consulta acima. */
  lerNotificacao(notificacao: NotificacaoRecebida): LeituraDaNotificacao {
    const corpo = notificacao.corpo as { idTransacao?: unknown } | undefined;
    const id = typeof corpo?.idTransacao === 'string' ? corpo.idTransacao : undefined;
    const valido = id?.startsWith(PREFIXO_SIMULADO) ?? false;
    return { assinaturaValida: valido, ...(valido && id ? { idTransacao: id } : {}) };
  }
}
