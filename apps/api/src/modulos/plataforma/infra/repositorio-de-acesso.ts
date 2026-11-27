import type { Kysely, Selectable, Transaction } from 'kysely';
import { emTransacaoDoTenant, tenantAtual } from '../../../comum/infra/contexto-do-tenant';
import { NaoEncontrado } from '../../../comum/infra/erros';
import { CodigoDeConexao } from '../dominio/codigo-de-conexao';
import { ContaDeAcesso } from '../dominio/conta-de-acesso';
import { type QuemEntrou, Sessao } from '../dominio/sessao';
import { TabletDaCozinha } from '../dominio/tablet-da-cozinha';
import { Tenant } from '../dominio/tenant';
import { type TabelaContaDeAcesso, gravarContas } from './contas';

interface TabelaTenant {
  id: string;
  nome: string;
  documento: string;
  dominio: string;
  status: 'Ativo' | 'Suspenso';
  data_cadastro: Date;
}
interface TabelaTablet {
  id: string;
  tenant_id: string;
  nome: string;
  conectado_em: Date;
  desconectado_em: Date | null;
}
interface TabelaCodigo {
  id: string;
  tenant_id: string;
  codigo: string;
  criado_em: Date;
  expira_em: Date;
  tentativas: number;
  usado_em: Date | null;
}
interface TabelaSessao {
  id: string;
  tenant_id: string;
  token_hash: string;
  tipo: 'Pessoa' | 'Tablet';
  conta_id: string | null;
  tablet_id: string | null;
  nome: string;
  papel: 'Gestor' | 'Balcao' | 'Cozinha';
  criada_em: Date;
  renovada_em: Date;
  expira_em: Date;
  encerrada_em: Date | null;
}

export interface BancoDeAcesso {
  'plataforma.tenant': TabelaTenant;
  'plataforma.conta_acesso': TabelaContaDeAcesso;
  'plataforma.tablet': TabelaTablet;
  'plataforma.codigo_tablet': TabelaCodigo;
  'plataforma.sessao': TabelaSessao;
}

export interface SessaoDoAcesso {
  /** O restaurante com a equipe inteira (a equipe de uma loja é pequena). */
  tenant(): Promise<Tenant>;
  salvarEquipe(tenant: Tenant): Promise<void>;
  sessaoPorToken(token: string): Promise<Sessao | undefined>;
  salvarSessao(sessao: Sessao): Promise<void>;
  /** Senha nova, desativar ou trocar a senha: as sessões abertas da pessoa caem. */
  encerrarSessoesDaConta(idConta: string, agora: Date, exceto?: string): Promise<void>;
  encerrarSessoesDoTablet(idTablet: string, agora: Date): Promise<void>;
  codigosValendo(agora: Date): Promise<CodigoDeConexao[]>;
  salvarCodigo(codigo: CodigoDeConexao): Promise<void>;
  tablets(): Promise<TabletDaCozinha[]>;
  tablet(id: string): Promise<TabletDaCozinha>;
  salvarTablet(tablet: TabletDaCozinha): Promise<void>;
}

/** RepositorioDeAcesso: o Database Broker do login (rodada 6). Tudo com RLS, no tenant da requisição. */
export class RepositorioDeAcesso {
  constructor(private readonly db: Kysely<BancoDeAcesso>) {}

  emTransacao<T>(fn: (s: SessaoDoAcesso) => Promise<T>): Promise<T> {
    return emTransacaoDoTenant(this.db, (trx) =>
      fn({
        tenant: () => this.tenant(trx),
        salvarEquipe: (tenant) => gravarContas(trx, tenant),
        sessaoPorToken: async (token) => {
          const l = await trx.selectFrom('plataforma.sessao').selectAll().where('token_hash', '=', Sessao.hashDoToken(token)).executeTakeFirst();
          return l ? this.sessaoDa(l) : undefined;
        },
        salvarSessao: (sessao) => this.salvarSessao(trx, sessao),
        encerrarSessoesDaConta: async (idConta, agora, exceto) => {
          let q = trx.updateTable('plataforma.sessao').set({ encerrada_em: agora }).where('conta_id', '=', idConta).where('encerrada_em', 'is', null);
          if (exceto) q = q.where('id', '!=', exceto);
          await q.execute();
        },
        encerrarSessoesDoTablet: async (idTablet, agora) => {
          await trx.updateTable('plataforma.sessao').set({ encerrada_em: agora }).where('tablet_id', '=', idTablet).where('encerrada_em', 'is', null).execute();
        },
        codigosValendo: async (agora) => {
          const linhas = await trx
            .selectFrom('plataforma.codigo_tablet')
            .selectAll()
            .where('usado_em', 'is', null)
            .where('expira_em', '>', agora)
            .execute();
          return linhas.map((l) =>
            CodigoDeConexao.reconstituir({
              id: l.id,
              codigo: l.codigo,
              criadoEm: l.criado_em,
              expiraEm: l.expira_em,
              tentativas: l.tentativas,
              ...(l.usado_em ? { usadoEm: l.usado_em } : {}),
            }),
          );
        },
        salvarCodigo: async (codigo) => {
          const e = codigo.copiaDoEstado();
          const mutaveis = { tentativas: e.tentativas, usado_em: e.usadoEm ?? null };
          await trx
            .insertInto('plataforma.codigo_tablet')
            .values({ id: e.id, tenant_id: tenantAtual().idTenant, codigo: e.codigo, criado_em: e.criadoEm, expira_em: e.expiraEm, ...mutaveis })
            .onConflict((oc) => oc.column('id').doUpdateSet(mutaveis))
            .execute();
        },
        tablets: async () => {
          const linhas = await trx.selectFrom('plataforma.tablet').selectAll().orderBy('conectado_em', 'desc').execute();
          return linhas.map((l) => this.tabletDa(l));
        },
        tablet: async (id) => {
          const l = await trx.selectFrom('plataforma.tablet').selectAll().where('id', '=', id).executeTakeFirst();
          if (!l) throw new NaoEncontrado('TABLET_NAO_ENCONTRADO', 'Tablet não encontrado.');
          return this.tabletDa(l);
        },
        salvarTablet: async (tablet) => {
          const e = tablet.copiaDoEstado();
          await trx
            .insertInto('plataforma.tablet')
            .values({ id: e.id, tenant_id: tenantAtual().idTenant, nome: e.nome, conectado_em: e.conectadoEm, desconectado_em: e.desconectadoEm ?? null })
            .onConflict((oc) => oc.column('id').doUpdateSet({ nome: e.nome, desconectado_em: e.desconectadoEm ?? null }))
            .execute();
        },
      }),
    );
  }

