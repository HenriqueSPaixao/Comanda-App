import type { TenantProvisionado } from '@comanda/contratos';
import { type Generated, type Kysely, type Selectable, type Transaction, sql } from 'kysely';
import { ErroDeDominio } from '../../../comum/dominio/erro-de-dominio';
import { NaoEncontrado } from '../../../comum/infra/erros';
import { ContaDeAcesso } from '../dominio/conta-de-acesso';
import { ContaDoProvedor } from '../dominio/conta-do-provedor';
import { SessaoDoConsole } from '../dominio/sessao-do-console';
import { type StatusDoTenant, Tenant } from '../dominio/tenant';
import type { Cifra } from './cifra';
import { type TabelaContaDeAcesso, gravarContas } from './contas';

interface TabelaTenant {
  id: string;
  nome: string;
  contratante: string;
  documento: string;
  dominio: string;
  status: StatusDoTenant;
  data_cadastro: Date;
}
interface TabelaProvedor {
  id: string;
  nome: string;
  email: string;
  hash_senha: string;
  segredo_cifrado: string | null;
  segredo_pendente_cifrado: string | null;
  autenticador_ativo: boolean;
  ultimo_passo_usado: number | null;
  tentativas_erradas: number;
  bloqueada_ate: Date | null;
  criada_em: Generated<Date>;
}
interface TabelaSessaoDoProvedor {
  id: string;
  conta_id: string;
  token_hash: string;
  completa: boolean;
  criada_em: Date;
  renovada_em: Date;
  expira_em: Date;
  encerrada_em: Date | null;
}
interface TabelaOutbox {
  id: string;
  tenant_id: string;
  tipo: string;
  agregado_id: string;
  payload: string;
  criado_em: Generated<Date>;
  publicado_em: Date | null;
  tentativas: Generated<number>;
}

export interface BancoDoConsole {
  'plataforma.tenant': TabelaTenant;
  'plataforma.conta_acesso': TabelaContaDeAcesso;
  'plataforma.conta_provedor': TabelaProvedor;
  'plataforma.sessao_provedor': TabelaSessaoDoProvedor;
  'plataforma.outbox': TabelaOutbox;
}

/** A loja na lista do console: dados do cadastro e o tamanho da equipe. */
export interface ResumoDaLoja {
  tenant: Tenant;
  pessoas: number;
  gestoresAtivos: number;
}

const violouUnica = (erro: unknown, restricao: string) =>
  typeof erro === 'object' && erro !== null && 'code' in erro && erro.code === '23505' && 'constraint' in erro && erro.constraint === restricao;

/**
 * RepositorioDoConsole (rodada 6, parte 2): conta e sessão do provedor (fora de qualquer loja)
 * e as lojas da plataforma. A equipe de cada loja tem RLS: cada leitura abre a transação já
 * no tenant da loja. O segredo do app autenticador passa pela Cifra na ida e na volta.
 */
export class RepositorioDoConsole {
  constructor(
    private readonly db: Kysely<BancoDoConsole>,
    private readonly cifra: Cifra,
  ) {}

  async provedorPorEmail(email: string): Promise<ContaDoProvedor | undefined> {
    const l = await this.db.selectFrom('plataforma.conta_provedor').selectAll().where('email', '=', email.trim().toLowerCase()).executeTakeFirst();
    return l ? this.provedorDa(l) : undefined;
  }

  async provedor(id: string): Promise<ContaDoProvedor> {
    const l = await this.db.selectFrom('plataforma.conta_provedor').selectAll().where('id', '=', id).executeTakeFirst();
    if (!l) throw new NaoEncontrado('PROVEDOR_NAO_ENCONTRADO', 'Conta do console não encontrada.');
    return this.provedorDa(l);
  }

  async salvarProvedor(conta: ContaDoProvedor): Promise<void> {
    const e = conta.copiaDoEstado();
    const mutaveis = {
      nome: e.nome,
      hash_senha: e.hashDaSenha,
      segredo_cifrado: e.segredo ? this.cifra.cifrar(e.segredo) : null,
      segredo_pendente_cifrado: e.segredoPendente ? this.cifra.cifrar(e.segredoPendente) : null,
      autenticador_ativo: e.autenticadorAtivo,
      ultimo_passo_usado: e.ultimoPassoUsado ?? null,
      tentativas_erradas: e.tentativasErradas,
      bloqueada_ate: e.bloqueadaAte ?? null,
    };
    try {
      await this.db
        .insertInto('plataforma.conta_provedor')
        .values({ id: e.id, email: e.email, ...mutaveis })
        .onConflict((oc) => oc.column('id').doUpdateSet(mutaveis))
        .execute();
    } catch (erro) {
      if (violouUnica(erro, 'conta_provedor_email_key')) throw new ErroDeDominio('EMAIL_EM_USO', 'Já existe uma conta do console com este e-mail.');
      throw erro;
    }
  }

  async sessaoPorToken(token: string): Promise<SessaoDoConsole | undefined> {
    const l = await this.db.selectFrom('plataforma.sessao_provedor').selectAll().where('token_hash', '=', SessaoDoConsole.hashDoToken(token)).executeTakeFirst();
    if (!l) return undefined;
    return SessaoDoConsole.reconstituir({
      id: l.id,
      idConta: l.conta_id,
      tokenHash: l.token_hash,
      completa: l.completa,
      criadaEm: l.criada_em,
      renovadaEm: l.renovada_em,
      expiraEm: l.expira_em,
      ...(l.encerrada_em ? { encerradaEm: l.encerrada_em } : {}),
    });
  }

