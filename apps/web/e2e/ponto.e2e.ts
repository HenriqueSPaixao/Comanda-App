import { type APIRequestContext, type Page, expect, test } from '@playwright/test';
import { seletorDoPedido } from './apoio';

// Rodada 5, parte 2 (RF-78 a RF-80) no navegador: o cliente marca o ponto de entrega na
// sacola pelo GPS (simulado pelo Playwright) ou pelo link do Maps; o ponto chega ao painel,
// fica guardado no aparelho para o próximo pedido, e o balcão cola o link sem botão de GPS.
test.setTimeout(60_000);
test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'pt-BR' });

const PRACA = { latitude: -19.9321, longitude: -43.9378 };
const json = { 'Content-Type': 'application/json' };

/** Carrinho com o primeiro item disponível do cardápio local, já guardado como o da loja. */
async function carrinhoNaSacola(page: Page, request: APIRequestContext): Promise<string> {
  const cardapio = (await (await request.get('/api/cardapio')).json()) as {
    categorias: { itens: { id: string; disponivel: boolean; opcoes: { id: string; tipo: string }[] }[] }[];
  };
  const item = cardapio.categorias.flatMap((c) => c.itens).find((i) => i.disponivel);
  const tamanho = item?.opcoes.find((o) => o.tipo === 'Tamanho');
  const { id } = (await (await request.post('/api/pedidos')).json()) as { id: string };
  const r = await request.post(`/api/pedidos/${id}/itens`, { headers: json, data: { idItem: item?.id, idsOpcoes: tamanho ? [tamanho.id] : [], quantidade: 1 } });
  expect(r.ok()).toBe(true);
  await page.addInitScript((idDoPedido) => localStorage.setItem('comanda:pedido', idDoPedido), id);
  await page.goto('/sacola');
  return id;
}

async function preencherEndereco(page: Page) {
  await page.getByLabel('Nome', { exact: true }).fill('Cliente Ponto');
  await page.getByLabel(/telefone/i).fill('(31) 90000-7777');
  await page.getByRole('combobox', { name: 'Bairro' }).selectOption('Centro');
  await page.getByLabel('Rua').fill('Rua do Ponto');
  await page.getByLabel('Número').fill('7');
}

test('sacola: "Usar minha localização" marca o ponto, que chega ao painel e volta como "mesmo lugar"', async ({ page, context, request }) => {
  // O cliente confirma pelo site, que recusa com a loja fechada (regressão de 27/11/2026, rodando à meia-noite).
  const loja = (await (await request.get('/api/loja/funcionamento')).json()) as { aberta: boolean };
  test.skip(!loja.aberta, 'a loja local está fora do horário agora: o site não confirma pedido');
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ ...PRACA, accuracy: 15 });
  const id = await carrinhoNaSacola(page, request);
  await preencherEndereco(page);

  await page.getByRole('button', { name: /Usar minha localização/ }).tap();
  const ponto = page.getByRole('group', { name: 'Localização para o entregador' });
  await expect(ponto).toContainText('✓ Localização marcada (± 15 m)');
  await expect(ponto.getByRole('link', { name: 'Ver no mapa' })).toHaveAttribute('href', /query=-19\.9321,-43\.9378/);
  // Regressão de 25/11/2026: o texto de "Ver no mapa" (link) ficava no alto da caixa e o de
  // "Remover" (botão), no meio. As caixas batiam; o que não batia era o texto.
  const centro = (nome: 'link' | 'button', rotulo: string) =>
    ponto.getByRole(nome, { name: rotulo }).evaluate((el) => {
      const faixa = document.createRange();
      faixa.selectNodeContents(el);
      const r = faixa.getBoundingClientRect();
      return r.y + r.height / 2;
    });
  expect(Math.abs((await centro('link', 'Ver no mapa')) - (await centro('button', 'Remover')))).toBeLessThan(2);

  await page.getByText('Dinheiro', { exact: true }).tap();
  await page.getByRole('button', { name: /Confirmar pedido/ }).tap();
  await expect.poll(async () => ((await (await request.get(`/api/pedidos/${id}`)).json()) as { status: string }).status).not.toBe('EmMontagem');
  const visao = (await (await request.get(`/api/pedidos/${id}`)).json()) as { numero: number; ponto?: { latitude: number; longitude: number; precisaoM?: number } };
  expect(visao.ponto).toMatchObject({ ...PRACA, precisaoM: 15 });

  // No painel (PN-03), o detalhe do pedido mostra o ponto.
  const painel = await context.newPage();
  await painel.setViewportSize({ width: 1280, height: 900 });
  await painel.goto('/painel/fila');
  await painel.locator(seletorDoPedido('fila__linha', id)).click();
  await expect(painel.locator('.fila__detalhe').getByRole('link', { name: 'Ver no mapa · Localização marcada (± 15 m)' })).toBeVisible();
  await painel.close();

  // Próximo pedido, no mesmo aparelho: "Entregar no mesmo lugar?" com a localização (regra 6).
  const proximo = await context.newPage();
  await carrinhoNaSacola(proximo, request);
  await expect(proximo.getByRole('group', { name: 'Entregar no mesmo lugar?' })).toContainText('Rua do Ponto, 7 · Centro · com a localização marcada');
  // Mudou o número: o ponto não vale mais (marcado para outro endereço).
  await proximo.getByLabel('Número').fill('8');
  await expect(proximo.getByText('O endereço mudou: marque a localização de novo.')).toBeVisible();
});

