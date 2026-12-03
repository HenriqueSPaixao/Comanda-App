import { type Page, expect, test } from '@playwright/test';
import { pedidoConfirmado, seletorDoPedido } from './apoio';

// RF-46 (01/12/2026) no navegador. Sem impressora no teste: o `print` de cada quadro guarda o
// texto da comanda, que é o que sairia no papel.
test.setTimeout(90_000);

type ComJanela = Window & { __comandas?: string[] };

async function gravarImpressoes(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.print = () => {
      const topo = window.top as ComJanela;
      topo.__comandas = [...(topo.__comandas ?? []), document.body?.innerText ?? ''];
    };
  });
}

const comandasDo = async (page: Page, numero: number) =>
  ((await page.evaluate(() => (window as ComJanela).__comandas ?? [])) as string[]).filter((t) => new RegExp(`Pedido nº ${numero}(?!\\d)`).test(t));

test('ligada, cada pedido que entra na cozinha sai uma vez; à mão, sai no formato escolhido', async ({ page, request }) => {
  await gravarImpressoes(page);
  await page.goto('/painel/fila');
  await page.locator('summary', { hasText: 'Impressora deste computador' }).click();
  await page.getByLabel('Imprimir sozinho cada pedido que entra na cozinha').check();
  await expect(page.locator('summary')).toContainText('imprime sozinha · 80 mm · completa');

  // Entra um pedido na cozinha: a comanda completa sai sozinha.
  const pedido = await pedidoConfirmado(request, { forma: 'Dinheiro' });
  await expect.poll(async () => (await comandasDo(page, pedido.numero)).length, { timeout: 20_000 }).toBe(1);
  // Erro de 01/12/2026: ao ligar, os pedidos que já estavam na cozinha saíam todos de uma vez.
  expect(await page.evaluate(() => (window as ComJanela).__comandas?.length)).toBe(1);
  const completa = (await comandasDo(page, pedido.numero))[0] ?? '';
  for (const trecho of ['ENTREGA', 'TOTAL', 'Dinheiro', 'Impressa às']) expect(completa).toContain(trecho);

  // Recarregar a tela não imprime de novo; o pedido seguinte sai.
  await page.reload();
  const seguinte = await pedidoConfirmado(request, { forma: 'Dinheiro' });
  await expect.poll(async () => (await comandasDo(page, seguinte.numero)).length, { timeout: 20_000 }).toBe(1);
  expect(await comandasDo(page, pedido.numero)).toEqual([]);

  // À mão, no formato reduzido: só a produção, sem cliente nem valores.
  await page.locator('summary', { hasText: 'Impressora deste computador' }).click();
  await page.getByRole('group', { name: 'Formato da comanda' }).getByRole('button', { name: 'Reduzida (produção)' }).click();
  await page.locator(seletorDoPedido('fila__linha', pedido.id)).click();
  await page.locator('.fila__detalhe').getByRole('button', { name: 'Imprimir comanda' }).click();
  await expect(page.getByRole('status')).toHaveText(`Comanda do pedido nº ${pedido.numero} enviada para a impressora.`);
  await expect.poll(async () => (await comandasDo(page, pedido.numero)).length).toBe(1);
  const reduzida = (await comandasDo(page, pedido.numero))[0] ?? '';
  expect(reduzida).toContain('ENTREGA');
  for (const fora of ['TOTAL', 'R$', 'Dinheiro']) expect(reduzida).not.toContain(fora);
});

// Erro de 02/12/2026: com duas abas da Fila abertas no mesmo computador, o pedido saía uma vez
// em cada aba; e desligar numa aba não desligava na outra.
test('duas abas da Fila no mesmo computador: o pedido sai uma vez só, e desligar numa desliga na outra', async ({ context, request }) => {
  const uma = await context.newPage();
  await gravarImpressoes(uma);
  await uma.goto('/painel/fila');
  await uma.locator('summary', { hasText: 'Impressora deste computador' }).click();
  await uma.getByLabel('Imprimir sozinho cada pedido que entra na cozinha').check();

  const outra = await context.newPage();
  await gravarImpressoes(outra);
  await outra.goto('/painel/fila');
  await expect(outra.locator('summary')).toContainText('imprime sozinha');
  await expect(outra.getByRole('list', { name: 'Pedidos' })).toBeVisible();

  const pedido = await pedidoConfirmado(request, { forma: 'Dinheiro' });
  const nasDuas = async () => (await comandasDo(uma, pedido.numero)).length + (await comandasDo(outra, pedido.numero)).length;
  await expect.poll(nasDuas, { timeout: 20_000 }).toBe(1);
  await expect(uma.locator(seletorDoPedido('fila__linha', pedido.id))).toBeVisible();
  await expect(outra.locator(seletorDoPedido('fila__linha', pedido.id))).toBeVisible();
  // Para conferir que não sai de novo, só esperando: a comanda leva um instante para ir ao papel.
  await outra.waitForTimeout(2_000);
  expect(await nasDuas()).toBe(1);

  await uma.getByLabel('Imprimir sozinho cada pedido que entra na cozinha').uncheck();
  await expect(outra.locator('summary')).toContainText('Impressora deste computador: desligada');

  // Religada na outra aba, e fechada a primeira (a que tinha a vez): a outra passa a imprimir.
  await outra.locator('summary', { hasText: 'Impressora deste computador' }).click();
  await outra.getByLabel('Imprimir sozinho cada pedido que entra na cozinha').check();
  await expect(uma.locator('summary')).toContainText('imprime sozinha');
  await uma.close();
  const seguinte = await pedidoConfirmado(request, { forma: 'Dinheiro' });
  await expect.poll(async () => (await comandasDo(outra, seguinte.numero)).length, { timeout: 20_000 }).toBe(1);
});

test('desligada (o padrão), nada sai sozinho', async ({ page, request }) => {
  await gravarImpressoes(page);
  await page.goto('/painel/fila');
  await expect(page.locator('summary')).toContainText('Impressora deste computador: desligada');
  const pedido = await pedidoConfirmado(request, { forma: 'Dinheiro' });
  await expect(page.locator(seletorDoPedido('fila__linha', pedido.id))).toBeVisible({ timeout: 20_000 });
  expect(await comandasDo(page, pedido.numero)).toEqual([]);
});
