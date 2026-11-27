import { defineConfig } from '@playwright/test';
import { SESSAO_DO_GESTOR } from './e2e/preparar-login';

/**
 * Testes de ponta a ponta no navegador (Playwright), contra a pilha do docker compose
 * (`docker compose up`): o que o Vitest não alcança, como layout no celular e fluxos entre telas.
 * Usam o Chrome instalado na máquina, sem baixar navegadores.
 *
 * Rodar: `corepack pnpm --filter @comanda/web test:e2e`.
 */
export default defineConfig({
  testDir: 'e2e',
  testMatch: '**/*.e2e.ts',
  // Rodada 6: entra como o gestor local uma vez e todos os testes usam essa sessão.
  globalSetup: './e2e/preparar-login.ts',
  // Um por vez: a máquina tem pouca RAM e os testes dividem o mesmo banco local.
  workers: 1,
  fullyParallel: false,
  timeout: 30_000,
  reporter: 'list',
  use: {
    baseURL: process.env.URL_DA_LOJA ?? 'http://forneria.localhost:8080',
    channel: 'chrome',
    headless: true,
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    trace: 'retain-on-failure',
    storageState: SESSAO_DO_GESTOR,
  },
});
