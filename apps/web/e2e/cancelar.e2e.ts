import { type Page, expect, test } from '@playwright/test';
import { pedidoComPix, pedidoConfirmado, seletorDoPedido } from './apoio';

// Cancelar pedido (UC08) e o fechamento do dia (RF-52), decisões de 27/11/2026, no navegador:
// o balcão ou o gestor cancela com o motivo; com o Pix pago, escolhe devolver pelo estorno ou
// compensar; a cozinha tira a comanda; o cliente vê o aviso e o telefone da loja; o gestor fecha o dia.
test.setTimeout(90_000);

const json = { 'Content-Type': 'application/json' };
const celular = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };

async function abrirNaFila(page: Page, id: string, filtro: RegExp = /Em andamento/) {
  await page.goto('/painel/fila');
  await page.getByRole('button', { name: filtro }).click();
  await page.locator(seletorDoPedido('fila__linha', id)).click();
}

const naCozinha = async (request: Parameters<typeof pedidoConfirmado>[0], id: string) =>
  ((await (await request.get('/api/cozinha/fila')).json()) as { naFila: { idPedido: string }[] }).naFila.some((c) => c.idPedido === id);

test('dinheiro na cozinha: cancela com o motivo, a cozinha tira a comanda e a fila mostra quem cancelou', async ({ page, request }) => {
  const pedido = await pedidoConfirmado(request, { forma: 'Dinheiro' });
  await expect.poll(() => naCozinha(request, pedido.id), { timeout: 10_000 }).toBe(true);

  await abrirNaFila(page, pedido.id);
  await page.locator('.fila__detalhe').getByRole('button', { name: 'Cancelar pedido' }).click();
  const form = page.getByRole('form', { name: `Cancelar o pedido nº ${pedido.numero}` });
  const confirmar = form.getByRole('button', { name: `Cancelar o pedido nº ${pedido.numero}` });
  await expect(confirmar).toBeDisabled();
  await form.getByRole('button', { name: 'Cliente desistiu' }).click();
  await expect(form.getByLabel('Motivo', { exact: true })).toHaveValue('Cliente desistiu');
  await expect(form.getByText(/O que fazer com o dinheiro/)).toHaveCount(0);
  await confirmar.click();
  await expect(page.getByRole('status').filter({ hasText: `Pedido nº ${pedido.numero} cancelado.` })).toBeVisible();

  await expect.poll(() => naCozinha(request, pedido.id), { timeout: 10_000 }).toBe(false);
  await abrirNaFila(page, pedido.id, /Concluídos hoje/);
  await expect(page.locator('.fila__detalhe')).toContainText(/Cancelado por .+ às \d{2}:\d{2}: Cliente desistiu/);
});

test('Pix pago: escolher é obrigatório; o estorno devolve, o cliente vê e o fechamento registra', async ({ page, browser, request }) => {
  // O telefone da loja aparece para o cliente que quer mudar ou desistir.
  expect((await request.put('/api/painel/loja/telefone', { headers: json, data: { telefone: '(31) 3333-4444' } })).ok()).toBe(true);
  const pedido = await pedidoComPix(request);
  const cliente = await browser.newPage(celular);
  await cliente.goto(`/pedido/${pedido.id}`);
  await expect(cliente.getByText('Precisa mudar ou cancelar? Ligue para a loja:')).toBeVisible();
  await expect(cliente.getByRole('link', { name: '(31) 3333-4444' })).toHaveAttribute('href', 'tel:+553133334444');

  expect((await request.post(`/api/pagamentos/${pedido.idPagamento}/pix-simulado`, { headers: json, data: {} })).status()).toBe(204);
  await expect.poll(async () => ((await (await request.get(`/api/pedidos/${pedido.id}`)).json()) as { status: string }).status, { timeout: 10_000 }).toBe('EmProducao');

  await abrirNaFila(page, pedido.id);
  await page.locator('.fila__detalhe').getByRole('button', { name: 'Cancelar pedido' }).click();
  const form = page.getByRole('form', { name: `Cancelar o pedido nº ${pedido.numero}` });
  const confirmar = form.getByRole('button', { name: `Cancelar o pedido nº ${pedido.numero}` });
  await form.getByLabel('Motivo', { exact: true }).fill('Cliente pediu errado');
  // Sem escolher, o servidor recusa e a fila explica.
  await confirmar.click();
  await expect(page.getByRole('status')).toHaveText('O dinheiro já entrou: escolha devolver ou compensar o cliente.');
  // Compensar pede o combinado; aqui a loja devolve pelo estorno.
  await form.getByLabel('Compensar o cliente').check();
  await expect(form.getByLabel('O que foi combinado com o cliente')).toBeVisible();
  await form.getByLabel('Devolver pelo Mercado Pago (estorno)').check();
  await confirmar.click();
  await expect(page.getByRole('status').filter({ hasText: 'O Pix está sendo devolvido pelo Mercado Pago.' })).toBeVisible();
  await expect
    .poll(async () => ((await (await request.get(`/api/pedidos/${pedido.id}`)).json()) as { situacaoDoPagamento?: string }).situacaoDoPagamento, { timeout: 15_000 })
    .toBe('Estornado');

  await cliente.reload();
  await expect(cliente.getByRole('heading', { name: 'Pedido cancelado' })).toBeVisible();
  await expect(cliente.getByText('A loja cancelou este pedido. O Pix volta para a sua conta.')).toBeVisible();
  await expect(cliente.getByText('Cliente pediu errado')).toHaveCount(0);
  await cliente.close();

  // Fechamento do dia: o cancelado com o motivo e o Pix devolvido.
  await page.goto('/painel/fechamento');
  await expect(page.getByRole('heading', { name: 'Fechamento do dia' })).toBeVisible();
  const linha = page.getByRole('table', { name: 'Cancelados' }).getByRole('row').filter({ hasText: `nº ${pedido.numero}` });
  await expect(linha).toContainText('Cliente pediu errado');
  await expect(linha).toContainText('Pix devolvido pelo estorno');
  await expect(page.getByRole('region', { name: 'Resumo do dia' })).toContainText('Vendas');
});

test('fechamento no celular: não rola de lado', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/painel/fechamento');
  await expect(page.getByRole('heading', { name: 'Fechamento do dia' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Resumo do dia' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
