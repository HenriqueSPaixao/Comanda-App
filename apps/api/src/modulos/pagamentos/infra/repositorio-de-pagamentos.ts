import type { EventoDoComanda, FormaDePagamento, StatusDoPagamento } from '@comanda/contratos';
import type { Generated, Kysely, Transaction } from 'kysely';
import { emTransacaoDoTenant, tenantAtual } from '../../../comum/infra/contexto-do-tenant';
import { ConflitoDeVersao, NaoEncontrado } from '../../../comum/infra/erros';
import { quantiaDoBanco, quantiaParaBanco } from '../../../comum/infra/numeric';
import { Pagamento } from '../dominio/pagamento';

interface TabelaPagamento {
  id: string;
  tenant_id: string;
  pedido_id: string;
  forma: FormaDePagamento;
  valor: string;
  status: StatusDoPagamento;
  troco_para: string | null;
  gateway: string | null;
  id_transacao_externa: string | null;
  aprovado_em: Date | null;
  valor_recebido: string | null;
  troco: string | null;
  recebido_em: Date | null;
  liberado_por_conta: string | null;
  liberado_por_nome: string | null;
  estornado_em: Date | null;
  motivo_devolucao: string | null;
  criado_em: Generated<Date>;
  versao: number;
}

interface TabelaWebhookRecebido {
  id: Generated<string>;
  tenant_id: string;
  gateway: string;
  id_transacao: string | null;
  assinatura_valida: boolean;
  processado: Generated<boolean>;
  pagamento_id: string | null;
  payload: string;
  recebido_em: Generated<Date>;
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

interface TabelaInbox {
  evento_id: string;
  consumidor: string;
  processado_em: Generated<Date>;
}

export interface BancoDePagamentos {
  'pagamentos.pagamento': TabelaPagamento;
  'pagamentos.webhook_recebido': TabelaWebhookRecebido;
  'pagamentos.outbox': TabelaOutbox;
  'pagamentos.inbox': TabelaInbox;
}

export interface WebhookParaRegistrar {
  gateway: string;
  idTransacao?: string;
  assinaturaValida: boolean;
  /** Parâmetros da URL e corpo; os cabeçalhos ficam de fora. */
  payload: unknown;
}

export interface SessaoDePagamentos {
  porPedido(idPedido: string): Promise<Pagamento | undefined>;
  porId(idPagamento: string): Promise<Pagamento>;
  /** DC-17: o pagamento ligado à transação do gateway (`id_transacao_externa` é único). */
  porTransacao(idTransacao: string): Promise<Pagamento | undefined>;
  /** Conferência periódica: as transações dos Pix ainda pendentes criados antes do instante. */
  pixPendentes(criadosAntesDe: Date): Promise<string[]>;
  /** Estornos pedidos que ainda não tiveram resposta do gateway (UC08): a conferência refaz. */
  estornosPendentes(): Promise<string[]>;
  /** Fila e fechamento do dia: a situação de vários pagamentos de uma vez. */
  porIds(ids: readonly string[]): Promise<Pagamento[]>;
  salvar(pagamento: Pagamento): Promise<void>;
  /** Todo webhook fica registrado, válido ou não (exceção do CO-03). Devolve o id do registro. */
  registrarWebhook(webhook: WebhookParaRegistrar): Promise<string>;
  marcarWebhookProcessado(idWebhook: string, idPagamento: string): Promise<void>;
  /** Outbox na mesma transação da mudança (artefato 19, DF-08). */
  publicar(evento: EventoDoComanda, idAgregado: string): Promise<void>;
  /** Inbox: devolve falso se o evento já foi processado por este consumidor. */
  registrarNaInbox(idEvento: string, consumidor: string): Promise<boolean>;
}

/** Pix pendentes conferidos por loja a cada rodada (o resto fica para a rodada seguinte). */
const LOTE_DA_CONFERENCIA = 50;

/** RepositorioDePagamentos (CLS-04): um pagamento por pedido no Ciclo 1, com bloqueio otimista. */
export class RepositorioDePagamentos {
  private readonly versoes = new WeakMap<Pagamento, number>();

  constructor(private readonly db: Kysely<BancoDePagamentos>) {}

