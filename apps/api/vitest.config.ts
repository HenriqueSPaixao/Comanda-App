import { defineConfig } from 'vitest/config';

/**
 * `vitest run`: testes de unidade (rápidos, sem banco).
 * `vitest run --mode integracao`: testes contra o PostgreSQL do docker compose.
 */
export default defineConfig(({ mode }) => ({
  test:
    mode === 'integracao'
      ? { include: ['src/**/*.integracao.test.ts'] }
      : { include: ['src/**/*.test.ts'], exclude: ['src/**/*.integracao.test.ts', '**/node_modules/**'] },
}));
