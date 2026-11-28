import { existsSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { codigoDoApp, cpfSorteado } from './apoio';

// Rodada 6, parte 2 (console do provedor) no navegador: o provedor entra com senha e o código
// do app autenticador, cadastra a loja (CP-01) e o gestor (CP-02), o gestor entra no painel da
// loja nova, e o provedor suspende a loja (UC22).
test.setTimeout(90_000);
test.use({ storageState: { cookies: [], origins: [] } });
if (existsSync('../../.env')) process.loadEnvFile('../../.env');
const CONSOLE = 'http://console.localhost:8080';
const PROVEDOR = {
  email: process.env.PROVEDOR_INICIAL_EMAIL ?? '',
  senha: process.env.PROVEDOR_INICIAL_SENHA ?? '',
  segredo: process.env.PROVEDOR_INICIAL_SEGREDO ?? '',
};

test('o provedor cadastra a loja e o gestor; o gestor entra no painel da loja nova; a loja é suspensa', async ({ page, browser }) => {
  await page.goto(`${CONSOLE}/`);
  await expect(page).toHaveURL(`${CONSOLE}/entrar`);

  await page.getByLabel('E-mail').fill(PROVEDOR.email);
  await page.getByLabel('Senha').fill(PROVEDOR.senha);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByRole('alert')).toHaveText('E-mail, senha ou código incorretos.');
  // O passo seguinte do app: o console não aceita o mesmo código duas vezes.
  await page.getByLabel('Código do app autenticador').fill(codigoDoApp(PROVEDOR.segredo, 1));
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(`${CONSOLE}/`);
  await expect(page.getByRole('list', { name: 'Lojas da plataforma' })).toContainText('Forneria Guadalupe');

  // CP-01: a loja nova, com o endereço sugerido pelo nome.
  const marca = Date.now().toString(36);
  await page.getByRole('button', { name: 'Nova loja' }).click();
  await page.getByLabel('Nome da loja (o que o cliente vê)').fill(`Pizzaria E2E ${marca}`);
  await page.getByLabel('Contratante (razão social)').fill('E2E Alimentos Ltda.');
  await page.getByLabel('CPF ou CNPJ').fill(cpfSorteado());
  await expect(page.getByLabel('Endereço da loja')).toHaveValue(`pizzaria-e2e-${marca}`);
  await page.getByRole('button', { name: 'Criar loja' }).click();
  await expect(page).toHaveURL(new RegExp(`${CONSOLE}/lojas/[0-9a-f-]{36}\\?nova=1$`));
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Pizzaria E2E ${marca}`);

  // CP-02: o acesso do gestor.
  const gestor = { nome: 'Gestor E2E', email: `gestor-${marca}@e2e.localhost` };
  await page.getByLabel('Nome', { exact: true }).fill(gestor.nome);
  await page.getByLabel('E-mail').fill(gestor.email);
  await page.getByRole('button', { name: 'Gerar acesso' }).click();
  const temporaria = ((await page.locator('.equipe__senha code').textContent()) ?? '').trim();
  expect(temporaria).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  const painel = `http://pizzaria-e2e-${marca}.localhost:8080`;
  await expect(page.locator('.equipe__senha')).toContainText(`${painel}/painel`);

  // O gestor, no painel da loja nova: troca a senha temporária e chega à fila.
  const loja = await browser.newPage({ storageState: { cookies: [], origins: [] } });
  await loja.goto(`${painel}/entrar`);
  await loja.getByLabel('E-mail').fill(gestor.email);
  await loja.getByLabel('Senha').fill(temporaria);
  await loja.getByRole('button', { name: 'Entrar' }).click();
  await loja.getByLabel('Nova senha', { exact: true }).fill('Pizzaria nova no ar 2026');
  await loja.getByLabel('Repita a nova senha').fill('Pizzaria nova no ar 2026');
  await loja.getByRole('button', { name: 'Salvar e continuar' }).click();
  await expect(loja).toHaveURL(`${painel}/painel/fila`);
  await expect(loja.locator('.painel__loja')).toHaveText(`Pizzaria E2E ${marca}`);
  await loja.close();

  // UC22: suspende e reativa.
  page.once('dialog', (d) => void d.accept());
  await page.getByRole('button', { name: 'Suspender loja' }).click();
  await expect(page.getByRole('status')).toHaveText(`Pizzaria E2E ${marca} suspensa.`);
  await expect(page.getByRole('button', { name: 'Reativar loja' })).toBeVisible();

  // Regressão de 25/11/2026: a marca da loja suspensa (borda à esquerda) empurrava o texto da linha.
  await page.goto(`${CONSOLE}/`);
  await expect(page.locator('.console__loja[data-suspensa]').first()).toBeVisible();
  const inicio = await page.locator('.console__nome').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().left)));
  expect(new Set(inicio).size, `início do nome em cada linha: ${inicio.join(', ')}`).toBe(1);

  // Antes do piloto (27/11/2026): as mensagens entre módulos que pararam, pela barra do console.
  await page.getByRole('navigation', { name: 'Seções do console' }).getByRole('link', { name: 'Mensagens com falha' }).click();
  await expect(page).toHaveURL(`${CONSOLE}/mensagens`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mensagens com falha');
  const lista = page.getByRole('list', { name: 'Mensagens paradas' });
  await expect(lista.locator('li').first()).toBeVisible();
  const paradas = (await (await page.request.get(`${CONSOLE}/api/console/mensagens-com-falha`)).json()) as unknown[];
  if (paradas.length === 0) await expect(lista).toHaveText('Nenhuma mensagem parada.');
  else await expect(lista.getByRole('button', { name: 'Tentar de novo' })).toHaveCount(paradas.length);
});
