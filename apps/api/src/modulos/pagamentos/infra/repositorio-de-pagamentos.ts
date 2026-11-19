import type { FormaDePagamento, StatusDoPagamento } from '@comanda/contratos';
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
  criado_em: Generated<Date>;
  versao: number;
}

export interface BancoDePagamentos {
  'pagamentos.pagamento': TabelaPagamento;
}

export interface SessaoDePagamentos {
  porPedido(idPedido: string): Promise<Pagamento | undefined>;
  porId(idPagamento: string): Promise<Pagamento>;
  salvar(pagamento: Pagamento): Promise<void>;
}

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
        salvar: (p) => this.salvar(trx, p),
      }),
    );
  }

  private async buscar(
    trx: Transaction<BancoDePagamentos>,
    coluna: 'id' | 'pedido_id',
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
