import type { EventoDoComanda, ItemDaComanda, TipoDePedido } from '@comanda/contratos';
import type { ColumnType, Generated, Kysely, Transaction } from 'kysely';
import { emTransacaoDoTenant, tenantAtual } from '../../../comum/infra/contexto-do-tenant';
import { ConflitoDeVersao } from '../../../comum/infra/erros';
import { ComandaDeProducao } from '../dominio/comanda-de-producao';
import { EtapaDeProducao } from '../dominio/etapa-de-producao';
import type { FaseDeProducao } from '../dominio/fase-de-producao';
import { fasesPadrao } from '../dominio/fase-de-producao';
import { FilaDeProducao } from '../dominio/fila-de-producao';

interface TabelaFila {
  id: string;
  tenant_id: string;
  loja_id: string;
  fases: ColumnType<FaseDeProducao[] | null, string | null, string | null>;
  versao: number;
}
interface TabelaComanda {
  id: Generated<string>;
  tenant_id: string;
  fila_id: string;
  pedido_id: string;
  numero: number;
  tipo: TipoDePedido;
  canal: string;
  itens: ColumnType<ItemDaComanda[], string, string>;
  observacao: string | null;
  tempo_estimado_min: number;
  entrou_em: Date;
  posicao: number;
  pronta: boolean;
  pronta_em: Date | null;
  despachada_em: Date | null;
  cancelada_em: Date | null;
  roteiro: ColumnType<FaseDeProducao[], string, string>;
}
interface TabelaEtapa {
  id: Generated<string>;
  tenant_id: string;
  comanda_id: string;
  fase_id: string;
  nome_fase: string;
  iniciada_em: Date;
  concluida_em: Date | null;
  tempo_previsto_min: number;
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

export interface BancoDaCozinha {
  'cozinha.fila_producao': TabelaFila;
  'cozinha.comanda_producao': TabelaComanda;
  'cozinha.etapa_producao': TabelaEtapa;
  'cozinha.outbox': TabelaOutbox;
  'cozinha.inbox': TabelaInbox;
}

export interface SessaoDaCozinha {
  /** A fila da loja; na primeira vez, nasce com as fases padrão (Preparo e Forno). */
  fila(): Promise<FilaDeProducao>;
  salvar(fila: FilaDeProducao): Promise<void>;
  /** Outbox na mesma transação da mudança (artefato 19, DF-08). */
  publicar(evento: EventoDoComanda, idAgregado: string): Promise<void>;
  /** Inbox: devolve falso se o evento já foi processado por este consumidor. */
  registrarNaInbox(idEvento: string, consumidor: string): Promise<boolean>;
}

/**
 * RepositorioDeFilas: o Database Broker da cozinha. Carrega a fila com os pedidos
 * que ainda estão na cozinha (os despachados ficam só no histórico) e grava
 * conferindo a versão: dois tablets tocando ao mesmo tempo não se atropelam.
 * No Ciclo 1 há uma loja por restaurante, então a loja da fila é o próprio restaurante.
 */
export class RepositorioDeFilas {
  private readonly versoes = new WeakMap<FilaDeProducao, number>();

  constructor(private readonly db: Kysely<BancoDaCozinha>) {}

  emTransacao<T>(fn: (sessao: SessaoDaCozinha) => Promise<T>): Promise<T> {
    return emTransacaoDoTenant(this.db, (trx) =>
      fn({
        fila: () => this.obter(trx),
        salvar: (fila) => this.salvar(trx, fila),
        publicar: (evento, idAgregado) => this.publicar(trx, evento, idAgregado),
        registrarNaInbox: async (idEvento, consumidor) => {
          const r = await trx
            .insertInto('cozinha.inbox')
            .values({ evento_id: idEvento, consumidor })
            .onConflict((oc) => oc.doNothing())
            .executeTakeFirst();
          return (r.numInsertedOrUpdatedRows ?? 0n) > 0n;
        },
      }),
    );
  }

