import { existsSync } from 'node:fs';
import { type Browser, expect, test } from '@playwright/test';
import { SESSAO_DO_GESTOR } from './preparar-login';

// Rodada 6 (login) no navegador: o painel pede login, a senha temporária é trocada no primeiro
// acesso, o balcão só vê a operação, e o tablet da cozinha conecta com o código do gestor.
test.setTimeout(60_000);
if (existsSync('../../.env')) process.loadEnvFile('../../.env');
const GESTOR = { email: process.env.GESTOR_INICIAL_EMAIL ?? '', senha: process.env.GESTOR_INICIAL_SENHA ?? '' };

/** Navegador sem sessão nenhuma (outra pessoa, outro aparelho). */
const semSessao = (browser: Browser) => browser.newPage({ storageState: { cookies: [], origins: [] } });
const comGestor = (browser: Browser) => browser.newPage({ storageState: SESSAO_DO_GESTOR });

test('sem login, o painel leva a /entrar e volta para a mesma tela; sair encerra', async ({ browser }) => {
  const page = await semSessao(browser);
  await page.goto('/painel/fila');
  await expect(page).toHaveURL(/\/entrar\?volta=%2Fpainel%2Ffila$/);

  await page.getByLabel('E-mail').fill(GESTOR.email);
  await page.getByLabel('Senha').fill('senha errada');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByRole('alert')).toHaveText('E-mail ou senha incorretos.');

  await page.getByLabel('Senha').fill(GESTOR.senha);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/painel\/fila$/);
  await expect(page.locator('.painel__quem')).toContainText('Gestor');

  await page.getByRole('button', { name: 'Sair' }).click();
  await expect(page).toHaveURL(/\/entrar$/);
  await page.goto('/painel/fila');
  await expect(page).toHaveURL(/\/entrar\?volta=/);
  await page.close();
});

test('o gestor cadastra o balcão; no primeiro acesso troca a senha; o balcão só vê a operação', async ({ browser }) => {
  const gestor = await comGestor(browser);
  const email = `balcao-${Date.now()}@forneria.localhost`;
  await gestor.goto('/painel/equipe');
  const nova = gestor.locator('form.equipe__nova');
  await nova.getByLabel('Nome').fill('Bia do Balcão');
  await nova.getByLabel('E-mail').fill(email);
  await nova.getByRole('button', { name: 'Balcão' }).click();
  await nova.getByRole('button', { name: 'Adicionar e gerar senha' }).click();
  const temporaria = (await gestor.locator('.equipe__senha code').textContent())?.trim() ?? '';
  expect(temporaria).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/);

  const bia = await semSessao(browser);
  await bia.goto('/entrar');
  await bia.getByLabel('E-mail').fill(email);
  await bia.getByLabel('Senha').fill(temporaria);
  await bia.getByRole('button', { name: 'Entrar' }).click();
  await expect(bia.getByRole('heading', { name: 'Crie a sua senha' })).toBeVisible();
  await bia.getByLabel('Nova senha', { exact: true }).fill('12345678');
  await bia.getByLabel('Repita a nova senha').fill('12345678');
  await bia.getByRole('button', { name: 'Salvar e continuar' }).click();
  await expect(bia.getByRole('alert')).toContainText('fácil de adivinhar');
  await bia.getByLabel('Nova senha', { exact: true }).fill('Balcão da Forneria 2026');
  await bia.getByLabel('Repita a nova senha').fill('Balcão da Forneria 2026');
  await bia.getByRole('button', { name: 'Salvar e continuar' }).click();
  await expect(bia).toHaveURL(/\/painel\/fila$/);
  await expect(bia.getByRole('navigation', { name: 'Seções do painel' }).locator('.painel__nav-item')).toHaveText(['Fila', 'Novo pedido', 'Loja']);

  // UC10: na Loja, o balcão só pausa e reabre; as configurações são do gestor.
  await bia.goto('/painel/loja');
  await expect(bia.getByRole('button', { name: 'Pausar 30 min' })).toBeVisible();
  await expect(bia.getByRole('form', { name: 'Horário' })).toHaveCount(0);
  const regras = await bia.request.put('/api/painel/loja/regras', { data: { pedidoMinimoCentavos: 0, tempoPreparoMin: 40 } });
  expect(regras.status()).toBe(403);

  // Página do gestor: o balcão volta para a fila.
  await bia.goto('/painel/promocoes');
  await expect(bia).toHaveURL(/\/painel\/fila$/);

  // O gestor tira a pessoa da equipe: o acesso cai na hora.
  gestor.once('dialog', (d) => void d.accept());
  await gestor.locator('.equipe__pessoa', { hasText: email }).getByRole('button', { name: 'Tirar da equipe' }).click();
  await expect(gestor.locator('.equipe__pessoa', { hasText: email })).toContainText('Fora da equipe');
  // Regressão de 25/11/2026: nas linhas de quem saiu, sem as ações, as colunas andavam para a direita.
  const colunas = await gestor.locator('.equipe__papel').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().left)));
  expect(new Set(colunas).size, `posições da coluna Papel: ${colunas.join(', ')}`).toBe(1);
  await bia.reload();
  await expect(bia).toHaveURL(/\/entrar\?volta=/);
  await Promise.all([gestor.close(), bia.close()]);
});

test('o tablet da cozinha conecta com o código do gestor e cai quando é desconectado', async ({ browser }) => {
  const gestor = await comGestor(browser);
  await gestor.goto('/painel/equipe');
  await gestor.getByRole('button', { name: 'Conectar tablet' }).click();
  const codigo = ((await gestor.locator('.equipe__codigo--grande').textContent()) ?? '').replace(/\D/g, '');
  expect(codigo).toMatch(/^\d{6}$/);

  const tablet = await semSessao(browser);
  await tablet.goto('/cozinha');
  await expect(tablet.getByRole('heading', { name: 'Conectar este tablet' })).toBeVisible();
  await tablet.getByLabel('Código de 6 dígitos').fill(codigo === '000000' ? '111111' : '000000');
  await tablet.getByRole('button', { name: 'Conectar' }).click();
  await expect(tablet.getByRole('alert')).toContainText('não vale');
  await tablet.getByLabel('Código de 6 dígitos').fill(codigo);
  await tablet.getByLabel('Nome do tablet (opcional)').fill('Forno E2E');
  await tablet.getByRole('button', { name: 'Conectar' }).click();
  await expect(tablet.getByRole('heading', { name: 'O que este tablet mostra?' })).toBeVisible();

  // O gestor desconecta: o tablet volta para o código.
  await gestor.getByRole('button', { name: 'Fechar' }).click();
  gestor.once('dialog', (d) => void d.accept());
  await gestor.locator('.equipe__pessoa', { hasText: 'Forno E2E' }).getByRole('button', { name: 'Desconectar' }).click();
  await expect(gestor.locator('.equipe__pessoa', { hasText: 'Forno E2E' })).toHaveCount(0);
  await tablet.reload();
  await expect(tablet.getByRole('heading', { name: 'Conectar este tablet' })).toBeVisible();
  await Promise.all([gestor.close(), tablet.close()]);
});