  async salvarSessao(sessao: SessaoDoConsole): Promise<void> {
    const e = sessao.copiaDoEstado();
    const mutaveis = { completa: e.completa, criada_em: e.criadaEm, renovada_em: e.renovadaEm, expira_em: e.expiraEm, encerrada_em: e.encerradaEm ?? null };
    await this.db
      .insertInto('plataforma.sessao_provedor')
      .values({ id: e.id, conta_id: e.idConta, token_hash: e.tokenHash, ...mutaveis })
      .onConflict((oc) => oc.column('id').doUpdateSet(mutaveis))
      .execute();
  }

  async encerrarSessoesDoProvedor(idConta: string, agora: Date): Promise<void> {
    await this.db.updateTable('plataforma.sessao_provedor').set({ encerrada_em: agora }).where('conta_id', '=', idConta).where('encerrada_em', 'is', null).execute();
  }

  async dominioEmUso(dominio: string): Promise<boolean> {
    return (await this.db.selectFrom('plataforma.tenant').select('id').where('dominio', '=', dominio).executeTakeFirst()) !== undefined;
  }

  async documentoEmUso(documento: string): Promise<boolean> {
    return (await this.db.selectFrom('plataforma.tenant').select('id').where('documento', '=', documento).executeTakeFirst()) !== undefined;
  }

  /** Todas as lojas, da mais nova para a mais antiga, com o tamanho da equipe de cada uma. */
  async lojas(): Promise<ResumoDaLoja[]> {
    const linhas = await this.db.selectFrom('plataforma.tenant').selectAll().orderBy('data_cadastro', 'desc').execute();
    const resumos: ResumoDaLoja[] = [];
    for (const l of linhas) {
      const tenant = await this.noTenant(l.id, (trx) => this.tenantDa(trx, l));
      const ativas = tenant.contasDeAcesso.filter((c) => c.ativa);
      resumos.push({ tenant, pessoas: ativas.length, gestoresAtivos: ativas.filter((c) => c.papel === 'Gestor').length });
    }
    return resumos;
  }

  async tenant(id: string): Promise<Tenant> {
    const l = await this.db.selectFrom('plataforma.tenant').selectAll().where('id', '=', id).executeTakeFirst();
    if (!l) throw new NaoEncontrado('LOJA_NAO_ENCONTRADA', 'Loja não encontrada.');
    return this.noTenant(id, (trx) => this.tenantDa(trx, l));
  }

  /** Grava a loja, a equipe e, no cadastro, o evento TenantProvisionado (outbox na mesma transação). */
  async salvarTenant(tenant: Tenant, evento?: TenantProvisionado): Promise<void> {
    await this.noTenant(tenant.id, async (trx) => {
      const mutaveis = { nome: tenant.nome, contratante: tenant.contratante, status: tenant.status };
      await trx
        .insertInto('plataforma.tenant')
        .values({ id: tenant.id, documento: tenant.documento.valor, dominio: tenant.dominio, data_cadastro: tenant.dataCadastro, ...mutaveis })
        .onConflict((oc) => oc.column('id').doUpdateSet(mutaveis))
        .execute();
      await gravarContas(trx, tenant);
      if (evento) {
        await trx
          .insertInto('plataforma.outbox')
          .values({ id: evento.id, tenant_id: evento.idTenant, tipo: evento.tipo, agregado_id: tenant.id, payload: JSON.stringify(evento), publicado_em: null })
          .execute();
      }
    });
  }

  private noTenant<T>(idTenant: string, fn: (trx: Transaction<BancoDoConsole>) => Promise<T>): Promise<T> {
    return this.db.transaction().execute(async (trx) => {
      await sql`select set_config('app.tenant_id', ${idTenant}, true)`.execute(trx);
      return fn(trx);
    });
  }

  private async tenantDa(trx: Transaction<BancoDoConsole>, l: Selectable<TabelaTenant>): Promise<Tenant> {
    const contas = await trx.selectFrom('plataforma.conta_acesso').selectAll().where('tenant_id', '=', l.id).orderBy('criada_em').execute();
    return Tenant.reconstituir({
      id: l.id,
      nome: l.nome,
      contratante: l.contratante,
      documento: l.documento,
      dominio: l.dominio,
      status: l.status,
      dataCadastro: l.data_cadastro,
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

  private provedorDa(l: Selectable<TabelaProvedor>): ContaDoProvedor {
    return ContaDoProvedor.reconstituir({
      id: l.id,
      nome: l.nome,
      email: l.email,
      hashDaSenha: l.hash_senha,
      ...(l.segredo_cifrado ? { segredo: this.cifra.decifrar(l.segredo_cifrado) } : {}),
      ...(l.segredo_pendente_cifrado ? { segredoPendente: this.cifra.decifrar(l.segredo_pendente_cifrado) } : {}),
      autenticadorAtivo: l.autenticador_ativo,
      ...(l.ultimo_passo_usado !== null ? { ultimoPassoUsado: l.ultimo_passo_usado } : {}),
      tentativasErradas: l.tentativas_erradas,
      ...(l.bloqueada_ate ? { bloqueadaAte: l.bloqueada_ate } : {}),
    });
  }

  async onApplicationShutdown(): Promise<void> {
    await this.db.destroy();
  }
}
