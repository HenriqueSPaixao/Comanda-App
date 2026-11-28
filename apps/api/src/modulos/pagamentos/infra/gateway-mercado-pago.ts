import { createHmac, timingSafeEqual } from 'node:crypto';
import { Logger } from '@nestjs/common';
import { ServicoExternoIndisponivel } from '../../../comum/infra/erros';
import {
  type AdaptadorDoGateway,
  type CobrancaPixNoGateway,
  EstornoRecusado,
  type LeituraDaNotificacao,
  type NotificacaoRecebida,
  type SituacaoNoGateway,
} from './gateway-pix';

const API = 'https://api.mercadopago.com';
/** Validade do Pix: 30 min é o mínimo que o Mercado Pago aceita. */
const VALIDADE_DO_PIX = 'PT30M';
const TEMPO_LIMITE_MS = 10_000;

export interface OpcoesDoMercadoPago {
  tokenDeAcesso: string;
  segredoDoWebhook: string;
  /** O Mercado Pago exige um e-mail de pagador; o Ciclo 1 não pede e-mail ao cliente. */
  emailDoPagador: string;
  /** Só no ambiente de teste: "APRO" faz o Mercado Pago aprovar o Pix sozinho. */
  nomeDoPagador?: string;
  /** Troca o fetch nos testes. */
  buscar?: typeof fetch;
  esperar?: (ms: number) => Promise<void>;
}

interface PagamentoDaOrdem {
  id?: string;
  status?: string;
  payment_method?: { id?: string; qr_code?: string; qr_code_base64?: string; ticket_url?: string };
}

/** O que usamos da resposta de `POST /v1/orders` e `GET /v1/orders/{id}`. */
interface OrdemDoMercadoPago {
  id: string;
  status: string;
  status_detail?: string;
  total_amount: string;
  total_paid_amount?: string;
  external_reference?: string;
  transactions?: { payments?: PagamentoDaOrdem[] };
}

const STATUS_ENCERRADOS = new Set(['canceled', 'cancelled', 'failed', 'expired']);
/** Depois do estorno, a ordem fica "processed" com status_detail "refunded" (documentação, 27/11/2026). */
const DETALHES_DE_ESTORNO = new Set(['refunded', 'partially_refunded']);

/** O que fazer com uma resposta de erro: tratar como feito, lançar outro erro ou o erro de sempre. */
type SeRecusar = (status: number, detalhe: string) => 'feito' | Error | undefined;

function centavos(valor: string | undefined): number {
  return valor ? Math.round(Number(valor) * 100) : 0;
}

/** O QR vem em base64 sem o tipo; a documentação mostra PNG. */
function comoDataUri(base64: string): string {
  const tipo = base64.startsWith('/9j/') ? 'image/jpeg' : 'image/png';
  return `data:${tipo};base64,${base64}`;
}

/**
 * Pix pelo Mercado Pago, na API de Orders (Checkout Transparente, 2026). A conta é a
 * da loja: o dinheiro cai direto para ela, e o Comanda nunca guarda valor de terceiros.
 */
export class GatewayMercadoPago implements AdaptadorDoGateway {
  readonly nome = 'mercado-pago';
  readonly simulado = false;
  private readonly registro = new Logger('GatewayMercadoPago');
  private readonly buscar: typeof fetch;
  private readonly esperar: (ms: number) => Promise<void>;

  constructor(private readonly opcoes: OpcoesDoMercadoPago) {
    this.buscar = opcoes.buscar ?? fetch;
    this.esperar = opcoes.esperar ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  }

  /** A chave de idempotência é o id do pagamento: repetir a chamada devolve a mesma ordem. */
  async criarCobrancaPix(idPagamento: string, valorCentavos: number): Promise<CobrancaPixNoGateway> {
    const valor = (valorCentavos / 100).toFixed(2);
    let ordem = await this.chamar<OrdemDoMercadoPago>(
      'POST',
      '/v1/orders',
      {
        type: 'online',
        processing_mode: 'automatic',
        total_amount: valor,
        external_reference: idPagamento,
        payer: {
          email: this.opcoes.emailDoPagador,
          ...(this.opcoes.nomeDoPagador ? { first_name: this.opcoes.nomeDoPagador } : {}),
        },
        transactions: {
          payments: [{ amount: valor, payment_method: { id: 'pix', type: 'bank_transfer' }, expiration_time: VALIDADE_DO_PIX }],
        },
      },
      idPagamento,
    );
    // A criação pode terminar depois da resposta: o código Pix aparece numa consulta seguinte.
    for (let tentativa = 1; !this.temCodigo(ordem) && tentativa <= 3; tentativa++) {
      await this.esperar(500 * tentativa);
      ordem = await this.chamar<OrdemDoMercadoPago>('GET', `/v1/orders/${encodeURIComponent(ordem.id)}`);
    }
    if (!this.temCodigo(ordem)) {
      throw new ServicoExternoIndisponivel('O Mercado Pago não gerou o código Pix a tempo. Tente de novo em instantes.');
    }
    return this.converter(ordem);
  }

  async consultarCobrancaPix(idTransacao: string): Promise<CobrancaPixNoGateway> {
    return this.converter(await this.chamar<OrdemDoMercadoPago>('GET', `/v1/orders/${encodeURIComponent(idTransacao)}`));
  }

