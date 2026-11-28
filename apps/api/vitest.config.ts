import { defineConfig } from 'vitest/config';

/**
 * `vitest run`: testes de unidade (rápidos, sem banco).
 * `vitest run --mode integracao`: testes contra o PostgreSQL do docker compose.
 */
export default defineConfig(({ mode }) => ({
  test:
    mode === 'integracao'
      ? // 15 s: o 1º teste paga a abertura das conexões, e o do Pix espera o distribuidor até 5 s
        // (o limite padrão de 5 s derrubou o teste do carrinho em 25/11/2026).
        { include: ['src/**/*.integracao.test.ts'], testTimeout: 15_000 }
      : // 15 s: os testes de senha fazem o hash de verdade, lento de propósito; com todos os
        // arquivos rodando juntos, o do console passou dos 5 s padrão em 27/11/2026.
        { include: ['src/**/*.test.ts'], exclude: ['src/**/*.integracao.test.ts', '**/node_modules/**'], testTimeout: 15_000 },
}));
