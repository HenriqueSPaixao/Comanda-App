import { expect, test } from '@playwright/test';
import { pedidoConfirmado, seletorDoPedido } from './apoio';

// RF-74 (01/12/2026) no navegador: o que a equipe faz no painel aparece no registro do dia,
// que o gestor abre pela tela Equipe.
test.setTimeout(60_000);

test('o gestor muda o tempo de um pedido e acha a ação no registro do dia, filtrando por quem', async ({ page, request }) => {
  const pedido = await pedidoConfirmado(request, { forma: 'Dinheiro' });

  await page.goto('/painel/fila');
  await page.locator(seletorDoPedido('fila__linha', pedido.id)).click();
  const detalhe = page.locator('.fila__detalhe');
  await detalhe.getByRole('group', { name: 'Tempo prometido' }).getByRole('button', { name: '+10 min' }).click();
  await expect(page.getByRole('status')).toContainText(`Pedido nº ${pedido.numero}: tempo prometido agora é 50 min`);

  await page.goto('/painel/equipe');
  await page.getByRole('link', { name: 'Registro do dia: o que cada um fez' }).click();
  await expect(page).toHaveURL(/\/painel\/registro$/);
  const acao = page.getByRole('list', { name: 'Ações do dia' }).getByRole('listitem').filter({
    hasText: `mudou o tempo prometido do pedido nº ${pedido.numero} para 50 min`,
  });
  await expect(acao).toHaveCount(1);
  await expect(acao).toContainText(/^\d{2}:\d{2}.+\(Gestor\) mudou o tempo/);

  // Filtrar pela pessoa mantém a ação; o dia de ontem não tem ela.
  const quem = page.getByLabel('Quem');
  const gestor = await quem.locator('option', { hasText: '(Gestor)' }).first().getAttribute('value');
  await quem.selectOption(gestor ?? '');
  await expect(acao).toHaveCount(1);

  // No celular, a tela não rola de lado.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});

// Erro de 01/12/2026: no celular, o título e os campos dividiam a linha, e o campo do dia ficava
// estreito demais, cortando a data ("01/12/2"). Valia para o registro e para o fechamento.
for (const tela of ['/painel/registro', '/painel/fechamento']) {
  test(`no celular, o campo do dia mostra a data inteira (${tela})`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(tela);
    const dia = page.getByLabel('Dia', { exact: true });
    await expect(dia).toBeVisible();
    expect(await dia.evaluate((e) => e.getBoundingClientRect().width)).toBeGreaterThanOrEqual(150);
  });
}
