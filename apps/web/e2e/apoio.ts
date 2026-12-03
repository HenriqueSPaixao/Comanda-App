import { createHmac } from 'node:crypto';
import { type APIRequestContext, expect } from '@playwright/test';

interface Opcao {
  id: string;
  tipo: string;
}
interface Item {
  id: string;
  nome: string;
  disponivel: boolean;
  admiteMeioAMeio: boolean;
  opcoes: Opcao[];
}
interface Comanda {
  idPedido: string;
  fase?: { id: string };
  acao?: { tipo: 'comecar' | 'concluir' };
}

const json = { 'Content-Type': 'application/json' };

/**
 * A linha do pedido na fila (PN-03), no KDS ou na folha de envio ao entregador, pelo id. Pelo número não dá: "#1" achava o #10
 * a #19, e a fila mostra pedidos em aberto de outros dias com o mesmo número (regressão de
 * 26/11/2026, quando a numeração do dia no banco local passou de 10).
 */
export function seletorDoPedido(onde: 'fila__linha' | 'kds__pronto' | 'envio', id: string): string {
  return onde === 'envio' ? `.envio__pedido input[data-pedido="${id}"]` : `.${onde}[data-pedido="${id}"]`;
}

interface PedidoConfirmado {
  numero: number;
  totalCentavos: number;
  cobranca?: { idPagamento: string };
}

/**
 * Confirma pelo site. Com a loja fora do horário, o site recusa; aí o pedido entra pelo balcão,
 * por telefone, com o aviso confirmado, como a regra deixa (UC06). Assim os testes não dependem
 * do relógio (regressão de 27/11/2026: a suíte caiu rodando depois da meia-noite).
 */
async function confirmar(request: APIRequestContext, id: string): Promise<PedidoConfirmado> {
  let r = await request.post(`/api/pedidos/${id}/confirmacao`, { headers: json, data: {} });
  if (!r.ok() && ((await r.json()) as { codigo?: string }).codigo === 'LOJA_FECHADA') {
    const canal = await request.put(`/api/pedidos/${id}/canal`, { headers: json, data: { canal: 'Telefone' } });
    expect(canal.ok(), await canal.text()).toBe(true);
    r = await request.post(`/api/pedidos/${id}/confirmacao`, { headers: json, data: { autorizarForaDoHorario: true } });
  }
  expect(r.ok(), await r.text()).toBe(true);
  return (await r.json()) as PedidoConfirmado;
}

/**
 * Pix pelo gateway simulado (26/11/2026): pedido de entrega no Centro, confirmado e esperando o
 * pagamento. O teste vence, paga ou paga com outro valor pelas rotas do ambiente local.
 */
export async function pedidoComPix(request: APIRequestContext): Promise<{ id: string; numero: number; totalCentavos: number; idPagamento: string }> {
  const id = await montarPedidoDeEntrega(request, { forma: 'Pix' });
  const visao = await confirmar(request, id);
  expect(visao.cobranca?.idPagamento, 'o Pix precisa nascer com a cobrança').toBeDefined();
  return { id, numero: visao.numero, totalCentavos: visao.totalCentavos, idPagamento: visao.cobranca?.idPagamento ?? '' };
}

/** Pedido de entrega no Centro, só confirmado (vai para a cozinha ou espera o Pix): para cancelar (UC08, 27/11/2026). */
export async function pedidoConfirmado(
  request: APIRequestContext,
  pagamento: { forma: 'Pix' | 'Dinheiro' | 'CartaoNaEntrega'; trocoParaCentavos?: number; modalidade?: 'Credito' | 'Debito' },
  idItem?: string,
): Promise<{ id: string; numero: number; totalCentavos: number; idPagamento?: string }> {
  const id = await montarPedidoDeEntrega(request, pagamento, undefined, idItem);
  const visao = await confirmar(request, id);
  return { id, numero: visao.numero, totalCentavos: visao.totalCentavos, ...(visao.cobranca?.idPagamento ? { idPagamento: visao.cobranca.idPagamento } : {}) };
}