test('sem permissão para a localização: explica e aceita o link do Google Maps (regra 3)', async ({ page, request }) => {
  await carrinhoNaSacola(page, request);
  await preencherEndereco(page);
  await page.getByRole('button', { name: /Usar minha localização/ }).tap();
  // Os avisos do campo do ponto; fora do horário, a sacola também mostra o de loja fechada
  // (regressão de 28/11/2026, rodando depois da meia-noite).
  const doPonto = page.getByRole('group', { name: 'Localização para o entregador' }).getByRole('alert');
  await expect(doPonto).toHaveText('Sem permissão para usar a localização. Você pode colar o link do Google Maps.');

  const campo = page.getByLabel('ou cole o link do Google Maps');
  await campo.fill('https://www.google.com/maps/place/Pra%C3%A7a+da+Liberdade');
  await page.getByRole('button', { name: 'Usar link' }).tap();
  await expect(doPonto).toContainText('não traz a localização exata');

  await campo.fill(`https://maps.google.com/maps?q=${PRACA.latitude}%2C${PRACA.longitude}&z=17`);
  await page.getByRole('button', { name: 'Usar link' }).tap();
  await expect(page.getByRole('group', { name: 'Localização para o entregador' })).toContainText('✓ Localização marcada pelo link do Maps');
});

test('balcão (PN-07): cola a localização que o cliente mandou no WhatsApp; sem botão de GPS', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/painel/novo');
  await page.getByRole('button', { name: 'Entrega', exact: true }).click();
  await page.getByLabel('Rua').fill('Rua do Balcão');
  await page.getByLabel('Número').fill('10');
  const ponto = page.getByRole('group', { name: 'Localização para o entregador' });
  await expect(ponto.getByRole('button', { name: /Usar minha localização/ })).toHaveCount(0);
  await ponto.getByLabel('Link do Google Maps (a localização que o cliente mandou)').fill(`${PRACA.latitude}, ${PRACA.longitude}`);
  await ponto.getByRole('button', { name: 'Usar link' }).click();
  await expect(ponto).toContainText('✓ Localização marcada pelo link do Maps');
  await page.getByLabel('Número').fill('11');
  await expect(page.getByText('O endereço mudou: cole a localização de novo.')).toBeVisible();
});
