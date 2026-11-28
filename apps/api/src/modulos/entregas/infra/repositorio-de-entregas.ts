import type { EventoDoComanda, FormaDePagamento, TipoDeBaixa } from '@comanda/contratos';
import { type Generated, type Kysely, type Selectable, type Transaction, sql } from 'kysely';
import { FUSO_DA_LOJA } from '../../../comum/dominio/data';
import { ErroDeDominio } from '../../../comum/dominio/erro-de-dominio';
import { Quantia } from '../../../comum/dominio/quantia';
import { emTransacaoDoTenant, tenantAtual } from '../../../comum/infra/contexto-do-tenant';
import { ConflitoDeVersao, NaoEncontrado } from '../../../comum/infra/erros';
import { quantiaDoBanco, quantiaParaBanco } from '../../../comum/infra/numeric';
import { BaixaDePagamento } from '../dominio/baixa-de-pagamento';
import { Entrega, type ResultadoDaEntrega } from '../dominio/entrega';
import { Entregador } from '../dominio/entregador';

interface TabelaEntregador {
  id: string;
  tenant_id: string;
  nome: string;
  telefone: string;
  ativo: Generated<boolean>;
  ultimo_envio_em: Date | null;
}
interface TabelaEntrega {
  id: string;
  tenant_id: string;
  pedido_id: string;
  pagamento_id: string;
  entregador_id: string;
  numero_pedido: number;
  cliente_nome: string;
  cliente_telefone: string | null;
  endereco: string;
  itens: string;
  forma_pagamento: FormaDePagamento;
  valor_a_cobrar: string;
  troco_para: string | null;
  cartao: 'Credito' | 'Debito' | null;
  ponto_latitude: string | null;
  ponto_longitude: string | null;
  ponto_precisao_m: number | null;
  token_hash: string;
  link_rota: string | null;
  enviada_em: Date;
  saiu_em: Date | null;
  entregue_em: Date | null;
  resultado: ResultadoDaEntrega | null;
  motivo_insucesso: string | null;
  versao: number;
}
interface TabelaBaixa {
  id: Generated<string>;
  tenant_id: string;
  entrega_id: string;
  pagamento_id: string;
  tipo_baixa: TipoDeBaixa;
  valor_recebido: string;
  troco: string | null;
  data_hora: Date;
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

export interface BancoDeEntregas {
  'entregas.entregador': TabelaEntregador;
  'entregas.entrega': TabelaEntrega;
  'entregas.baixa_pagamento': TabelaBaixa;
  'entregas.outbox': TabelaOutbox;
  'entregas.inbox': TabelaInbox;
}

export interface SessaoDeEntregas {
  /** O link é a credencial: só o hash do token está no banco. */
  entregaPorToken(token: string): Promise<Entrega>;
  /** A entrega ainda aberta do pedido, se houver (uma por vez). */
  entregaAbertaDoPedido(idPedido: string): Promise<Entrega | undefined>;
  /** As abertas e as enviadas desde `desde`, da mais nova para a mais antiga. */
  entregasDesde(desde: Date): Promise<Entrega[]>;
  entregador(id: string): Promise<Entregador>;
  entregadorPorTelefone(digitos: string): Promise<Entregador | undefined>;
  /** Os da lista, do último envio para o mais antigo. */
  entregadores(): Promise<Entregador[]>;
  /** Grava antes das entregas dele (chave estrangeira). `enviouEm` atualiza a ordem dos botões. */
  salvarEntregador(entregador: Entregador, enviouEm?: Date): Promise<void>;
  salvarEntrega(entrega: Entrega): Promise<void>;
  /** Outbox na mesma transação da mudança (artefato 19, DF-08). */
  publicar(evento: EventoDoComanda, idAgregado: string): Promise<void>;
  /** Inbox (27/11/2026, o Entregas passa a assinar PedidoCancelado): falso se o evento já foi processado. */
  registrarNaInbox(idEvento: string, consumidor: string): Promise<boolean>;
  /** Fechamento do dia: as entregas concluídas com sucesso no dia da loja (AAAA-MM-DD). */
  entregasConcluidasNoDia(dia: string): Promise<Entrega[]>;
}

/** Restrição única do banco violada (código do PostgreSQL). */
const violouUnica = (erro: unknown, restricao: string) =>
  typeof erro === 'object' && erro !== null && 'code' in erro && erro.code === '23505' && 'constraint' in erro && erro.constraint === restricao;

/**
 * RepositorioDeEntregas: o Database Broker do módulo Entregas (cap. 38). Grava a Entrega
 * conferindo a versão: o toque repetido do entregador em dois aparelhos não se atropela.
 */
export class RepositorioDeEntregas {
  private readonly versoes = new WeakMap<Entrega, number>();
  private readonly baixasGravadas = new WeakSet<Entrega>();

