import type { Kysely } from 'kysely';
import { executarNoTenant } from '../comum/infra/contexto-do-tenant';
import { type BancoDeAcesso, RepositorioDeAcesso } from '../modulos/plataforma/infra/repositorio-de-acesso';

/**
 * Ambiente local (rodada 6): garante o gestor da Forneria com o e-mail e a senha do .env
 * (GESTOR_INICIAL_EMAIL e GESTOR_INICIAL_SENHA), já sem senha temporária. Em produção, o
 * gestor nasce pelo console do provedor (UC20), com senha temporária.
 * Devolve se criou agora.
 */
export async function garantirGestorInicial(
  db: Kysely<BancoDeAcesso>,
  contexto: { idTenant: string; nome: string; dominio: string },
  email: string,
  senha: string,
): Promise<boolean> {
  const repositorio = new RepositorioDeAcesso(db);
  return executarNoTenant(contexto, () =>
    repositorio.emTransacao(async (s) => {
      const tenant = await s.tenant();
      if (tenant.contasDeAcesso.some((c) => c.email === email.trim().toLowerCase())) return false;
      tenant.criarAcesso('Gestor', email, 'Gestor');
      const conta = tenant.contasDeAcesso.find((c) => c.email === email.trim().toLowerCase());
      conta?.trocarSenha(senha);
      await s.salvarEquipe(tenant);
      return true;
    }),
  );
}
