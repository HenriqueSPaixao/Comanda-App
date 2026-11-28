import { expect, test } from '@playwright/test';

// Regressão de 28/11/2026: com a aba Fechamento, a barra do painel do gestor passou da tela a
// 1280 px; o "Sair" ficava cortado e a página rolava de lado. As abas agora rolam dentro da barra.
for (const largura of [1280, 1024]) {
  test(`no computador (${largura} px), a barra cabe na tela e o "Sair" fica à vista`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    await page.goto('/painel/fechamento');
    const sair = page.getByRole('button', { name: 'Sair' });
    await expect(sair).toBeVisible();
    await expect(sair).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(largura);
    await expect(page.locator('.painel__nav-item--ativo')).toBeInViewport({ ratio: 1 });
  });
}
