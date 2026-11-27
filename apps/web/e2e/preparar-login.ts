import { existsSync, mkdirSync } from 'node:fs';
import { type FullConfig, request } from '@playwright/test';

/** Onde fica a sessão do gestor local para os testes (fora do git). */
export const SESSAO_DO_GESTOR = 'e2e/.sessao/gestor.json';

/**
 * Rodada 6: o painel pede login. Antes dos testes, entra como o gestor local (as variáveis
 * GESTOR_INICIAL_* do .env, criadas pela carga inicial) e guarda o cookie para todos usarem.
 */
export default async function prepararLogin(config: FullConfig): Promise<void> {
  if (existsSync('../../.env')) process.loadEnvFile('../../.env');
  const email = process.env.GESTOR_INICIAL_EMAIL;
  const senha = process.env.GESTOR_INICIAL_SENHA;
  if (!email || !senha) throw new Error('Defina GESTOR_INICIAL_EMAIL e GESTOR_INICIAL_SENHA no .env (gestor do ambiente local).');
  const baseURL = config.projects[0]?.use.baseURL ?? 'http://forneria.localhost:8080';
  const contexto = await request.newContext({ baseURL });
  const resposta = await contexto.post('/api/sessao', { data: { email, senha } });
  if (!resposta.ok()) throw new Error(`O login do gestor local falhou (${resposta.status()}): ${await resposta.text()}`);
  mkdirSync('e2e/.sessao', { recursive: true });
  await contexto.storageState({ path: SESSAO_DO_GESTOR });
  await contexto.dispose();
}
