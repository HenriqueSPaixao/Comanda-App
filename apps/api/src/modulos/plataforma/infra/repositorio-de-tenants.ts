import { type Kysely, sql } from 'kysely';
import type { BuscaDeTenantPorDominio, TenantResolvido } from '../../../comum/api/resolvedor-de-tenant';
import type { ListaDeLojas } from '../../../comum/fachadas';
import type { Tenant } from '../dominio/tenant';
import { type TabelaContaDeAcesso, gravarContas } from './contas';

interface TabelaTenant {
  id: string;
  nome: string;
  contratante: string;
  documento: string;
  dominio: string;
  status: 'Ativo' | 'Suspenso';
  data_cadastro: Date;
}

export interface BancoDaPlataforma {
  'plataforma.tenant': TabelaTenant;
  'plataforma.conta_acesso': TabelaContaDeAcesso;
}

/** RepositorioDeTenants (CLS-01). A tabela `tenant` não tem RLS: é ela que resolve o domínio. */
export class RepositorioDeTenants implements BuscaDeTenantPorDominio, ListaDeLojas {
  constructor(private readonly db: Kysely<BancoDaPlataforma>) {}

  /**
   * Todas as lojas, inclusive as suspensas: um Pix pago antes da suspensão ainda precisa
   * ser conferido (tarefas periódicas, 26/11/2026).
   */
  async todas(): Promise<{ id: string; nome: string; dominio: string }[]> {
    return this.db.selectFrom('plataforma.tenant').select(['id', 'nome', 'dominio']).orderBy('data_cadastro').execute();
  }

  async porDominio(dominio: string): Promise<TenantResolvido | undefined> {
    return this.db
      .selectFrom('plataforma.tenant')
      .select(['id', 'nome', 'dominio', 'status'])
      .where('dominio', '=', dominio)
      .executeTakeFirst();
  }

  /** Webhook do Pix: o restaurante vem pelo id no caminho da URL. */
  async porId(idTenant: string): Promise<TenantResolvido | undefined> {
    return this.db
      .selectFrom('plataforma.tenant')
      .select(['id', 'nome', 'dominio', 'status'])
      .where('id', '=', idTenant)
      .executeTakeFirst();
  }

  /** DC-01, 1. */
  async dominioLivre(dominio: string): Promise<boolean> {
    return (await this.porDominio(dominio)) === undefined;
  }

  /** DC-01, 3 e DC-02, 3. As contas têm RLS: a transação é aberta já no tenant. */
  async salvar(tenant: Tenant): Promise<void> {
    await this.db.transaction().execute(async (trx) => {
      await sql`select set_config('app.tenant_id', ${tenant.id}, true)`.execute(trx);
      await trx
        .insertInto('plataforma.tenant')
        .values({
          id: tenant.id,
          nome: tenant.nome,
          contratante: tenant.contratante,
          documento: tenant.documento.valor,
          dominio: tenant.dominio,
          status: tenant.status,
          data_cadastro: tenant.dataCadastro,
        })
        .onConflict((oc) =>
          oc.column('id').doUpdateSet((eb) => ({ nome: eb.ref('excluded.nome'), status: eb.ref('excluded.status') })),
        )
        .execute();
      await gravarContas(trx, tenant);
    });
  }

  /** Chamado pelo NestJS ao desligar: fecha as conexões. */
  async onApplicationShutdown(): Promise<void> {
    await this.db.destroy();
  }
}