  private async tenant(trx: Transaction<BancoDeAcesso>): Promise<Tenant> {
    const { idTenant } = tenantAtual();
    const t = await trx.selectFrom('plataforma.tenant').selectAll().where('id', '=', idTenant).executeTakeFirstOrThrow();
    const contas = await trx.selectFrom('plataforma.conta_acesso').selectAll().orderBy('criada_em').execute();
    return Tenant.reconstituir({
      id: t.id,
      nome: t.nome,
      documento: t.documento,
      dominio: t.dominio,
      status: t.status,
      dataCadastro: t.data_cadastro,
      contas: contas.map((c) =>
        ContaDeAcesso.reconstituir({
          id: c.id,
          nome: c.nome,
          email: c.email,
          papel: c.papel,
          hashDaSenha: c.hash_senha,
          trocarNoProximoAcesso: c.trocar_no_proximo_acesso,
          ativa: c.ativa,
          tentativasErradas: c.tentativas_erradas,
          ...(c.bloqueada_ate ? { bloqueadaAte: c.bloqueada_ate } : {}),
        }),
      ),
    });
  }

  private sessaoDa(l: Selectable<TabelaSessao>): Sessao {
    const quem: QuemEntrou =
      l.tipo === 'Tablet'
        ? { tipo: 'Tablet', idTablet: l.tablet_id ?? '', nome: l.nome, papel: 'Cozinha' }
        : { tipo: 'Pessoa', idConta: l.conta_id ?? '', nome: l.nome, papel: l.papel === 'Gestor' ? 'Gestor' : 'Balcao' };
    return Sessao.reconstituir({
      id: l.id,
      idTenant: l.tenant_id,
      tokenHash: l.token_hash,
      quem,
      criadaEm: l.criada_em,
      renovadaEm: l.renovada_em,
      expiraEm: l.expira_em,
      ...(l.encerrada_em ? { encerradaEm: l.encerrada_em } : {}),
    });
  }

  private async salvarSessao(trx: Transaction<BancoDeAcesso>, sessao: Sessao): Promise<void> {
    const e = sessao.copiaDoEstado();
    const mutaveis = { renovada_em: e.renovadaEm, expira_em: e.expiraEm, encerrada_em: e.encerradaEm ?? null, nome: e.quem.nome };
    await trx
      .insertInto('plataforma.sessao')
      .values({
        id: e.id,
        tenant_id: e.idTenant,
        token_hash: e.tokenHash,
        tipo: e.quem.tipo,
        conta_id: e.quem.tipo === 'Pessoa' ? e.quem.idConta : null,
        tablet_id: e.quem.tipo === 'Tablet' ? e.quem.idTablet : null,
        papel: e.quem.papel,
        criada_em: e.criadaEm,
        ...mutaveis,
      })
      .onConflict((oc) => oc.column('id').doUpdateSet(mutaveis))
      .execute();
  }

  private tabletDa(l: Selectable<TabelaTablet>): TabletDaCozinha {
    return TabletDaCozinha.reconstituir({
      id: l.id,
      nome: l.nome,
      conectadoEm: l.conectado_em,
      ...(l.desconectado_em ? { desconectadoEm: l.desconectado_em } : {}),
    });
  }

  /** Chamado pelo NestJS ao desligar: fecha as conexões. */
  async onApplicationShutdown(): Promise<void> {
    await this.db.destroy();
  }
}