  /**
   * Confere o cabeçalho `x-signature` (ts e v1): HMAC-SHA256, com o segredo do webhook,
   * de "id:<data.id em minúsculas>;request-id:<x-request-id>;ts:<ts>;". Parte ausente sai
   * do texto. Não há limite de idade: repetir uma notificação legítima só faz o Comanda
   * consultar o Mercado Pago de novo.
   */
  lerNotificacao(notificacao: NotificacaoRecebida): LeituraDaNotificacao {
    const idDoDado = notificacao.consulta['data.id'];
    const idDaRequisicao = notificacao.cabecalhos['x-request-id'];
    const partes = new Map(
      (notificacao.cabecalhos['x-signature'] ?? '').split(',').map((p) => {
        const [chave = '', ...resto] = p.split('=');
        return [chave.trim(), resto.join('=').trim()] as const;
      }),
    );
    const ts = partes.get('ts');
    const v1 = partes.get('v1');
    if (!ts || !v1) return { assinaturaValida: false };

    const manifesto =
      (idDoDado ? `id:${idDoDado.toLowerCase()};` : '') + (idDaRequisicao ? `request-id:${idDaRequisicao};` : '') + `ts:${ts};`;
    const esperado = createHmac('sha256', this.opcoes.segredoDoWebhook).update(manifesto).digest('hex');
    const valida = v1.length === esperado.length && timingSafeEqual(Buffer.from(v1), Buffer.from(esperado));
    if (!valida) return { assinaturaValida: false };

    const tipo = notificacao.consulta.type ?? (notificacao.corpo as { type?: unknown } | undefined)?.type;
    return { assinaturaValida: true, ...(tipo === 'order' && idDoDado ? { idTransacao: idDoDado } : {}) };
  }

  /**
   * Estorno total (UC08): POST /v1/orders/{id}/refund com o corpo vazio e a chave de
   * idempotência. Já estornada (ou em andamento) conta como feito; recusa definitiva (4xx)
   * vira EstornoRecusado, para a loja devolver à mão; falha de rede ou 5xx, tentar de novo.
   */
  async estornarPix(idTransacao: string, chaveDeIdempotencia: string): Promise<void> {
    await this.chamar('POST', `/v1/orders/${encodeURIComponent(idTransacao)}/refund`, undefined, chaveDeIdempotencia, (status, detalhe) => {
      if (/order_already_refunded|order_refund_already_in_process/.test(detalhe)) return 'feito';
      if (status >= 400 && status < 500 && status !== 408 && status !== 429) {
        const codigo = /"code"\s*:\s*"([^"]+)"/.exec(detalhe)?.[1] ?? `HTTP ${status}`;
        return new EstornoRecusado(`O Mercado Pago recusou o estorno (${codigo}).`);
      }
      return undefined;
    });
  }

  /** Cancela a ordem ainda não paga (POST /v1/orders/{id}/cancel). 409 (paga ou já cancelada) não muda nada. */
  async cancelarCobrancaPix(idTransacao: string, chaveDeIdempotencia: string): Promise<void> {
    await this.chamar('POST', `/v1/orders/${encodeURIComponent(idTransacao)}/cancel`, undefined, chaveDeIdempotencia, (status) =>
      status === 409 ? 'feito' : undefined,
    );
  }

  private temCodigo(ordem: OrdemDoMercadoPago): boolean {
    return Boolean(ordem.transactions?.payments?.[0]?.payment_method?.qr_code);
  }

  private converter(ordem: OrdemDoMercadoPago): CobrancaPixNoGateway {
    const metodo = ordem.transactions?.payments?.[0]?.payment_method ?? {};
    let situacao: SituacaoNoGateway = 'Pendente';
    if (ordem.status === 'refunded' || DETALHES_DE_ESTORNO.has(ordem.status_detail ?? '')) situacao = 'Estornada';
    else if (ordem.status === 'processed') situacao = 'Paga';
    else if (STATUS_ENCERRADOS.has(ordem.status) || ordem.status_detail === 'expired') situacao = 'Expirada';
    return {
      idTransacao: ordem.id,
      situacao,
      valorCentavos: centavos(situacao === 'Paga' ? (ordem.total_paid_amount ?? ordem.total_amount) : ordem.total_amount),
      ...(ordem.external_reference ? { referencia: ordem.external_reference } : {}),
      ...(metodo.qr_code_base64 ? { qrCode: comoDataUri(metodo.qr_code_base64) } : {}),
      copiaECola: metodo.qr_code ?? '',
    };
  }

  private async chamar<T>(
    metodo: 'GET' | 'POST',
    caminho: string,
    corpo?: unknown,
    chaveDeIdempotencia?: string,
    seRecusar?: SeRecusar,
  ): Promise<T> {
    let resposta: Response;
    try {
      resposta = await this.buscar(`${API}${caminho}`, {
        method: metodo,
        headers: {
          Authorization: `Bearer ${this.opcoes.tokenDeAcesso}`,
          Accept: 'application/json',
          ...(corpo !== undefined ? { 'Content-Type': 'application/json' } : {}),
          ...(chaveDeIdempotencia ? { 'X-Idempotency-Key': chaveDeIdempotencia } : {}),
        },
        ...(corpo !== undefined ? { body: JSON.stringify(corpo) } : {}),
        signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
      });
    } catch (erro) {
      this.registro.error(`${metodo} ${caminho} sem resposta: ${String(erro)}`);
      throw new ServicoExternoIndisponivel('O Mercado Pago não respondeu. Tente de novo em instantes.');
    }
    if (!resposta.ok) {
      const detalhe = (await resposta.text().catch(() => '')).slice(0, 300);
      const tratado = seRecusar?.(resposta.status, detalhe);
      if (tratado === 'feito') return undefined as T;
      this.registro.error(`${metodo} ${caminho}: HTTP ${resposta.status} ${detalhe}`);
      if (tratado instanceof Error) throw tratado;
      throw new ServicoExternoIndisponivel('Não foi possível falar com o Mercado Pago agora. Tente de novo em instantes.');
    }
    return (await resposta.json()) as T;
  }
}