/** Carrinho com o item escolhido ou o primeiro disponível do cardápio local (com o 1º tamanho), entrega no Centro e a forma de pagamento. */
async function montarPedidoDeEntrega(
  request: APIRequestContext,
  pagamento: { forma: 'Pix' | 'Dinheiro' | 'CartaoNaEntrega'; trocoParaCentavos?: number; modalidade?: 'Credito' | 'Debito' },
  ponto?: { latitude: number; longitude: number; precisaoM?: number },
  idItem?: string,
): Promise<string> {
  const cardapio = (await (await request.get('/api/cardapio')).json()) as { categorias: { itens: Item[] }[] };
  const item = cardapio.categorias.flatMap((c) => c.itens).find((i) => (idItem ? i.id === idItem : i.disponivel));
  expect(item, 'o cardápio local precisa de um item disponível').toBeDefined();
  const tamanho = item?.opcoes.find((o) => o.tipo === 'Tamanho');

  const { id } = (await (await request.post('/api/pedidos')).json()) as { id: string };
  const passos = [
    request.post(`/api/pedidos/${id}/itens`, { headers: json, data: { idItem: item?.id, idsOpcoes: tamanho ? [tamanho.id] : [], quantidade: 1 } }),
  ];
  for (const r of passos) expect((await r).ok()).toBe(true);
  const entrega = await request.put(`/api/pedidos/${id}/entrega`, {
    headers: json,
    data: {
      tipo: 'Entrega',
      nome: 'Cliente E2E',
      telefone: '(31) 90000-4242',
      endereco: { logradouro: 'Rua do Teste', numero: '42', bairro: 'Centro' },
      ...(ponto ? { ponto } : {}),
    },
  });
  expect(entrega.ok(), await entrega.text()).toBe(true);
  const forma = await request.put(`/api/pedidos/${id}/pagamento`, { headers: json, data: pagamento });
  expect(forma.ok(), await forma.text()).toBe(true);
  return id;
}

/**
 * Pedido de entrega no Centro, confirmado e levado a "Pronto" pela API da cozinha, como os
 * tablets fariam. Usa o primeiro item disponível do cardápio local (com o 1º tamanho, se tiver).
 */
export async function pedidoProntoDeEntrega(
  request: APIRequestContext,
  pagamento: { forma: 'Dinheiro' | 'CartaoNaEntrega'; trocoParaCentavos?: number; modalidade?: 'Credito' | 'Debito' },
  ponto?: { latitude: number; longitude: number; precisaoM?: number },
): Promise<{ id: string; numero: number; totalCentavos: number }> {
  const id = await montarPedidoDeEntrega(request, pagamento, ponto);
  const visao = await confirmar(request, id);

  // A cozinha recebe o pedido pelo distribuidor (1 s) e cada fase leva dois toques.
  await expect
    .poll(
      async () => {
        const fila = (await (await request.get('/api/cozinha/fila')).json()) as { naFila: Comanda[]; prontos: Comanda[] };
        if (fila.prontos.some((c) => c.idPedido === id)) return 'pronto';
        const c = fila.naFila.find((x) => x.idPedido === id);
        if (c?.fase && c.acao) {
          await request.post(`/api/cozinha/comandas/${id}/avanco`, { headers: json, data: { idFase: c.fase.id, acao: c.acao.tipo } });
        }
        return 'na cozinha';
      },
      { timeout: 20_000, intervals: [500] },
    )
    .toBe('pronto');
  await expect.poll(async () => ((await (await request.get(`/api/pedidos/${id}`)).json()) as { status: string }).status, { timeout: 10_000 }).toBe('Pronto');
  return { id, numero: visao.numero, totalCentavos: visao.totalCentavos };
}

const ALFABETO_BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

/**
 * O código que o app autenticador mostraria (TOTP, RFC 6238), a partir do segredo em base32.
 * `passos` adianta o relógio: o console não aceita o mesmo código duas vezes.
 */
export function codigoDoApp(segredoBase32: string, passos = 0): string {
  let bits = 0;
  let valor = 0;
  const bytes: number[] = [];
  for (const letra of segredoBase32.toUpperCase().replace(/[\s=]/g, '')) {
    valor = (valor << 5) | ALFABETO_BASE32.indexOf(letra);
    bits += 5;
    if (bits >= 8) {
      bytes.push((valor >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  const contador = Buffer.alloc(8);
  contador.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000) + passos));
  const hmac = createHmac('sha1', Buffer.from(bytes)).update(contador).digest();
  const deslocamento = (hmac[hmac.length - 1] ?? 0) & 15;
  return String((hmac.readUInt32BE(deslocamento) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

/** O documento é único na plataforma: cada loja de teste sorteia um CPF válido. */
export function cpfSorteado(): string {
  const d = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10));
  const digito = (n: number) => {
    const r = (d.slice(0, n).reduce((soma, x, i) => soma + x * (n + 1 - i), 0) * 10) % 11;
    return r === 10 ? 0 : r;
  };
  d.push(digito(9));
  d.push(digito(10));
  return d.join('');
}