  constructor(private readonly db: Kysely<BancoDeEntregas>) {}

  emTransacao<T>(fn: (sessao: SessaoDeEntregas) => Promise<T>): Promise<T> {
    return emTransacaoDoTenant(this.db, (trx) =>
      fn({
        entregaPorToken: async (token) => {
          const linha = await trx.selectFrom('entregas.entrega').selectAll().where('token_hash', '=', Entrega.hashDoToken(token)).executeTakeFirst();
          if (!linha) throw new NaoEncontrado('ENTREGA_NAO_ENCONTRADA', 'Entrega não encontrada. Confira o link que chegou no WhatsApp.');
          return (await this.montar(trx, [linha]))[0] as Entrega;
        },
        entregaAbertaDoPedido: async (idPedido) => {
          const linha = await trx
            .selectFrom('entregas.entrega')
            .selectAll()
            .where('pedido_id', '=', idPedido)
            .where('resultado', 'is', null)
            .executeTakeFirst();
          return linha ? (await this.montar(trx, [linha]))[0] : undefined;
        },
        registrarNaInbox: async (idEvento, consumidor) => {
          const r = await trx
            .insertInto('entregas.inbox')
            .values({ evento_id: idEvento, consumidor })
            .onConflict((oc) => oc.doNothing())
            .executeTakeFirst();
          return (r.numInsertedOrUpdatedRows ?? 0n) > 0n;
        },
        entregasConcluidasNoDia: async (dia) => {
          const linhas = await trx
            .selectFrom('entregas.entrega')
            .selectAll()
            .where('resultado', '=', 'Sucesso')
            .where(sql<string>`(entregue_em at time zone ${FUSO_DA_LOJA})::date`, '=', dia)
            .orderBy('entregue_em')
            .execute();
          return this.montar(trx, linhas);
        },
        entregasDesde: async (desde) => {
          const linhas = await trx
            .selectFrom('entregas.entrega')
            .selectAll()
            .where((eb) => eb.or([eb('resultado', 'is', null), eb('enviada_em', '>=', desde)]))
            .orderBy('enviada_em', 'desc')
            .execute();
          return this.montar(trx, linhas);
        },
        entregador: async (id) => {
          const linha = await trx.selectFrom('entregas.entregador').selectAll().where('id', '=', id).executeTakeFirst();
          if (!linha) throw new NaoEncontrado('ENTREGADOR_NAO_ENCONTRADO', 'Entregador não encontrado.');
          return this.entregadorDa(linha);
        },
        entregadorPorTelefone: async (digitos) => {
          const linha = await trx.selectFrom('entregas.entregador').selectAll().where('telefone', '=', digitos).executeTakeFirst();
          return linha ? this.entregadorDa(linha) : undefined;
        },
        entregadores: async () => {
          const linhas = await trx
            .selectFrom('entregas.entregador')
            .selectAll()
            .where('ativo', '=', true)
            .orderBy('ultimo_envio_em', (ob) => ob.desc().nullsLast())
            .orderBy('nome')
            .execute();
          return linhas.map((l) => this.entregadorDa(l));
        },
        salvarEntregador: (entregador, enviouEm) => this.salvarEntregador(trx, entregador, enviouEm),
        salvarEntrega: (entrega) => this.salvarEntrega(trx, entrega),
        publicar: async (evento, idAgregado) => {
          await trx
            .insertInto('entregas.outbox')
            .values({ id: evento.id, tenant_id: evento.idTenant, tipo: evento.tipo, agregado_id: idAgregado, payload: JSON.stringify(evento), publicado_em: null })
            .execute();
        },
      }),
    );
  }

