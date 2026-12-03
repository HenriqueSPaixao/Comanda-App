import { expect, test } from '@playwright/test';

// Regressões de 25/11/2026, achadas no celular (390 px): as abas do painel quebravam em duas
// linhas e cortavam "Cozinha" e "Testes"; no lançamento manual (PN-07), a montagem do item
// abria no topo do cardápio, fora da vista de quem tocou num item lá embaixo.
test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });

for (const [caminho, aba] of [
  ['/painel/novo', 'Novo pedido'],
  ['/painel/testes', 'Testes'],
] as const) {
  test(`abas do painel numa linha só, com a aba atual à vista (${caminho})`, async ({ page }) => {
    // A fonte da marca chega 2 s depois da tela, como numa rede lenta: sem isso, o teste só
    // pegava o erro quando a fonte perdia a corrida.
    await page.route('https://fonts.gstatic.com/**', async (rota) => {
      await new Promise((r) => setTimeout(r, 2000));
      await rota.continue();
    });
    await page.goto(caminho);
    await page.evaluate(() => document.fonts.ready);
    const abas = page.locator('.painel__nav-item');
    await expect(abas.first()).toBeVisible();

    // Quantas linhas o texto de cada aba ocupa.
    const linhas = await abas.evaluateAll((els) =>
      els.map((a) => {
        const r = document.createRange();
        r.selectNodeContents(a);
        return new Set([...r.getClientRects()].map((c) => Math.round(c.top))).size;
      }),
    );
    expect(linhas).toEqual(linhas.map(() => 1));

    const ativa = page.locator('.painel__nav-item--ativo');
    await expect(ativa).toHaveText(aba);
    // A aba ficava 11% fora da tela: a fonte da marca chega depois e alarga as abas.
    // (0,99 e não 1: a borda cai em fração de pixel.)
    await expect(ativa).toBeInViewport({ ratio: 0.99 });
    // Com isMobile, a página cresce até caber o conteúdo e a janela cresce junto: compara com os
    // 390 px da tela (erro do próprio teste, achado em 02/12/2026).
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });
}

interface ItemDoCardapio {
  nome: string;
  disponivel: boolean;
  admiteMeioAMeio: boolean;
  opcoes: { tipo: string }[];
}

test('lançamento manual: a montagem aparece ao tocar num item lá embaixo do cardápio', async ({ page, request }) => {
  // O último item que abre a montagem (tem tamanho, borda ou meio a meio), na ordem da tela.
  const cardapio = (await (await request.get('/api/cardapio')).json()) as { categorias: { itens: ItemDoCardapio[] }[] };
  const abreMontagem = (i: ItemDoCardapio) => i.disponivel && (i.admiteMeioAMeio || i.opcoes.some((o) => o.tipo === 'Tamanho' || o.tipo === 'Borda'));
  const nome = cardapio.categorias.flatMap((c) => c.itens).filter(abreMontagem).at(-1)?.nome;
  expect(nome, 'o cardápio local precisa de um item com tamanho, borda ou meio a meio').toBeDefined();

  await page.goto('/painel/novo');
  const item = page.locator('.lancamento__item').filter({ has: page.getByText(nome ?? '', { exact: true }) });
  await expect(item).toBeVisible();
  // Desce até o fim: o topo do cardápio, onde a montagem abre, sai da tela. Rola de novo até
  // sair: a página ainda cresce enquanto o cardápio termina de montar (instável na suíte, 27/11/2026).
  await expect(async () => {
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(page.locator('.lancamento__busca')).not.toBeInViewport({ timeout: 500 });
  }).toPass({ timeout: 10_000 });

  await item.tap();
  const montagem = page.locator('.lancamento__montagem');
  await expect(montagem.getByRole('heading')).toHaveText(nome ?? '');
  // Quem tocou vê o nome do item e o botão para pôr no pedido.
  await expect(montagem.getByRole('heading')).toBeInViewport({ ratio: 1 });
  await expect(montagem.getByRole('button', { name: 'Adicionar' })).toBeInViewport({ ratio: 1 });
});

// Erro de 01/12/2026, achado na captura da impressora: no celular, o título da Fila dividia a
// linha com os filtros e os botões, e os filtros quebravam em três linhas ("Em / andamento / 92").
test('fila no celular: cada filtro numa linha só, e o "+ Novo pedido" inteiro', async ({ page }) => {
  await page.goto('/painel/fila');
  const filtros = page.getByRole('group', { name: 'Filtrar a fila' }).getByRole('button');
  await expect(filtros.first()).toBeVisible();
  const linhas = await filtros.evaluateAll((els) =>
    els.map((b) => {
      const r = document.createRange();
      r.selectNodeContents(b);
      // O número fica num <span> 1 px acima do texto: topos a menos de meia linha contam como a mesma.
      const topos = [...r.getClientRects()].map((c) => c.top).sort((a, b) => a - b);
      return topos.filter((t, i) => i === 0 || t - (topos[i - 1] ?? t) > 8).length;
    }),
  );
  expect(linhas).toEqual(linhas.map(() => 1));
  const novo = page.getByRole('link', { name: '+ Novo pedido' });
  expect(await novo.evaluate((a) => a.getBoundingClientRect().height)).toBeLessThan(56);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