  emTransacao<T>(fn: (sessao: SessaoDePagamentos) => Promise<T>): Promise<T> {
    return emTransacaoDoTenant(this.db, (trx) =>
      fn({
        porPedido: (id) => this.buscar(trx, 'pedido_id', id),
        porId: async (id) => {
          const pagamento = await this.buscar(trx, 'id', id);
          if (!pagamento) throw new NaoEncontrado('PAGAMENTO_INEXISTENTE', 'Pagamento não encontrado.');
          return pagamento;
        },
        porTransacao: (id) => this.buscar(trx, 'id_transacao_externa', id),
        estornosPendentes: async () => {
          const linhas = await trx.selectFrom('pagamentos.pagamento').select('id').where('status', '=', 'EstornoPedido').limit(LOTE_DA_CONFERENCIA).execute();
          return linhas.map((l) => l.id);
        },
        porIds: async (ids) => {
          if (ids.length === 0) return [];
          const linhas = await trx.selectFrom('pagamentos.pagamento').select('id').where('id', 'in', [...ids]).execute();
          const todos: Pagamento[] = [];
          for (const l of linhas) {
            const p = await this.buscar(trx, 'id', l.id);
            if (p) todos.push(p);
          }
          return todos;
        },
        pixPendentes: async (antes) => {
          const linhas = await trx
            .selectFrom('pagamentos.pagamento')
            .select('id_transacao_externa')
            .where('forma', '=', 'Pix')
            .where('status', '=', 'Pendente')
            .where('id_transacao_externa', 'is not', null)
            .where('criado_em', '<', antes)
            .orderBy('criado_em')
            .limit(LOTE_DA_CONFERENCIA)
            .execute();
          return linhas.flatMap((l) => (l.id_transacao_externa ? [l.id_transacao_externa] : []));
        },
        registrarNaInbox: async (idEvento, consumidor) => {
          const r = await trx
            .insertInto('pagamentos.inbox')
            .values({ evento_id: idEvento, consumidor })
            .onConflict((oc) => oc.doNothing())
            .executeTakeFirst();
          return (r.numInsertedOrUpdatedRows ?? 0n) > 0n;
        },
        salvar: (p) => this.salvar(trx, p),
        registrarWebhook: async (w) => {
          const { id } = await trx
            .insertInto('pagamentos.webhook_recebido')
            .values({
              tenant_id: tenantAtual().idTenant,
              gateway: w.gateway,
              id_transacao: w.idTransacao?.slice(0, 80) ?? null,
              assinatura_valida: w.assinaturaValida,
              pagamento_id: null,
              payload: JSON.stringify(w.payload ?? null),
            })
            .returning('id')
            .executeTakeFirstOrThrow();
          return id;
        },
        marcarWebhookProcessado: async (idWebhook, idPagamento) => {
          await trx
            .updateTable('pagamentos.webhook_recebido')
            .set({ processado: true, pagamento_id: idPagamento })
            .where('id', '=', idWebhook)
            .execute();
        },
        publicar: async (evento, idAgregado) => {
          await trx
            .insertInto('pagamentos.outbox')
            .values({
              id: evento.id,
              tenant_id: evento.idTenant,
              tipo: evento.tipo,
              agregado_id: idAgregado,
              payload: JSON.stringify(evento),
              publicado_em: null,
            })
            .execute();
        },
      }),
    );
  }

  private async buscar(
    trx: Transaction<BancoDePagamentos>,
    coluna: 'id' | 'pedido_id' | 'id_transacao_externa',
    valor: string,
  ): Promise<Pagamento | undefined> {
    const l = await trx.selectFrom('pagamentos.pagamento').selectAll().where(coluna, '=', valor).executeTakeFirst();
    if (!l) return undefined;
    const pagamento = Pagamento.reconstituir({
      id: l.id,
      idPedido: l.pedido_id,
      forma: l.forma,
      valor: quantiaDoBanco(l.valor),
      status: l.status,
      ...(l.troco_para ? { trocoPara: quantiaDoBanco(l.troco_para) } : {}),
      ...(l.gateway ? { gateway: l.gateway } : {}),
      ...(l.id_transacao_externa ? { idTransacaoExterna: l.id_transacao_externa } : {}),
      ...(l.aprovado_em ? { aprovadoEm: l.aprovado_em } : {}),
      ...(l.valor_recebido ? { valorRecebido: quantiaDoBanco(l.valor_recebido) } : {}),
      ...(l.troco ? { troco: quantiaDoBanco(l.troco) } : {}),
      ...(l.recebido_em ? { recebidoEm: l.recebido_em } : {}),
      ...(l.liberado_por_conta && l.liberado_por_nome ? { liberadoPor: { id: l.liberado_por_conta, nome: l.liberado_por_nome } } : {}),
      ...(l.estornado_em ? { estornadoEm: l.estornado_em } : {}),
      ...(l.motivo_devolucao ? { motivoDevolucao: l.motivo_devolucao } : {}),
    });
    this.versoes.set(pagamento, l.versao);
    return pagamento;
  }

  private async salvar(trx: Transaction<BancoDePagamentos>, pagamento: Pagamento): Promise<void> {
    const e = pagamento.copiaDoEstado();
    const colunas = {
      forma: e.forma,
      valor: quantiaParaBanco(e.valor),
      status: e.status,
      troco_para: e.trocoPara ? quantiaParaBanco(e.trocoPara) : null,
      gateway: e.gateway ?? null,
      id_transacao_externa: e.idTransacaoExterna ?? null,
      aprovado_em: e.aprovadoEm ?? null,
      valor_recebido: e.valorRecebido ? quantiaParaBanco(e.valorRecebido) : null,
      troco: e.troco ? quantiaParaBanco(e.troco) : null,
      recebido_em: e.recebidoEm ?? null,
      liberado_por_conta: e.liberadoPor?.id ?? null,
      liberado_por_nome: e.liberadoPor?.nome ?? null,
      estornado_em: e.estornadoEm ?? null,
      motivo_devolucao: e.motivoDevolucao ?? null,
    };
    const versao = this.versoes.get(pagamento);
    if (versao === undefined) {
      await trx
        .insertInto('pagamentos.pagamento')
        .values({ id: e.id, tenant_id: tenantAtual().idTenant, pedido_id: e.idPedido, versao: 1, ...colunas })
        .execute();
      this.versoes.set(pagamento, 1);
      return;
    }
    const r = await trx
      .updateTable('pagamentos.pagamento')
      .set({ ...colunas, versao: versao + 1 })
      .where('id', '=', e.id)
      .where('versao', '=', versao)
      .executeTakeFirst();
    if (r.numUpdatedRows === 0n) throw new ConflitoDeVersao();
    this.versoes.set(pagamento, versao + 1);
  }

  async onApplicationShutdown(): Promise<void> {
    await this.db.destroy();
  }
}
