import { type Page, expect, test } from '@playwright/test';

// PN-02 (antes do piloto, 27/11/2026) no navegador: o gestor cria a categoria e o item com foto,
// a foto vai reduzida para a pasta do servidor e aparece na vitrine; depois edita o item e muda
// de categoria. As categorias de teste são reaproveitadas de uma rodada para outra.
test.setTimeout(90_000);

/** PNG de 2×2 px de verdade: o navegador precisa decodificar para reduzir. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR42mN8bWTBwMDAxMDAwMDAAAAQ2QFZ8tJ4xAAAAABJRU5ErkJggg==',
  'base64',
);

interface VisaoDoCardapio {
  categorias: { id: string; nome: string; itens: { id: string; nome: string; precoCentavos: number; foto?: string; descricao?: string }[] }[];
}

async function garantirCategoria(page: Page, nome: string): Promise<void> {
  const lista = page.getByRole('navigation', { name: 'Categorias' });
  // Conta só depois de o cardápio carregar: antes, a lista não existe e a categoria parecia faltar.
  await expect(lista.getByRole('button').first()).toBeVisible();
  if ((await lista.getByRole('button', { name: new RegExp(`^${nome} ·`) }).count()) > 0) return;
  await page.getByLabel('Nova categoria').fill(nome);
  await page.getByRole('button', { name: 'Criar categoria' }).click();
  await expect(page.getByRole('status')).toHaveText(`Categoria ${nome} criada. Agora é só pôr os itens.`);
}

test('o gestor cria o item com foto, a vitrine mostra, e o item muda de categoria', async ({ page, request }) => {
  const marca = Date.now().toString(36);
  const nome = `Item E2E ${marca}`;
  await page.goto('/painel/cardapio');
  await garantirCategoria(page, 'Categoria E2E');
  await garantirCategoria(page, 'Categoria E2E 2');
  const categorias = page.getByRole('navigation', { name: 'Categorias' });
  await categorias.getByRole('button', { name: /^Categoria E2E ·/ }).click();
  await expect(page.getByRole('heading', { name: 'Categoria E2E', exact: true })).toBeVisible();

  // PN-02: item novo, sem tamanho; sem nome e sem preço, a tela diz o que falta.
  await page.getByRole('button', { name: '+ Novo item' }).click();
  const form = page.getByRole('form', { name: 'Novo item' });
  await form.getByRole('button', { name: 'Salvar' }).click();
  await expect(form.getByRole('alert')).toHaveText('Informe o nome do item.');
  await expect(form.getByLabel('Nome')).toBeFocused();
  await form.getByLabel('Nome').fill(nome);
  await form.getByLabel('Descrição').fill('Feito pelo teste de navegador.');
  await form.getByRole('button', { name: 'Salvar' }).click();
  await expect(form.getByRole('alert')).toHaveText('Escolha a faixa de tamanhos ou informe o preço.');
  await form.getByLabel('Preço (R$)').fill('12,50');

  // A foto: reduzida no navegador e guardada no servidor.
  await form.locator('input[type="file"]').setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: PNG });
  const previa = form.getByRole('img', { name: `Foto de ${nome}` });
  await expect(previa).toHaveAttribute('src', /^\/fotos-da-loja\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.(webp|jpg)$/);
  await expect(form.getByText('Trocar foto')).toBeVisible();
  await form.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('status')).toHaveText(`${nome} entrou no cardápio.`);
  await expect(page.getByRole('row', { name: new RegExp(nome) })).toContainText('R$ 12,50');

  // Na vitrine, com a foto, que o Caddy serve da pasta do servidor.
  let vitrine = (await (await request.get('/api/cardapio')).json()) as VisaoDoCardapio;
  const criado = vitrine.categorias.find((c) => c.nome === 'Categoria E2E')?.itens.find((i) => i.nome === nome);
  expect(criado).toMatchObject({ precoCentavos: 1250, descricao: 'Feito pelo teste de navegador.' });
  const foto = await request.get(criado?.foto ?? '');
  expect(foto.ok()).toBe(true);
  expect(foto.headers()['content-type']).toMatch(/^image\/(webp|jpeg)$/);
  expect(foto.headers()['x-content-type-options']).toBe('nosniff');

  // Editar: outro preço e outra categoria; o item leva a foto junto.
  await page.getByRole('button', { name: `Editar ${nome}` }).click();
  const edicao = page.getByRole('form', { name: `Editar ${nome}` });
  await expect(edicao.getByLabel('Preço (R$)')).toHaveValue('12,50');
  await edicao.getByLabel('Preço (R$)').fill('13');
  await edicao.getByLabel('Categoria').selectOption({ label: 'Categoria E2E 2' });
  await edicao.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('status')).toHaveText(`${nome} salvo.`);
  vitrine = (await (await request.get('/api/cardapio')).json()) as VisaoDoCardapio;
  expect(vitrine.categorias.find((c) => c.nome === 'Categoria E2E')?.itens.some((i) => i.nome === nome)).toBe(false);
  expect(vitrine.categorias.find((c) => c.nome === 'Categoria E2E 2')?.itens.find((i) => i.nome === nome)).toMatchObject({
    id: criado?.id,
    precoCentavos: 1300,
    foto: criado?.foto,
  });
});

test('a foto que não é imagem é recusada pelo servidor, mesmo dizendo que é', async ({ request }) => {
  const r = await request.post('/api/cardapio/fotos', { headers: { 'Content-Type': 'image/png' }, data: Buffer.from('<svg onload="alert(1)"/>') });
  expect(r.status()).toBe(422);
  expect(((await r.json()) as { mensagem: string }).mensagem).toBe('Envie uma foto em JPEG, PNG ou WebP.');
});

test('no celular, a tela de editar o item não rola de lado', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/painel/cardapio');
  await page.getByRole('button', { name: '+ Novo item' }).click();
  await expect(page.getByRole('form', { name: 'Novo item' })).toBeVisible();
  const largura = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(largura).toBeLessThanOrEqual(390);
});

// Erro de 02/12/2026, achado na captura de "Fora do cardápio": no celular, a tabela de itens
// (nome, preço, etiquetas e esgotado) alargava a página para 486 px, e a tela inteira rolava de lado.
test('no celular, a lista de itens não alarga a página', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/painel/cardapio');
  await expect(page.getByRole('table')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
