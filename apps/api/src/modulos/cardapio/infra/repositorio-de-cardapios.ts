import type { ColumnType, Kysely, Transaction } from 'kysely';
import { emTransacaoDoTenant, tenantAtual } from '../../../comum/infra/contexto-do-tenant';
import { ConflitoDeVersao, NaoEncontrado } from '../../../comum/infra/erros';
import { quantiaDoBanco, quantiaParaBanco } from '../../../comum/infra/numeric';
import { Cardapio, type RegraMeioAMeio } from '../dominio/cardapio';
import { CategoriaDeCardapio } from '../dominio/categoria-de-cardapio';
import { Combo, type GrupoDoCombo } from '../dominio/combo';
import { Etiqueta } from '../dominio/etiqueta';
import { ItemDeCardapio } from '../dominio/item-de-cardapio';
import { OpcaoDeCustomizacao, type TipoDeOpcao } from '../dominio/opcao-de-customizacao';
import { type FormaDoDesconto, Promocao, type TipoDePromocao, type Vigencia } from '../dominio/promocao';

interface TabelaCardapio {
  id: string;
  tenant_id: string;
  regra_meio_a_meio: RegraMeioAMeio;
  versao: number;
}
interface TabelaCategoria {
  id: string;
  tenant_id: string;
  cardapio_id: string;
  nome: string;
  ordem_exibicao: number;
  tirada_em: Date | null;
}
interface TabelaItem {
  id: string;
  tenant_id: string;
  categoria_id: string;
  nome: string;
  descricao: string | null;
  preco: string;
  foto_url: string | null;
  disponivel: boolean;
  admite_meio_a_meio: boolean;
  tirado_em: Date | null;
}
interface TabelaOpcao {
  id: string;
  tenant_id: string;
  cardapio_id: string;
  nome: string;
  tipo: TipoDeOpcao;
  preco_adicional: string;
  faixa: string | null;
}
interface TabelaItemOpcao {
  item_id: string;
  opcao_id: string;
  tenant_id: string;
}
interface TabelaEtiqueta {
  id: string;
  tenant_id: string;
  cardapio_id: string;
  nome: string;
}
interface TabelaItemEtiqueta {
  item_id: string;
  etiqueta_id: string;
  tenant_id: string;
}
interface TabelaCombo {
  id: string;
  tenant_id: string;
  cardapio_id: string;
  nome: string;
  descricao: string | null;
  foto_url: string | null;
  preco: string;
  grupos: ColumnType<GrupoDoCombo[], string, string>;
  vigencia: ColumnType<Vigencia, string, string>;
  ativo: boolean;
}
interface TabelaPromocao {
  id: string;
  tenant_id: string;
  cardapio_id: string;
  nome: string;
  tipo: TipoDePromocao;
  forma: FormaDoDesconto | null;
  valor: number | null;
  a_partir_de_centavos: number | null;
  tamanho: string | null;
  alvo: ColumnType<{ idsCategorias: string[]; idsItens: string[]; idsCombos?: string[] }, string, string>;
  vigencia: ColumnType<Vigencia, string, string>;
  acumula: boolean;
  ativa: boolean;
}

export interface BancoDoCardapio {
  'cardapio.cardapio': TabelaCardapio;
  'cardapio.categoria': TabelaCategoria;
  'cardapio.item_cardapio': TabelaItem;
  'cardapio.opcao_customizacao': TabelaOpcao;
  'cardapio.item_opcao': TabelaItemOpcao;
  'cardapio.etiqueta': TabelaEtiqueta;
  'cardapio.item_etiqueta': TabelaItemEtiqueta;
  'cardapio.promocao': TabelaPromocao;
  'cardapio.combo': TabelaCombo;
  'cardapio.inbox': { evento_id: string; consumidor: string };
}

