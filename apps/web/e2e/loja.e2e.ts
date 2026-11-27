import { expect, test } from '@playwright/test';

// UC10 (configurações da loja, decisões de 26/11/2026) no navegador: a pausa que volta sozinha,
// o bairro com taxa e tempo, o horário nos campos e a tela no celular.
const BAIRRO = 'Bairro de Teste E2E';

interface Vitrine {
  aberta: boolean;
  situacao: string;
  zonas: { nome: string; taxaCentavos: number; tempoMin: number }[];
}

// Se um teste cair no meio, a loja local não fica pausada para os outros.
test.afterEach(async ({ request }) => {
  await request.delete('/api/painel/loja/pausa');
});

test('o gestor pausa os pedidos, o site mostra a volta, e reabre antes', async ({ page, request }) => {
  const antes = (await (await request.get('/api/loja/funcionamento')).json()) as Vitrine;
  test.skip(!antes.aberta, 'a loja local está fora do horário agora: a pausa não aparece');

  await page.goto('/painel/loja');
  await expect(page.getByRole('heading', { level: 1, name: 'Loja' })).toBeVisible();
  await page.getByRole('button', { name: 'Pausar 30 min' }).click();
  await expect(page.getByRole('status')).toHaveText('Pedidos do site pausados.');
  await expect(page.locator('.ajustes__situacao')).toHaveText(/^Pausada · volta (amanhã )?às \d{2}:\d{2}$/);

  const site = await page.context().newPage();
  await site.goto('/');
  await expect(site.getByText(/^Pausada · volta (amanhã )?às \d{2}:\d{2}$/)).toBeVisible();

  await page.getByRole('button', { name: 'Reabrir agora' }).click();
  await expect(page.getByRole('status')).toHaveText('Loja recebendo pedidos de novo.');
  await expect(page.getByRole('button', { name: 'Pausar 1 hora' })).toBeVisible();
  await site.reload();
  await expect(site.getByText('Aberto agora')).toBeVisible();
  await site.close();
});

test('bairro com taxa e tempo: a vitrine mostra o tempo, e o bairro parado sai da sacola', async ({ page, request }) => {
  await page.goto('/painel/loja');
  const lista = page.getByRole('list', { name: 'Bairros' });
  await expect(lista).toBeVisible();
  const linha = lista.locator('li', { hasText: BAIRRO });
  const tempo = 10 + Math.floor(Math.random() * 40);

  // O bairro fica guardado (parado) entre as execuções: só é cadastrado na primeira.
  if ((await linha.count()) === 0) {
    const novo = page.getByRole('form', { name: 'Adicionar bairro' });
    await novo.getByLabel('Bairro').fill(BAIRRO);
    await novo.getByLabel('Taxa (R$)').fill('4,50');
    await novo.getByLabel('Tempo até lá (min)').fill(String(tempo));
    await novo.getByRole('button', { name: 'Adicionar bairro' }).click();
    await expect(page.getByRole('status')).toHaveText(`${BAIRRO} adicionado.`);
  }
  if ((await linha.getByRole('button', { name: 'Voltar a atender' }).count()) > 0) {
    await linha.getByRole('button', { name: 'Voltar a atender' }).click();
    await expect(page.getByRole('status')).toHaveText(`${BAIRRO} voltou para a sacola.`);
  }

  await linha.getByRole('button', { name: `Editar ${BAIRRO}` }).click();
  const edicao = page.getByRole('form', { name: `Editar ${BAIRRO}` });
  await edicao.getByLabel('Taxa (R$)').fill('4,50');
  await edicao.getByLabel('Tempo até lá (min)').fill(String(tempo));
  await edicao.getByRole('button', { name: 'Salvar bairro' }).click();
  await expect(page.getByRole('status')).toHaveText(`${BAIRRO} salvo.`);
  const vitrine = (await (await request.get('/api/loja/funcionamento')).json()) as Vitrine;
  expect(vitrine.zonas).toContainEqual({ nome: BAIRRO, taxaCentavos: 450, tempoMin: tempo });

  // As colunas de taxa começam no mesmo ponto em todas as linhas (como na Equipe).
  const inicio = await lista.locator('.ajustes__bairro .numero').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().left)));
  expect(new Set(inicio).size, `início da taxa em cada linha: ${inicio.join(', ')}`).toBe(1);

  await linha.getByRole('button', { name: 'Parar de atender' }).click();
  await expect(page.getByRole('status')).toHaveText(`${BAIRRO} saiu da sacola. Os pedidos antigos continuam com ele.`);
  const depois = (await (await request.get('/api/loja/funcionamento')).json()) as Vitrine;
  expect(depois.zonas.map((z) => z.nome)).not.toContain(BAIRRO);
});

test('o horário aparece nos campos, inclusive o fim à meia-noite (24:00 no servidor)', async ({ page }) => {
  await page.goto('/painel/loja');
  const horario = page.getByRole('form', { name: 'Horário' });
  await expect(horario).toBeVisible();
  const valores = await horario.locator('input[type="time"]').evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value));
  // O campo de hora não aceita 24:00: sem a conversão, ele aparecia vazio.
  expect(valores.length, 'a loja local precisa de algum turno no horário').toBeGreaterThan(0);
  expect(valores.filter((v) => !/^\d{2}:\d{2}$/.test(v)), 'campos de hora vazios').toEqual([]);
});

test('no celular, a tela da loja não rola de lado', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/painel/loja');
  await expect(page.getByRole('form', { name: 'Horário' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Bairros' })).toBeVisible();
  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(sobra, 'a página passa da largura da tela').toBeLessThanOrEqual(0);
});
