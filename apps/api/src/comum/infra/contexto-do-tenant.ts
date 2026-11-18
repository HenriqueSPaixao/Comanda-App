import { AsyncLocalStorage } from 'node:async_hooks';
import { type Kysely, type Transaction, sql } from 'kysely';

/** O restaurante da requisição, resolvido pelo domínio (RF-39). */
export interface ContextoDoTenant {
  idTenant: string;
  nome: string;
  dominio: string;
}

const armazenamento = new AsyncLocalStorage<ContextoDoTenant>();

export function executarNoTenant<T>(contexto: ContextoDoTenant, fn: () => T): T {
  return armazenamento.run(contexto, fn);
}

export function tenantAtual(): ContextoDoTenant {
  const contexto = armazenamento.getStore();
  if (!contexto) throw new Error('Nenhum restaurante no contexto desta operação.');
  return contexto;
}

/**
 * Abre uma transação já ligada ao restaurante da requisição: o `set_config` é o que
 * liga o isolamento por linha (RLS) do banco (DF-03 do artefato 19).
 */
export async function emTransacaoDoTenant<Banco, T>(
  db: Kysely<Banco>,
  fn: (trx: Transaction<Banco>) => Promise<T>,
): Promise<T> {
  const { idTenant } = tenantAtual();
  return db.transaction().execute(async (trx) => {
    await sql`select set_config('app.tenant_id', ${idTenant}, true)`.execute(trx);
    return fn(trx);
  });
}