/** Operações do repositório dentro de uma transação já ligada ao restaurante. */
export interface SessaoDoCardapio {
  existe(): Promise<boolean>;
  /** Inbox (artefato 19, regra 5): falso se o evento já foi processado por este consumidor. */
  registrarNaInbox(idEvento: string, consumidor: string): Promise<boolean>;
  obter(): Promise<Cardapio>;
  salvar(cardapio: Cardapio): Promise<void>;
}

/**
 * RepositorioDeCardapios (CLS-02): o Database Broker do cap. 38. Materializa o
 * agregado inteiro (cardápio, categorias, itens e catálogo de opções) e grava
 * conferindo a versão (bloqueio otimista, DF-07).
 */
export class RepositorioDeCardapios {
  /** Versão lida de cada cardápio materializado; ausente = cardápio novo. */
  private readonly versoes = new WeakMap<Cardapio, number>();

  constructor(private readonly db: Kysely<BancoDoCardapio>) {}

  emTransacao<T>(fn: (sessao: SessaoDoCardapio) => Promise<T>): Promise<T> {
    return emTransacaoDoTenant(this.db, (trx) =>
      fn({
        existe: () => this.existe(trx),
        registrarNaInbox: async (idEvento, consumidor) => {
          const r = await trx.insertInto('cardapio.inbox').values({ evento_id: idEvento, consumidor }).onConflict((oc) => oc.doNothing()).executeTakeFirst();
          return (r.numInsertedOrUpdatedRows ?? 0n) > 0n;
        },
        obter: () => this.obter(trx),
        salvar: (c) => this.salvar(trx, c),
      }),
    );
  }

  private async existe(trx: Transaction<BancoDoCardapio>): Promise<boolean> {
    const linha = await trx.selectFrom('cardapio.cardapio').select('id').executeTakeFirst();
    return linha !== undefined;
  }

