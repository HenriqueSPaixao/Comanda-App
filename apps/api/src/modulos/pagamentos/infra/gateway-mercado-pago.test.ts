import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { ServicoExternoIndisponivel } from '../../../comum/infra/erros';
import { GatewayMercadoPago } from './gateway-mercado-pago';
import { EstornoRecusado } from './gateway-pix';

const SEGREDO = 'segredo-de-teste';
const QR_PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB';

interface Chamada {
  url: string;
  metodo: string;
  cabecalhos: Record<string, string>;
  corpo?: unknown;
}

/** fetch falso: devolve as respostas na ordem e guarda as chamadas. */
function falso(...respostas: { status?: number; json: unknown }[]) {
  const chamadas: Chamada[] = [];
  const buscar = (async (url: string | URL | Request, init?: RequestInit) => {
    chamadas.push({
      url: String(url),
      metodo: init?.method ?? 'GET',
      cabecalhos: init?.headers as Record<string, string>,
      ...(init?.body ? { corpo: JSON.parse(String(init.body)) } : {}),
    });
    const r = respostas.shift() ?? { status: 500, json: {} };
    return new Response(JSON.stringify(r.json), { status: r.status ?? 200 });
  }) as typeof fetch;
  return { buscar, chamadas };
}

function gateway(buscar: typeof fetch) {
  return new GatewayMercadoPago({
    tokenDeAcesso: 'TEST-token',
    segredoDoWebhook: SEGREDO,
    emailDoPagador: 'pedidos@forneria.example',
    buscar,
    esperar: async () => undefined,
  });
}

const ordemPendente = {
  id: 'ORD01JQ4S4KY8HWQ6NA5PXB65B3D3',
  status: 'action_required',
  status_detail: 'waiting_transfer',
  total_amount: '58.00',
  external_reference: 'pag-1',
  transactions: {
    payments: [{ id: 'PAY01', status: 'action_required', payment_method: { id: 'pix', type: 'bank_transfer', qr_code: '00020126PIX', qr_code_base64: QR_PNG } }],
  },
};

function assinar(manifesto: string): string {
  return createHmac('sha256', SEGREDO).update(manifesto).digest('hex');
}

describe('GatewayMercadoPago — cobrança Pix (API de Orders)', () => {
  it('cria a ordem Pix com valor em reais, referência e chave de idempotência do pagamento', async () => {
    const { buscar, chamadas } = falso({ status: 201, json: ordemPendente });
    const pix = await gateway(buscar).criarCobrancaPix('pag-1', 5800);

    expect(chamadas[0]).toMatchObject({ url: 'https://api.mercadopago.com/v1/orders', metodo: 'POST' });
    expect(chamadas[0]?.cabecalhos).toMatchObject({ Authorization: 'Bearer TEST-token', 'X-Idempotency-Key': 'pag-1' });
    expect(chamadas[0]?.corpo).toEqual({
      type: 'online',
      processing_mode: 'automatic',
      total_amount: '58.00',
      external_reference: 'pag-1',
      payer: { email: 'pedidos@forneria.example' },
      transactions: { payments: [{ amount: '58.00', payment_method: { id: 'pix', type: 'bank_transfer' }, expiration_time: 'PT30M' }] },
    });
    expect(pix).toEqual({
      idTransacao: 'ORD01JQ4S4KY8HWQ6NA5PXB65B3D3',
      situacao: 'Pendente',
      valorCentavos: 5800,
      referencia: 'pag-1',
      qrCode: `data:image/png;base64,${QR_PNG}`,
      copiaECola: '00020126PIX',
    });
  });

  it('no ambiente de teste, manda o nome do pagador que faz o Mercado Pago aprovar o Pix sozinho', async () => {
    const { buscar, chamadas } = falso({ status: 201, json: ordemPendente });
    const g = new GatewayMercadoPago({
      tokenDeAcesso: 'TEST-token',
      segredoDoWebhook: SEGREDO,
      emailDoPagador: 'test_payer@example.com',
      nomeDoPagador: 'APRO',
      buscar,
      esperar: async () => undefined,
    });
    await g.criarCobrancaPix('pag-1', 5800);
    expect((chamadas[0]?.corpo as { payer: unknown }).payer).toEqual({ email: 'test_payer@example.com', first_name: 'APRO' });
  });

  it('quando a criação termina depois, consulta a ordem até o código Pix aparecer', async () => {
    const semCodigo = { ...ordemPendente, status: 'processing', transactions: { payments: [{ id: 'PAY01' }] } };
    const { buscar, chamadas } = falso({ status: 201, json: semCodigo }, { json: semCodigo }, { json: ordemPendente });
    const pix = await gateway(buscar).criarCobrancaPix('pag-1', 5800);
    expect(chamadas.map((c) => c.metodo)).toEqual(['POST', 'GET', 'GET']);
    expect(chamadas[1]?.url).toBe('https://api.mercadopago.com/v1/orders/ORD01JQ4S4KY8HWQ6NA5PXB65B3D3');
    expect(pix.copiaECola).toBe('00020126PIX');
  });

  it('ordem processada é Pix pago, com o valor pago; ordem expirada não é paga', async () => {
    const paga = { ...ordemPendente, status: 'processed', status_detail: 'accredited', total_paid_amount: '58.00' };
    const expirada = { ...ordemPendente, status: 'canceled', status_detail: 'expired' };
    const { buscar } = falso({ json: paga }, { json: expirada });
    const g = gateway(buscar);
    expect(await g.consultarCobrancaPix(ordemPendente.id)).toMatchObject({ situacao: 'Paga', valorCentavos: 5800 });
    expect(await g.consultarCobrancaPix(ordemPendente.id)).toMatchObject({ situacao: 'Expirada' });
  });

  it('erro do Mercado Pago vira "serviço indisponível", sem expor a resposta ao cliente', async () => {
    const { buscar } = falso({ status: 401, json: { message: 'invalid access token' } });
    await expect(gateway(buscar).criarCobrancaPix('pag-1', 5800)).rejects.toBeInstanceOf(ServicoExternoIndisponivel);
  });
});

