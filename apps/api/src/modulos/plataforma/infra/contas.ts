import type { Generated, Transaction } from 'kysely';
import type { Papel } from '../dominio/conta-de-acesso';
import type { Tenant } from '../dominio/tenant';

export interface TabelaContaDeAcesso {
  id: string;
  tenant_id: string;
  nome: string;
  email: string;
  papel: Papel;
  hash_senha: string;
  trocar_no_proximo_acesso: boolean;
  ativa: boolean;
  tentativas_erradas: number;
  bloqueada_ate: Date | null;
  criada_em: Generated<Date>;
}

/**
 * Grava as contas do tenant (insere as novas, atualiza as outras). Usada pelo cadastro do
 * restaurante (UC20) e pelo login da equipe (rodada 6). A transação já está no tenant (RLS).
 */
export async function gravarContas(trx: Transaction<{ 'plataforma.conta_acesso': TabelaContaDeAcesso }>, tenant: Tenant): Promise<void> {
  for (const conta of tenant.contasDeAcesso) {
    const e = conta.copiaDoEstado();
    const mutaveis = {
      nome: e.nome,
      hash_senha: e.hashDaSenha,
      trocar_no_proximo_acesso: e.trocarNoProximoAcesso,
      ativa: e.ativa,
      tentativas_erradas: e.tentativasErradas,
      bloqueada_ate: e.bloqueadaAte ?? null,
    };
    await trx
      .insertInto('plataforma.conta_acesso')
      .values({ id: e.id, tenant_id: tenant.id, email: e.email, papel: e.papel, ...mutaveis })
      .onConflict((oc) => oc.column('id').doUpdateSet(mutaveis))
      .execute();
  }
}