  private async obter(trx: Transaction<BancoDoCardapio>): Promise<Cardapio> {
    const c = await trx.selectFrom('cardapio.cardapio').selectAll().executeTakeFirst();
    if (!c) throw new NaoEncontrado('CARDAPIO_INEXISTENTE', 'Esta loja ainda não tem cardápio.');

    const [categorias, itens, opcoes, admissoes, etiquetas, marcas, promocoes, combos] = await Promise.all([
      trx.selectFrom('cardapio.categoria').selectAll().where('cardapio_id', '=', c.id).execute(),
      trx
        .selectFrom('cardapio.item_cardapio as i')
        .innerJoin('cardapio.categoria as cat', 'cat.id', 'i.categoria_id')
        .selectAll('i')
        .where('cat.cardapio_id', '=', c.id)
        .orderBy('i.id')
        .execute(),
      trx.selectFrom('cardapio.opcao_customizacao').selectAll().where('cardapio_id', '=', c.id).orderBy('id').execute(),
      trx.selectFrom('cardapio.item_opcao').selectAll().execute(),
      trx.selectFrom('cardapio.etiqueta').selectAll().where('cardapio_id', '=', c.id).orderBy('id').execute(),
      trx.selectFrom('cardapio.item_etiqueta').selectAll().orderBy('etiqueta_id').execute(),
      trx.selectFrom('cardapio.promocao').selectAll().where('cardapio_id', '=', c.id).orderBy('id').execute(),
      trx.selectFrom('cardapio.combo').selectAll().where('cardapio_id', '=', c.id).orderBy('id').execute(),
    ]);
    const etiquetasDoItem = new Map<string, string[]>();
    for (const m of marcas) etiquetasDoItem.set(m.item_id, [...(etiquetasDoItem.get(m.item_id) ?? []), m.etiqueta_id]);

    const opcoesPorId = new Map(
      opcoes.map((o) => [
        o.id,
        OpcaoDeCustomizacao.reconstituir({
          id: o.id,
          nome: o.nome,
          tipo: o.tipo,
          precoAdicional: quantiaDoBanco(o.preco_adicional),
          ...(o.faixa ? { faixa: o.faixa } : {}),
        }),
      ]),
    );
    const opcoesDoItem = new Map<string, OpcaoDeCustomizacao[]>();
    for (const a of admissoes) {
      const opcao = opcoesPorId.get(a.opcao_id);
      if (opcao) opcoesDoItem.set(a.item_id, [...(opcoesDoItem.get(a.item_id) ?? []), opcao]);
    }

    const cardapio = Cardapio.reconstituir({
      id: c.id,
      idTenant: c.tenant_id,
      regraMeioAMeio: c.regra_meio_a_meio,
      opcoes: [...opcoesPorId.values()],
      etiquetas: etiquetas.map((e) => Etiqueta.reconstituir(e.id, e.nome)),
      combos: combos.map((k) =>
        Combo.reconstituir(k.id, {
          nome: k.nome,
          precoCentavos: quantiaDoBanco(k.preco).centavos,
          grupos: k.grupos,
          vigencia: k.vigencia,
          ativo: k.ativo,
          ...(k.descricao ? { descricao: k.descricao } : {}),
          ...(k.foto_url ? { foto: k.foto_url } : {}),
        }),
      ),
      promocoes: promocoes.map((p) =>
        Promocao.reconstituir(p.id, {
          nome: p.nome,
          tipo: p.tipo,
          idsCategorias: p.alvo.idsCategorias,
          idsItens: p.alvo.idsItens,
          idsCombos: p.alvo.idsCombos ?? [],
          vigencia: p.vigencia,
          acumula: p.acumula,
          ativa: p.ativa,
          ...(p.forma ? { forma: p.forma } : {}),
          ...(p.valor !== null ? { valor: p.valor } : {}),
          ...(p.a_partir_de_centavos !== null ? { aPartirDeCentavos: p.a_partir_de_centavos } : {}),
          ...(p.tamanho ? { tamanho: p.tamanho } : {}),
        }),
      ),
      categorias: categorias.map((cat) =>
        CategoriaDeCardapio.reconstituir({
          id: cat.id,
          nome: cat.nome,
          ordemExibicao: cat.ordem_exibicao,
          ...(cat.tirada_em ? { tiradaEm: cat.tirada_em } : {}),
          itens: itens
            .filter((i) => i.categoria_id === cat.id)
            .map((i) =>
              ItemDeCardapio.reconstituir({
                id: i.id,
                nome: i.nome,
                preco: quantiaDoBanco(i.preco),
                disponivel: i.disponivel,
                admiteMeioAMeio: i.admite_meio_a_meio,
                opcoesAdmitidas: opcoesDoItem.get(i.id) ?? [],
                etiquetas: etiquetasDoItem.get(i.id) ?? [],
                ...(i.descricao ? { descricao: i.descricao } : {}),
                ...(i.foto_url ? { foto: i.foto_url } : {}),
                ...(i.tirado_em ? { tiradoEm: i.tirado_em } : {}),
              }),
            ),
        }),
      ),
    });
    this.versoes.set(cardapio, c.versao);
    return cardapio;
  }

