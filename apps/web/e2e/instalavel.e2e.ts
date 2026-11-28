import { expect, test } from '@playwright/test';

// Antes do piloto (27/11/2026): a loja do cliente, o painel e a cozinha instalam no celular como
// apps à parte, e a tela abre sem internet, com o aviso, em vez da página de erro do navegador.
test.setTimeout(60_000);

interface Manifesto {
  name: string;
  short_name: string;
  start_url: string;
  scope: string;
  icons: { src: string; sizes: string; purpose: string }[];
}

test('cada app tem o manifesto dele, com o nome da loja e ícones que existem', async ({ request }) => {
  const loja = await request.get('/api/loja/manifesto?app=loja');
  expect(loja.headers()['content-type']).toContain('application/manifest+json');
  const daLoja = (await loja.json()) as Manifesto;
  expect(daLoja).toMatchObject({ name: 'Forneria Guadalupe', short_name: 'Forneria', start_url: '/', scope: '/' });

  const painel = (await (await request.get('/api/loja/manifesto?app=painel')).json()) as Manifesto;
  expect(painel).toMatchObject({ name: 'Painel · Forneria Guadalupe', start_url: '/painel/fila', scope: '/painel' });
  const cozinha = (await (await request.get('/api/loja/manifesto?app=cozinha')).json()) as Manifesto;
  expect(cozinha).toMatchObject({ name: 'Cozinha · Forneria Guadalupe', start_url: '/cozinha', scope: '/cozinha' });

  for (const icone of [...daLoja.icons, ...painel.icons]) {
    const r = await request.get(icone.src);
    expect(r.ok(), icone.src).toBe(true);
    expect(r.headers()['content-type'], icone.src).toBe('image/png');
  }
});

test('a página liga o manifesto do app certo; a loja usa o ícone dela no iPhone', async ({ page }) => {
  await page.goto('/painel/fila');
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', '/api/loja/manifesto?app=painel');
  await page.goto('/');
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', '/api/loja/manifesto?app=loja');
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute('href', '/fotos/forneria/icone-512.png');
});

test('o Chrome não vê nada que impeça instalar a loja e o painel', async ({ page }) => {
  const cdp = await page.context().newCDPSession(page);
  for (const caminho of ['/', '/painel/fila']) {
    await page.goto(caminho);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    // "in-incognito" é do próprio teste: o Playwright abre o navegador anônimo, onde nada instala.
    await expect
      .poll(
        async () =>
          ((await cdp.send('Page.getInstallabilityErrors')) as { installabilityErrors: { errorId: string }[] }).installabilityErrors
            .map((e) => e.errorId)
            .filter((id) => id !== 'in-incognito'),
        { timeout: 10_000 },
      )
      .toEqual([]);
  }
});

test('sem internet: o painel abre do aparelho e avisa; o aviso some quando a conexão volta', async ({ page, context }) => {
  await page.goto('/painel/fila');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  // A primeira visita registra o service worker; a segunda já passa por ele e guarda a tela.
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Fila' })).toBeVisible();

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('alert').filter({ hasText: 'Sem internet' })).toHaveText(
    'Sem internet. Esta tela volta a atualizar quando a conexão voltar.',
  );
  await expect(page.locator('.painel__barra')).toBeVisible();

  await context.setOffline(false);
  await expect(page.getByRole('alert').filter({ hasText: 'Sem internet' })).toHaveCount(0);
});