describe('GatewayMercadoPago — assinatura do webhook', () => {
  const { buscar } = falso();
  const g = gateway(buscar);
  const ts = '1742505638683';
  const idDaRequisicao = 'bb56a2f1-6aae-46ac-982e-9dcd3581d08e';
  const manifesto = `id:${ordemPendente.id.toLowerCase()};request-id:${idDaRequisicao};ts:${ts};`;

  const notificacao = (assinatura: string) => ({
    consulta: { 'data.id': ordemPendente.id, type: 'order' },
    cabecalhos: { 'x-signature': assinatura, 'x-request-id': idDaRequisicao },
    corpo: { type: 'order', action: 'order.processed', data: { id: ordemPendente.id } },
  });

  it('aceita a assinatura do segredo da loja, com o id da ordem em minúsculas no texto assinado', () => {
    expect(g.lerNotificacao(notificacao(`ts=${ts},v1=${assinar(manifesto)}`))).toEqual({
      assinaturaValida: true,
      idTransacao: ordemPendente.id,
    });
  });

  it('recusa assinatura de outro segredo, adulterada ou ausente', () => {
    const deOutro = createHmac('sha256', 'outro').update(manifesto).digest('hex');
    expect(g.lerNotificacao(notificacao(`ts=${ts},v1=${deOutro}`)).assinaturaValida).toBe(false);
    expect(g.lerNotificacao(notificacao(`ts=1742505638684,v1=${assinar(manifesto)}`)).assinaturaValida).toBe(false);
    expect(g.lerNotificacao(notificacao('')).assinaturaValida).toBe(false);
    expect(g.lerNotificacao(notificacao(`ts=${ts},v1=curta`)).assinaturaValida).toBe(false);
  });

  it('notificação válida de outro assunto não aponta cobrança', () => {
    const outro = { ...notificacao(''), consulta: { 'data.id': '123', type: 'payment' } };
    const m = `id:123;request-id:${idDaRequisicao};ts:${ts};`;
    outro.cabecalhos['x-signature'] = `ts=${ts},v1=${assinar(m)}`;
    expect(g.lerNotificacao(outro)).toEqual({ assinaturaValida: true });
  });
});

describe('GatewayMercadoPago — estorno e cancelamento (UC08, 27/11/2026)', () => {
  const pagaEstornada = { ...ordemPendente, status: 'processed', status_detail: 'refunded', total_paid_amount: '58.00' };

  it('estorno total: POST /refund sem corpo, com a chave de idempotência', async () => {
    const { buscar, chamadas } = falso({ status: 201, json: pagaEstornada });
    await gateway(buscar).estornarPix(ordemPendente.id, 'pag-1-estorno');
    expect(chamadas[0]).toMatchObject({
      url: `https://api.mercadopago.com/v1/orders/${ordemPendente.id}/refund`,
      metodo: 'POST',
      cabecalhos: { 'X-Idempotency-Key': 'pag-1-estorno' },
    });
    expect(chamadas[0]?.corpo).toBeUndefined();
  });

  it('já estornada conta como feito; recusa definitiva vira EstornoRecusado; falha de rede é "tente de novo"', async () => {
    await expect(gateway(falso({ status: 409, json: { errors: [{ code: 'order_already_refunded' }] } }).buscar).estornarPix('ORD', 'k')).resolves.toBeUndefined();
    await expect(gateway(falso({ status: 409, json: { errors: [{ code: 'cannot_refund_order' }] } }).buscar).estornarPix('ORD', 'k')).rejects.toThrow(EstornoRecusado);
    await expect(gateway(falso({ status: 409, json: { errors: [{ code: 'cannot_refund_order' }] } }).buscar).estornarPix('ORD', 'k')).rejects.toThrow(/cannot_refund_order/);
    await expect(gateway(falso({ status: 502, json: {} }).buscar).estornarPix('ORD', 'k')).rejects.toThrow(ServicoExternoIndisponivel);
  });

  it('a ordem estornada é lida como "Estornada", não como paga', async () => {
    const { buscar } = falso({ json: pagaEstornada });
    expect((await gateway(buscar).consultarCobrancaPix(ordemPendente.id)).situacao).toBe('Estornada');
  });

  it('cancela a cobrança que ninguém pagou; já cancelada ou paga não quebra nada', async () => {
    const { buscar, chamadas } = falso({ json: { ...ordemPendente, status: 'canceled' } }, { status: 409, json: { errors: [{ code: 'order_already_canceled' }] } });
    const g = gateway(buscar);
    await g.cancelarCobrancaPix(ordemPendente.id, 'pag-1-cancelamento');
    expect(chamadas[0]).toMatchObject({ url: `https://api.mercadopago.com/v1/orders/${ordemPendente.id}/cancel`, metodo: 'POST', cabecalhos: { 'X-Idempotency-Key': 'pag-1-cancelamento' } });
    await expect(g.cancelarCobrancaPix(ordemPendente.id, 'pag-1-cancelamento')).resolves.toBeUndefined();
  });
});
