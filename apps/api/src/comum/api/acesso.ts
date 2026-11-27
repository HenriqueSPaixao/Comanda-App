import { type Acao, type PapelDeAcesso, pode } from '../dominio/permissoes';

/** Nome do cookie da sessão do painel e da cozinha. */
export const COOKIE_DA_SESSAO = 'comanda_sessao';

/** O que a Plataforma devolve ao conferir o cookie: quem é e se ainda falta trocar a senha. */
export interface SessaoVerificada {
  quem: { tipo: 'Pessoa' | 'Tablet'; id: string; nome: string; papel: PapelDeAcesso };
  trocarSenha: boolean;
}

/**
 * Porta (artefato 18, regra R1): as rotas de todos os módulos conferem a sessão sem importar
 * nada da Plataforma. No monólito, quem implementa é o controlador de acesso da Plataforma.
 */
export interface VerificadorDeSessao {
  verificar(token: string): Promise<SessaoVerificada | undefined>;
}
export const VERIFICADOR_DE_SESSAO = 'VerificadorDeSessao';

export type Recusa = { status: 401 | 403 | 404; codigo: string; mensagem: string };

const MUDA = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * Decide se a requisição passa (rodada 6). Função pura, com teste (acesso.test.ts); a guarda
 * do NestJS só junta os dados da requisição e devolve a recusa como resposta HTTP.
 */
export function decidirAcesso(r: {
  sessao: SessaoVerificada | undefined;
  acao: Acao;
  metodo: string;
  host: string;
  origem?: string;
  ambienteLocal: boolean;
}): 'ok' | Recusa {
  // A aba Testes nem existe fora da máquina do desenvolvedor.
  if (r.acao === 'testes' && !r.ambienteLocal) return { status: 404, codigo: 'NAO_ENCONTRADO', mensagem: 'Não encontrado.' };
  if (!r.sessao) return { status: 401, codigo: 'LOGIN_NECESSARIO', mensagem: 'Entre com o seu e-mail e senha.' };
  // O cookie vai junto em pedidos de outros sites; o SameSite=Lax barra a maioria, e a origem confere o resto.
  if (MUDA.has(r.metodo.toUpperCase()) && !mesmaOrigem(r.origem, r.host)) {
    return { status: 403, codigo: 'ORIGEM_INVALIDA', mensagem: 'Pedido de outro site recusado.' };
  }
  if (r.sessao.trocarSenha) return { status: 403, codigo: 'TROCAR_SENHA', mensagem: 'Troque a senha temporária para continuar.' };
  if (!pode(r.sessao.quem.papel, r.acao)) return { status: 403, codigo: 'SEM_PERMISSAO', mensagem: 'Seu acesso não permite esta ação.' };
  return 'ok';
}

/** Sem cabeçalho Origin, aceita (o SameSite do cookie já barra); com ele, só o próprio endereço. */
export function mesmaOrigem(origem: string | undefined, host: string): boolean {
  if (!origem) return true;
  try {
    return new URL(origem).host === host;
  } catch {
    return false;
  }
}

/** "a=1; comanda_sessao=xyz" → "xyz". */
export function lerCookie(cabecalho: string | undefined, nome: string): string | undefined {
  if (!cabecalho) return undefined;
  for (const parte of cabecalho.split(';')) {
    const [chave, ...valor] = parte.trim().split('=');
    if (chave === nome) return valor.join('=') || undefined;
  }
  return undefined;
}
