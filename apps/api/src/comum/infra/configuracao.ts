/** Papéis de banco: um por módulo (DF-09 do artefato 19). */
export type PapelDoBanco =
  | 'mod_plataforma'
  | 'mod_cardapio'
  | 'mod_pedidos'
  | 'mod_pagamentos'
  | 'mod_cozinha'
  | 'mod_entregas'
  | 'comanda_distribuidor';

export const PAPEIS_DO_BANCO: PapelDoBanco[] = [
  'mod_plataforma',
  'mod_cardapio',
  'mod_pedidos',
  'mod_pagamentos',
  'mod_cozinha',
  'mod_entregas',
  'comanda_distribuidor',
];

export interface Configuracao {
  banco: { host: string; porta: number; nome: string };
  /** Senha de cada papel, da variável SENHA_<PAPEL>. Nunca no código. */
  senhas: Partial<Record<PapelDoBanco, string>>;
  porta: number;
  /** Só no ambiente local: libera as rotas do painel sem login (o login vem numa rodada seguinte). */
  painelSemLogin: boolean;
}

export const CONFIGURACAO = Symbol('Configuracao');

export function variavelDaSenha(papel: PapelDoBanco): string {
  return `SENHA_${papel.toUpperCase()}`;
}

export function lerConfiguracao(env: NodeJS.ProcessEnv = process.env): Configuracao {
  const senhas: Partial<Record<PapelDoBanco, string>> = {};
  for (const papel of PAPEIS_DO_BANCO) {
    const senha = env[variavelDaSenha(papel)];
    if (senha) senhas[papel] = senha;
  }
  return {
    banco: {
      host: env.BANCO_HOST ?? 'localhost',
      porta: Number(env.BANCO_PORTA ?? 5432),
      nome: env.BANCO_NOME ?? 'comanda',
    },
    senhas,
    porta: Number(env.PORTA ?? 3000),
    painelSemLogin: env.PAINEL_SEM_LOGIN === 'true',
  };
}