  private entregadorDa(l: Selectable<TabelaEntregador>): Entregador {
    return Entregador.reconstituir({ id: l.id, nome: l.nome, telefone: l.telefone, ativo: l.ativo });
  }

  private async montar(trx: Transaction<BancoDeEntregas>, linhas: Selectable<TabelaEntrega>[]): Promise<Entrega[]> {
    if (linhas.length === 0) return [];
    const idsEntregadores = [...new Set(linhas.map((l) => l.entregador_id))];
    const idsEntregas = linhas.map((l) => l.id);
    const [entregadores, baixas] = await Promise.all([
      trx.selectFrom('entregas.entregador').selectAll().where('id', 'in', idsEntregadores).execute(),
      trx.selectFrom('entregas.baixa_pagamento').selectAll().where('entrega_id', 'in', idsEntregas).execute(),
    ]);
    const porId = new Map(entregadores.map((e) => [e.id, this.entregadorDa(e)]));
    const baixaPorEntrega = new Map(baixas.map((b) => [b.entrega_id, b]));
    return linhas.map((l) => {
      const b = baixaPorEntrega.get(l.id);
      const entrega = Entrega.reconstituir({
        id: l.id,
        resumo: {
          idPedido: l.pedido_id,
          idPagamento: l.pagamento_id,
          numero: l.numero_pedido,
          clienteNome: l.cliente_nome,
          clienteTelefone: l.cliente_telefone ?? '',
          endereco: l.endereco,
          itens: l.itens,
          forma: l.forma_pagamento,
          valorACobrarCentavos: quantiaDoBanco(l.valor_a_cobrar).centavos,
          ...(l.troco_para !== null ? { trocoParaCentavos: quantiaDoBanco(l.troco_para).centavos } : {}),
          ...(l.cartao ? { cartao: l.cartao } : {}),
          ...(l.ponto_latitude !== null && l.ponto_longitude !== null
            ? {
                ponto: {
                  latitude: Number(l.ponto_latitude),
                  longitude: Number(l.ponto_longitude),
                  ...(l.ponto_precisao_m !== null ? { precisaoM: l.ponto_precisao_m } : {}),
                },
              }
            : {}),
        },
        entregador: porId.get(l.entregador_id) as Entregador,
        tokenHash: l.token_hash,
        linkRota: l.link_rota ?? Entrega.montarLinkDeRota(l.endereco),
        enviadaEm: l.enviada_em,
        ...(l.saiu_em ? { saiuEm: l.saiu_em } : {}),
        ...(l.entregue_em ? { entregueEm: l.entregue_em } : {}),
        ...(l.resultado ? { resultado: l.resultado } : {}),
        ...(l.motivo_insucesso ? { motivoInsucesso: l.motivo_insucesso } : {}),
        ...(b
          ? {
              baixa: BaixaDePagamento.reconstituir({
                tipoBaixa: b.tipo_baixa,
                valorRecebido: quantiaDoBanco(b.valor_recebido),
                troco: b.troco !== null ? quantiaDoBanco(b.troco) : Quantia.ZERO,
                dataHora: b.data_hora,
              }),
            }
          : {}),
      });
      this.versoes.set(entrega, l.versao);
      if (b) this.baixasGravadas.add(entrega);
      return entrega;
    });
  }

