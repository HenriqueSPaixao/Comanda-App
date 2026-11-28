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
  /**
   * Ambiente local (máquina do desenvolvedor): liberam-se o Pix simulado e a aba Testes. O
   * painel pede login sempre (rodada 6). AMBIENTE_LOCAL=true; PAINEL_SEM_LOGIN=true, o nome
   * antigo, ainda vale.
   */
  ambienteLocal: boolean;
  pix: ConfiguracaoDoPix;
  /**
   * Domínio da plataforma (DOMINIO_DA_PLATAFORMA): as lojas novas ficam em <loja>.<domínio> e o
   * console do provedor em console.<domínio>. No ambiente local, localhost.
   */
  dominioDaPlataforma: string;
  /** Pasta das fotos do cardápio enviadas pelo painel (PN-02); o Caddy serve em /fotos-da-loja. */
  pastaDasFotos: string;
  /** Chave (32 bytes em base64) que cifra o segredo do app autenticador; sem ela, o console fica desligado. */
  chaveDoConsole?: string;
}

/**
 * Gateway do Pix. O simulado (padrão) não cobra nada e só existe para o ambiente local;
 * em produção, PIX_GATEWAY=mercado-pago com as credenciais da conta da loja.
 */
export type ConfiguracaoDoPix =
  | { gateway: 'simulado' }
  | {
      gateway: 'mercado-pago';
      tokenDeAcesso: string;
      segredoDoWebhook: string;
      emailDoPagador: string;
      /** Só no ambiente de teste do Mercado Pago: "APRO" faz o Pix de teste ser aprovado sozinho. */
      nomeDoPagador?: string;
    };

export const CONFIGURACAO = Symbol('Configuracao');

/**
 * Sem PIX_GATEWAY, o simulado só vale no ambiente local (AMBIENTE_LOCAL=true). Fora
 * dele a API não sobe: um servidor de verdade com o Pix simulado deixaria qualquer um
 * "pagar" pelo botão de teste.
 */
function lerPix(env: NodeJS.ProcessEnv): ConfiguracaoDoPix {
  const gateway = env.PIX_GATEWAY ?? (ehAmbienteLocal(env) ? 'simulado' : undefined);
  if (!gateway) throw new Error('Defina PIX_GATEWAY=mercado-pago (o Pix simulado só vale no ambiente local).');
  if (gateway === 'simulado') {
    // Regressão de 27/11/2026: escrito no .env de um servidor de verdade, o simulado passava.
    if (!ehAmbienteLocal(env)) throw new Error('PIX_GATEWAY=simulado só vale no ambiente local (AMBIENTE_LOCAL=true).');
    return { gateway };
  }
  if (gateway !== 'mercado-pago') throw new Error(`PIX_GATEWAY inválido: use "simulado" ou "mercado-pago".`);
  const exigida = (nome: string): string => {
    const valor = env[nome]?.trim();
    if (!valor) throw new Error(`PIX_GATEWAY=mercado-pago exige a variável ${nome} (arquivo .env).`);
    return valor;
  };
  return {
    gateway,
    tokenDeAcesso: exigida('MERCADO_PAGO_TOKEN_DE_ACESSO'),
    segredoDoWebhook: exigida('MERCADO_PAGO_SEGREDO_DO_WEBHOOK'),
    emailDoPagador: exigida('MERCADO_PAGO_EMAIL_DO_PAGADOR'),
    ...(env.MERCADO_PAGO_NOME_DO_PAGADOR?.trim() ? { nomeDoPagador: env.MERCADO_PAGO_NOME_DO_PAGADOR.trim() } : {}),
  };
}

const ehAmbienteLocal = (env: NodeJS.ProcessEnv) => env.AMBIENTE_LOCAL === 'true' || env.PAINEL_SEM_LOGIN === 'true';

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
    ambienteLocal: ehAmbienteLocal(env),
    pix: lerPix(env),
    dominioDaPlataforma: (env.DOMINIO_DA_PLATAFORMA ?? 'localhost').trim().toLowerCase(),
    pastaDasFotos: env.PASTA_DAS_FOTOS?.trim() || '/dados/fotos',
    ...(env.CHAVE_DO_CONSOLE?.trim() ? { chaveDoConsole: env.CHAVE_DO_CONSOLE.trim() } : {}),
  };
}
