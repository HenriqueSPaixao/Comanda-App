import type { Kysely, Selectable } from 'kysely';
import type { PapelDeAcesso, Acao } from '../../../comum/dominio/permissoes';
import { emTransacaoDoTenant, tenantAtual } from '../../../comum/infra/contexto-do-tenant';
import type { LinhaDoRegistro } from '../dominio/registro-de-acao';

interface TabelaRegistroDeAcao {
  id: string;
  tenant_id: string;
  em: Date;
  dia: string;
  quem_tipo: 'Pessoa' | 'Tablet';
  quem_id: string;
  quem_nome: string;
  quem_papel: PapelDeAcesso;
  acao: string;
  texto: string;
  alvo_tipo: 'Pedido' | null;
  alvo_id: string | null;
}

export interface BancoDoRegistro {
  'plataforma.registro_de_acao': TabelaRegistroDeAcao;
}

/**
 * RF-74 (01/12/2026): o registro de quem fez o quê. Só acrescenta e lê: o papel do banco não
 * tem UPDATE nem DELETE nesta tabela. Tudo com RLS, no restaurante da requisição.
 */
export class RepositorioDoRegistro {
  constructor(private readonly db: Kysely<BancoDoRegistro>) {}

  async acrescentar(linha: LinhaDoRegistro): Promise<void> {
    const { idTenant } = tenantAtual();
    await emTransacaoDoTenant(this.db, async (trx) => {
      await trx
        .insertInto('plataforma.registro_de_acao')
        .values({
          id: linha.id,
          tenant_id: idTenant,
          em: linha.em,
          dia: linha.dia,
          quem_tipo: linha.quem.tipo,
          quem_id: linha.quem.id,
          quem_nome: linha.quem.nome,
          quem_papel: linha.quem.papel,
          acao: linha.acao,
          texto: linha.texto,
          alvo_tipo: linha.alvo?.tipo ?? null,
          alvo_id: linha.alvo?.id ?? null,
        })
        .execute();
    });
  }

  /** As linhas do dia, da mais nova para a mais antiga. */
  doDia(dia: string, limite: number): Promise<LinhaDoRegistro[]> {
    return emTransacaoDoTenant(this.db, async (trx) =>
      (
        await trx
          .selectFrom('plataforma.registro_de_acao')
          .selectAll()
          .where('dia', '=', dia)
          .orderBy('em', 'desc')
          .orderBy('id', 'desc')
          .limit(limite)
          .execute()
      ).map(linhaDoBanco),
    );
  }

  /** Chamado pelo NestJS ao desligar: fecha as conexões. */
  async onApplicationShutdown(): Promise<void> {
    await this.db.destroy();
  }
}

function linhaDoBanco(r: Selectable<TabelaRegistroDeAcao>): LinhaDoRegistro {
  return {
    id: r.id,
    em: r.em,
    dia: r.dia,
    quem: { tipo: r.quem_tipo, id: r.quem_id, nome: r.quem_nome, papel: r.quem_papel },
    acao: r.acao as Acao,
    texto: r.texto,
    ...(r.alvo_tipo && r.alvo_id ? { alvo: { tipo: r.alvo_tipo, id: r.alvo_id } } : {}),
  };
}