  private async salvarEntregador(trx: Transaction<BancoDeEntregas>, e: Entregador, enviouEm?: Date): Promise<void> {
    const valores = { nome: e.nome, telefone: e.telefone.digitos, ativo: e.ativo, ...(enviouEm ? { ultimo_envio_em: enviouEm } : {}) };
    try {
      await trx
        .insertInto('entregas.entregador')
        .values({ id: e.id, tenant_id: tenantAtual().idTenant, ultimo_envio_em: null, ...valores })
        .onConflict((oc) => oc.column('id').doUpdateSet(valores))
        .execute();
    } catch (erro) {
      if (violouUnica(erro, 'entregador_tenant_id_telefone_key')) {
        throw new ErroDeDominio('TELEFONE_REPETIDO', 'Outro entregador da lista já usa este WhatsApp.');
      }
      throw erro;
    }
  }

  private async salvarEntrega(trx: Transaction<BancoDeEntregas>, entrega: Entrega): Promise<void> {
    const e = entrega.copiaDoEstado();
    const mutaveis = {
      saiu_em: e.saiuEm ?? null,
      entregue_em: e.entregueEm ?? null,
      resultado: e.resultado ?? null,
      motivo_insucesso: e.motivoInsucesso ?? null,
    };
    const versao = this.versoes.get(entrega);
    if (versao === undefined) {
      const r = e.resumo;
      try {
        await trx
          .insertInto('entregas.entrega')
          .values({
            id: e.id,
            tenant_id: tenantAtual().idTenant,
            pedido_id: r.idPedido,
            pagamento_id: r.idPagamento,
            entregador_id: e.entregador.id,
            numero_pedido: r.numero,
            cliente_nome: r.clienteNome,
            cliente_telefone: r.clienteTelefone || null,
            endereco: r.endereco,
            itens: r.itens.slice(0, 1000),
            forma_pagamento: r.forma,
            valor_a_cobrar: quantiaParaBanco(Quantia.deCentavos(r.valorACobrarCentavos)),
            troco_para: r.trocoParaCentavos !== undefined ? quantiaParaBanco(Quantia.deCentavos(r.trocoParaCentavos)) : null,
            cartao: r.cartao ?? null,
            ponto_latitude: r.ponto ? String(r.ponto.latitude) : null,
            ponto_longitude: r.ponto ? String(r.ponto.longitude) : null,
            ponto_precisao_m: r.ponto?.precisaoM ?? null,
            token_hash: e.tokenHash,
            link_rota: e.linkRota.slice(0, 300),
            enviada_em: e.enviadaEm,
            versao: 1,
            ...mutaveis,
          })
          .execute();
      } catch (erro) {
        // Dois aparelhos enviando o mesmo pedido ao mesmo tempo: o segundo perde.
        if (violouUnica(erro, 'entrega_uma_aberta_por_pedido')) {
          throw new ErroDeDominio('PEDIDO_JA_ENVIADO', `O pedido nº ${r.numero} acabou de ser enviado por outro aparelho.`);
        }
        throw erro;
      }
      this.versoes.set(entrega, 1);
    } else {
      const r = await trx
        .updateTable('entregas.entrega')
        .set({ ...mutaveis, versao: versao + 1 })
        .where('id', '=', e.id)
        .where('versao', '=', versao)
        .executeTakeFirst();
      if (Number(r.numUpdatedRows) === 0) throw new ConflitoDeVersao();
      this.versoes.set(entrega, versao + 1);
    }
    if (e.baixa && !this.baixasGravadas.has(entrega)) {
      await trx
        .insertInto('entregas.baixa_pagamento')
        .values({
          tenant_id: tenantAtual().idTenant,
          entrega_id: e.id,
          pagamento_id: e.resumo.idPagamento,
          tipo_baixa: e.baixa.tipoBaixa,
          valor_recebido: quantiaParaBanco(e.baixa.valorRecebido),
          troco: quantiaParaBanco(e.baixa.troco),
          data_hora: e.baixa.dataHora,
        })
        .execute();
      this.baixasGravadas.add(entrega);
    }
  }

  /** Chamado pelo NestJS ao desligar: fecha as conexões. */
  async onApplicationShutdown(): Promise<void> {
    await this.db.destroy();
  }
}