  private async obter(trx: Transaction<BancoDaCozinha>): Promise<FilaDeProducao> {
    const f = await trx.selectFrom('cozinha.fila_producao').selectAll().executeTakeFirst();
    if (!f) return FilaDeProducao.criar(tenantAtual().idTenant);

    const [comandas, maior] = await Promise.all([
      trx
        .selectFrom('cozinha.comanda_producao')
        .selectAll()
        .where('fila_id', '=', f.id)
        .where('despachada_em', 'is', null)
        .where('cancelada_em', 'is', null)
        .orderBy('posicao')
        .execute(),
      trx
        .selectFrom('cozinha.comanda_producao')
        .select((eb) => eb.fn.max('posicao').as('posicao'))
        .where('fila_id', '=', f.id)
        .executeTakeFirst(),
    ]);
    const idsDasComandas = comandas.map((c) => c.id);
    const etapas = idsDasComandas.length
      ? await trx.selectFrom('cozinha.etapa_producao').selectAll().where('comanda_id', 'in', idsDasComandas).orderBy('iniciada_em').execute()
      : [];

    const fila = FilaDeProducao.reconstituir({
      id: f.id,
      idLoja: f.loja_id,
      fases: f.fases ?? fasesPadrao(),
      ultimaPosicao: Number(maior?.posicao ?? 0),
      comandas: comandas.map((c) =>
        ComandaDeProducao.reconstituir({
          dados: {
            idPedido: c.pedido_id,
            numero: c.numero,
            tipo: c.tipo,
            canal: c.canal,
            itens: c.itens,
            tempoEstimadoMin: c.tempo_estimado_min,
            ...(c.observacao ? { observacao: c.observacao } : {}),
          },
          posicao: c.posicao,
          entrouEm: c.entrou_em,
          roteiro: c.roteiro,
          etapas: etapas
            .filter((e) => e.comanda_id === c.id)
            .map((e) =>
              EtapaDeProducao.reconstituir({
                idFase: e.fase_id,
                nomeFase: e.nome_fase,
                iniciadaEm: e.iniciada_em,
                tempoPrevistoMin: e.tempo_previsto_min,
                ...(e.concluida_em ? { concluidaEm: e.concluida_em } : {}),
              }),
            ),
          ...(c.pronta_em ? { prontaEm: c.pronta_em } : {}),
          ...(c.despachada_em ? { despachadaEm: c.despachada_em } : {}),
          ...(c.cancelada_em ? { canceladaEm: c.cancelada_em } : {}),
        }),
      ),
    });
    this.versoes.set(fila, f.versao);
    return fila;
  }

  private async salvar(trx: Transaction<BancoDaCozinha>, fila: FilaDeProducao): Promise<void> {
    const { idTenant } = tenantAtual();
    const versao = this.versoes.get(fila);
    const fases = JSON.stringify(fila.fasesDaLoja);
    if (versao === undefined) {
      await trx
        .insertInto('cozinha.fila_producao')
        .values({ id: fila.id, tenant_id: idTenant, loja_id: fila.idLoja, fases, versao: 1 })
        .execute();
      this.versoes.set(fila, 1);
    } else {
      const r = await trx
        .updateTable('cozinha.fila_producao')
        .set({ fases, versao: versao + 1 })
        .where('id', '=', fila.id)
        .where('versao', '=', versao)
        .executeTakeFirst();
      if (r.numUpdatedRows === 0n) throw new ConflitoDeVersao();
      this.versoes.set(fila, versao + 1);
    }

    const comandas = fila.todasAsComandas;
    if (comandas.length === 0) return;
    const gravadas = await trx
      .insertInto('cozinha.comanda_producao')
      .values(
        comandas.map((c) => ({
          tenant_id: idTenant,
          fila_id: fila.id,
          pedido_id: c.idPedido,
          numero: c.dados.numero,
          tipo: c.dados.tipo,
          canal: c.dados.canal,
          itens: JSON.stringify(c.dados.itens),
          observacao: c.dados.observacao ?? null,
          tempo_estimado_min: c.dados.tempoEstimadoMin,
          entrou_em: c.entrouEm,
          posicao: c.posicao,
          pronta: c.pronta,
          pronta_em: c.prontaEm ?? null,
          despachada_em: c.despachadaEm ?? null,
          cancelada_em: c.canceladaEm ?? null,
          roteiro: JSON.stringify(c.roteiro),
        })),
      )
      .onConflict((oc) =>
        oc.column('pedido_id').doUpdateSet((eb) => ({
          posicao: eb.ref('excluded.posicao'),
          pronta: eb.ref('excluded.pronta'),
          pronta_em: eb.ref('excluded.pronta_em'),
          despachada_em: eb.ref('excluded.despachada_em'),
          cancelada_em: eb.ref('excluded.cancelada_em'),
        })),
      )
      .returning(['id', 'pedido_id'])
      .execute();

    // Etapas: regravadas por inteiro (poucas por pedido; só os pedidos ainda na cozinha).
    const idDaComanda = new Map(gravadas.map((g) => [g.pedido_id, g.id]));
    await trx.deleteFrom('cozinha.etapa_producao').where('comanda_id', 'in', [...idDaComanda.values()]).execute();
    const etapas = comandas.flatMap((c) =>
      c.etapas.map((e) => ({
        tenant_id: idTenant,
        comanda_id: idDaComanda.get(c.idPedido) ?? '',
        fase_id: e.idFase,
        nome_fase: e.nomeFase,
        iniciada_em: e.iniciadaEm,
        concluida_em: e.concluidaEm ?? null,
        tempo_previsto_min: e.tempoPrevistoMin,
      })),
    );
    if (etapas.length > 0) await trx.insertInto('cozinha.etapa_producao').values(etapas).execute();
  }

  private async publicar(trx: Transaction<BancoDaCozinha>, evento: EventoDoComanda, idAgregado: string): Promise<void> {
    await trx
      .insertInto('cozinha.outbox')
      .values({
        id: evento.id,
        tenant_id: evento.idTenant,
        tipo: evento.tipo,
        agregado_id: idAgregado,
        payload: JSON.stringify(evento),
        publicado_em: null,
      })
      .execute();
  }

  /** Chamado pelo NestJS ao desligar: fecha as conexões. */
  async onApplicationShutdown(): Promise<void> {
    await this.db.destroy();
  }
}
