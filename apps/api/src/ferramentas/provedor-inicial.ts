import type { Kysely } from 'kysely';
import { deBase32 } from '../modulos/plataforma/dominio/autenticador';
import { ContaDoProvedor } from '../modulos/plataforma/dominio/conta-do-provedor';
import { hashDaSenha } from '../modulos/plataforma/dominio/senha';
import type { Cifra } from '../modulos/plataforma/infra/cifra';
import { type BancoDoConsole, RepositorioDoConsole } from '../modulos/plataforma/infra/repositorio-do-console';

/**
 * Ambiente local (rodada 6, parte 2): garante o provedor do .env (PROVEDOR_INICIAL_EMAIL,
 * _SENHA e _SEGREDO, este em base32) já com o app autenticador ligado, para entrar no console
 * local e para os testes de navegador gerarem o código. Em produção, a conta nasce pelo
 * terminal (provedor.js) e a pessoa configura o app no primeiro acesso.
 */
export async function garantirProvedorInicial(
  db: Kysely<BancoDoConsole>,
  cifra: Cifra,
  dados: { email: string; senha: string; segredo: string },
): Promise<boolean> {
  const repositorio = new RepositorioDoConsole(db, cifra);
  if (await repositorio.provedorPorEmail(dados.email)) return false;
  const { conta } = ContaDoProvedor.criar('Provedor local', dados.email);
  const configurada = ContaDoProvedor.reconstituir({
    ...conta.copiaDoEstado(),
    hashDaSenha: hashDaSenha(dados.senha),
    segredo: deBase32(dados.segredo),
    autenticadorAtivo: true,
  });
  await repositorio.salvarProvedor(configurada);
  return true;
}
