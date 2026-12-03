import { expect, test } from '@playwright/test';
import { pedidoConfirmado, seletorDoPedido } from './apoio';

// RF-71 e RF-72 (01/12/2026) no navegador: o balcão passa um pedido para o primeiro da fila da
// cozinha e muda o tempo prometido; a cozinha e o cliente veem na hora.
test.setTimeout(60_000);

const celular = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
type Fila = { naFila: { idPedido: string }[] };

test('passar para o primeiro da cozinha e dar mais 10 minutos ao cliente', async ({ page, browser, request }) => {
  const pedido = await pedidoConfirmado(request, { forma: 'Dinheiro' });
  await expect
    .poll(async () => ((await (await request.get('/api/cozinha/fila')).json()) as Fila).naFila.some((c) => c.idPedido === pedido.id), { timeout: 10_000 })
    .toBe(true);

  await page.goto('/painel/fila');
  await page.locator(seletorDoPedido('fila__linha', pedido.id)).click();
  const detalhe = page.locator('.fila__detalhe');
  await expect(detalhe).toContainText(/Na cozinha: \d+º de \d+/);
  await detalhe.getByRole('group', { name: 'Ordem na cozinha' }).getByRole('button', { name: 'Passar para o primeiro' }).click();
  await expect(page.getByRole('status')).toHaveText(`Pedido nº ${pedido.numero} passou para o primeiro da fila.`);
  await expect(detalhe).toContainText(/Na cozinha: 1º de \d+/);
  const fila = (await (await request.get('/api/cozinha/fila')).json()) as Fila;
  expect(fila.naFila[0]?.idPedido).toBe(pedido.id);

  await expect(detalhe).toContainText('Tempo prometido: 40 min');
  await detalhe.getByRole('group', { name: 'Tempo prometido' }).getByRole('button', { name: '+10 min' }).click();
  await expect(page.getByRole('status')).toContainText(`Pedido nº ${pedido.numero}: tempo prometido agora é 50 min`);
  await expect(detalhe).toContainText('Tempo prometido: 50 min');

  const cliente = await browser.newPage(celular);
  await cliente.goto(`/pedido/${pedido.id}`);
  await expect(cliente.getByText(/A loja atualizou o tempo às \d{2}:\d{2}\./)).toBeVisible();
  await cliente.close();
});