  private async salvar(trx: Transaction<BancoDoCardapio>, cardapio: Cardapio): Promise<void> {
    const { idTenant } = tenantAtual();
    const versao = this.versoes.get(cardapio);

    if (versao === undefined) {
      await trx
        .insertInto('cardapio.cardapio')
        .values({ id: cardapio.id, tenant_id: idTenant, regra_meio_a_meio: cardapio.regraMeioAMeio, versao: 1 })
        .execute();
      this.versoes.set(cardapio, 1);
    } else {
      const resultado = await trx
        .updateTable('cardapio.cardapio')
        .set({ regra_meio_a_meio: cardapio.regraMeioAMeio, versao: versao + 1 })
        .where('id', '=', cardapio.id)
        .where('versao', '=', versao)
        .executeTakeFirst();
      if (resultado.numUpdatedRows === 0n) throw new ConflitoDeVersao();
      this.versoes.set(cardapio, versao + 1);
    }

    const opcoes = cardapio.catalogoDeOpcoes;
    if (opcoes.length > 0) {
      await trx
        .insertInto('cardapio.opcao_customizacao')
        .values(
          opcoes.map((o) => ({
            id: o.id,
            tenant_id: idTenant,
            cardapio_id: cardapio.id,
            nome: o.nome,
            tipo: o.tipo,
            preco_adicional: quantiaParaBanco(o.precoAdicional),
            faixa: o.faixa ?? null,
          })),
        )
        .onConflict((oc) =>
          oc.column('id').doUpdateSet((eb) => ({
            nome: eb.ref('excluded.nome'),
            preco_adicional: eb.ref('excluded.preco_adicional'),
            faixa: eb.ref('excluded.faixa'),
          })),
        )
        .execute();
    }

    // Etiquetas: as removidas do agregado saem do banco (e dos itens, pela cascata).
    const etiquetas = cardapio.todasAsEtiquetas;
    const remocao = trx.deleteFrom('cardapio.etiqueta').where('cardapio_id', '=', cardapio.id);
    await (etiquetas.length > 0 ? remocao.where('id', 'not in', etiquetas.map((e) => e.id)) : remocao).execute();
    if (etiquetas.length > 0) {
      await trx
        .insertInto('cardapio.etiqueta')
        .values(etiquetas.map((e) => ({ id: e.id, tenant_id: idTenant, cardapio_id: cardapio.id, nome: e.nome })))
        .onConflict((oc) => oc.column('id').doUpdateSet((eb) => ({ nome: eb.ref('excluded.nome') })))
        .execute();
    }

    // Promoções: as apagadas saem do banco; as outras entram ou são atualizadas.
    const promocoes = cardapio.todasAsPromocoes;
    const apagadas = trx.deleteFrom('cardapio.promocao').where('cardapio_id', '=', cardapio.id);
    await (promocoes.length > 0 ? apagadas.where('id', 'not in', promocoes.map((p) => p.id)) : apagadas).execute();
    if (promocoes.length > 0) {
      await trx
        .insertInto('cardapio.promocao')
        .values(
          promocoes.map((p) => {
            const e = p.estado();
            return {
              id: p.id,
              tenant_id: idTenant,
              cardapio_id: cardapio.id,
              nome: e.nome,
              tipo: e.tipo,
              forma: e.forma ?? null,
              valor: e.valor ?? null,
              a_partir_de_centavos: e.aPartirDeCentavos ?? null,
              tamanho: e.tamanho ?? null,
              alvo: JSON.stringify({ idsCategorias: e.idsCategorias, idsItens: e.idsItens, idsCombos: e.idsCombos ?? [] }),
              vigencia: JSON.stringify(e.vigencia),
              acumula: e.acumula,
              ativa: e.ativa,
            };
          }),
        )
        .onConflict((oc) =>
          oc.column('id').doUpdateSet((eb) => ({
            nome: eb.ref('excluded.nome'),
            tipo: eb.ref('excluded.tipo'),
            forma: eb.ref('excluded.forma'),
            valor: eb.ref('excluded.valor'),
            a_partir_de_centavos: eb.ref('excluded.a_partir_de_centavos'),
            tamanho: eb.ref('excluded.tamanho'),
            alvo: eb.ref('excluded.alvo'),
            vigencia: eb.ref('excluded.vigencia'),
            acumula: eb.ref('excluded.acumula'),
            ativa: eb.ref('excluded.ativa'),
          })),
        )
        .execute();
    }

    const categorias = cardapio.todasAsCategorias;
    if (categorias.length > 0) {
      await trx
        .insertInto('cardapio.categoria')
        .values(
          categorias.map((cat) => ({
            id: cat.id,
            tenant_id: idTenant,
            cardapio_id: cardapio.id,
            nome: cat.nome,
            ordem_exibicao: cat.ordemExibicao,
            tirada_em: cat.tiradaEm ?? null,
          })),
        )
        .onConflict((oc) =>
          oc.column('id').doUpdateSet((eb) => ({
            nome: eb.ref('excluded.nome'),
            ordem_exibicao: eb.ref('excluded.ordem_exibicao'),
            tirada_em: eb.ref('excluded.tirada_em'),
          })),
        )
        .execute();
    }

    const itens = categorias.flatMap((cat) => cat.todosOsItens.map((item) => ({ cat, item })));
    if (itens.length > 0) {
      await trx
        .insertInto('cardapio.item_cardapio')
        .values(
          itens.map(({ cat, item }) => {
            const r = item.resumo();
            return {
              id: item.id,
              tenant_id: idTenant,
              categoria_id: cat.id,
              nome: item.nome,
              descricao: r.descricao ?? null,
              preco: quantiaParaBanco(item.preco),
              foto_url: r.foto ?? null,
              disponivel: item.disponivel,
              admite_meio_a_meio: item.admiteMeioAMeio,
              tirado_em: item.tiradoEm ?? null,
            };
          }),
        )
        .onConflict((oc) =>
          oc.column('id').doUpdateSet((eb) => ({
            categoria_id: eb.ref('excluded.categoria_id'),
            nome: eb.ref('excluded.nome'),
            descricao: eb.ref('excluded.descricao'),
            preco: eb.ref('excluded.preco'),
            foto_url: eb.ref('excluded.foto_url'),
            disponivel: eb.ref('excluded.disponivel'),
            admite_meio_a_meio: eb.ref('excluded.admite_meio_a_meio'),
            tirado_em: eb.ref('excluded.tirado_em'),
          })),
        )
        .execute();

      const idsDosItens = itens.map(({ item }) => item.id);
      await trx.deleteFrom('cardapio.item_opcao').where('item_id', 'in', idsDosItens).execute();
      const admissoes = itens.flatMap(({ item }) =>
        item.opcoesAdmitidas.map((o) => ({ item_id: item.id, opcao_id: o.id, tenant_id: idTenant })),
      );
      if (admissoes.length > 0) await trx.insertInto('cardapio.item_opcao').values(admissoes).execute();

      await trx.deleteFrom('cardapio.item_etiqueta').where('item_id', 'in', idsDosItens).execute();
      const marcas = itens.flatMap(({ item }) =>
        item.etiquetas.map((idEtiqueta) => ({ item_id: item.id, etiqueta_id: idEtiqueta, tenant_id: idTenant })),
      );
      if (marcas.length > 0) await trx.insertInto('cardapio.item_etiqueta').values(marcas).execute();
    }

    // Combos: os apagados saem do banco; os outros entram ou são atualizados.
    const combos = cardapio.todosOsCombos;
    const removidos = trx.deleteFrom('cardapio.combo').where('cardapio_id', '=', cardapio.id);
    await (combos.length > 0 ? removidos.where('id', 'not in', combos.map((k) => k.id)) : removidos).execute();
    if (combos.length > 0) {
      await trx
        .insertInto('cardapio.combo')
        .values(
          combos.map((k) => {
            const e = k.copiaDoEstado();
            return {
              id: k.id,
              tenant_id: idTenant,
              cardapio_id: cardapio.id,
              nome: e.nome,
              descricao: e.descricao ?? null,
              foto_url: e.foto ?? null,
              preco: quantiaParaBanco(k.preco),
              grupos: JSON.stringify(e.grupos),
              vigencia: JSON.stringify(e.vigencia),
              ativo: e.ativo,
            };
          }),
        )
        .onConflict((oc) =>
          oc.column('id').doUpdateSet((eb) => ({
            nome: eb.ref('excluded.nome'),
            descricao: eb.ref('excluded.descricao'),
            foto_url: eb.ref('excluded.foto_url'),
            preco: eb.ref('excluded.preco'),
            grupos: eb.ref('excluded.grupos'),
            vigencia: eb.ref('excluded.vigencia'),
            ativo: eb.ref('excluded.ativo'),
          })),
        )
        .execute();
    }
  }

  /** Chamado pelo NestJS ao desligar: fecha as conexões. */
  async onApplicationShutdown(): Promise<void> {
    await this.db.destroy();
  }
}
