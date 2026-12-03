import { existsSync } from 'node:fs';
import { sql } from 'kysely';
import { afterAll, describe, expect, it } from 'vitest';
import { criarBanco } from '../../../comum/infra/banco';
import { lerConfiguracao } from '../../../comum/infra/configuracao';
import { executarNoTenant } from '../../../comum/infra/contexto-do-tenant';
import { ConflitoDeVersao } from '../../../comum/infra/erros';
import { novoId } from '../../../comum/dominio/id';
import { Quantia } from '../../../comum/dominio/quantia';
import { Cardapio } from '../dominio/cardapio';
import { type BancoDoCardapio, RepositorioDeCardapios } from './repositorio-de-cardapios';

// Usa o banco do `docker compose` (porta 5433) e as senhas do .env da raiz.
if (existsSync('../../.env')) process.loadEnvFile('../../.env');
const config = lerConfiguracao({ BANCO_HOST: 'localhost', BANCO_PORTA: '5433', ...process.env });
const db = criarBanco<BancoDoCardapio>(config, 'mod_cardapio');
const repositorio = new RepositorioDeCardapios(db);

const tenantA = { idTenant: novoId(), nome: 'Teste A', dominio: 'a.teste' };
const tenantB = { idTenant: novoId(), nome: 'Teste B', dominio: 'b.teste' };

async function apagar(idTenant: string): Promise<void> {
  await db.transaction().execute(async (trx) => {
    await sql`select set_config('app.tenant_id', ${idTenant}, true)`.execute(trx);
    await trx.deleteFrom('cardapio.combo').execute();
    await trx.deleteFrom('cardapio.promocao').execute();
    await trx.deleteFrom('cardapio.item_etiqueta').execute();
    await trx.deleteFrom('cardapio.etiqueta').execute();
    await trx.deleteFrom('cardapio.item_opcao').execute();
    await trx.deleteFrom('cardapio.item_cardapio').execute();
    await trx.deleteFrom('cardapio.categoria').execute();
    await trx.deleteFrom('cardapio.opcao_customizacao').execute();
    await trx.deleteFrom('cardapio.cardapio').execute();
  });
}

afterAll(async () => {
  await apagar(tenantA.idTenant);
  await apagar(tenantB.idTenant);
  await db.destroy();
});

describe('RepositorioDeCardapios no PostgreSQL', () => {
  it('grava e lê o agregado inteiro, na ordem de cadastro', async () => {
    await executarNoTenant(tenantA, () =>
      repositorio.emTransacao(async (s) => {
        const c = Cardapio.criar(tenantA.idTenant);
        const media = c.cadastrarOpcao('Média', 'Tamanho', Quantia.deReais(46), 'Tradicionais');
        const borda = c.cadastrarOpcao('Catupiry', 'Borda', Quantia.deReais(10));
        const cat = c.salvarCategoria(undefined, 'Pizzas', 1);
        c.salvarItem(cat.id, undefined, { nome: 'Calabresa', admiteMeioAMeio: true, idsOpcoes: [media.id, borda.id] });
        c.salvarItem(cat.id, undefined, { nome: 'Portuguesa', admiteMeioAMeio: true, idsOpcoes: [media.id] });
        await s.salvar(c);
      }),
    );

    const visao = await executarNoTenant(tenantA, () => repositorio.emTransacao(async (s) => (await s.obter()).visao()));
    const itens = visao.categorias[0]?.itens ?? [];
    expect(itens.map((i) => i.nome)).toEqual(['Calabresa', 'Portuguesa']);
    expect(itens[0]?.precoCentavos).toBe(4600);
    expect(itens[0]?.opcoes.map((o) => o.nome)).toEqual(['Média', 'Catupiry']);
  });

  it('outro restaurante não enxerga este cardápio (RLS)', async () => {
    const existe = await executarNoTenant(tenantB, () => repositorio.emTransacao((s) => s.existe()));
    expect(existe).toBe(false);
  });

  it('cota com os dados lidos do banco', async () => {
    const preco = await executarNoTenant(tenantA, () =>
      repositorio.emTransacao(async (s) => {
        const c = await s.obter();
        const calabresa = c.visao().categorias[0]?.itens[0];
        const ids = calabresa?.opcoes.map((o) => o.id) ?? [];
        return c.cotar(calabresa?.id ?? '', ids).precoUnitarioCentavos;
      }),
    );
    expect(preco).toBe(5600);
  });

  it('duas gravações sobre a mesma versão: a segunda recebe conflito', async () => {
    const [primeiro, segundo] = await executarNoTenant(tenantA, () =>
      Promise.all([repositorio.emTransacao((s) => s.obter()), repositorio.emTransacao((s) => s.obter())]),
    );
    if (!primeiro || !segundo) throw new Error('cardápio não lido');
    await executarNoTenant(tenantA, () => repositorio.emTransacao((s) => s.salvar(primeiro)));
    await expect(executarNoTenant(tenantA, () => repositorio.emTransacao((s) => s.salvar(segundo)))).rejects.toBeInstanceOf(
      ConflitoDeVersao,
    );
  });

  it('etiquetas: grava as marcadas no item, renomeia e remove (a remoção tira dos itens)', async () => {
    const noA = <T>(fn: Parameters<typeof repositorio.emTransacao<T>>[0]) =>
      executarNoTenant(tenantA, () => repositorio.emTransacao(fn));
    const calabresaDe = (v: Awaited<ReturnType<Cardapio['visao']>>) =>
      v.categorias.flatMap((c) => c.itens).find((i) => i.nome === 'Calabresa');

    const ids = await noA(async (s) => {
      const c = await s.obter();
      const picante = c.cadastrarEtiqueta('Picante');
      const novidade = c.cadastrarEtiqueta('Novidade');
      const calabresa = calabresaDe(c.visao())?.id ?? '';
      c.marcarEtiquetas(calabresa, [picante.id, novidade.id]);
      await s.salvar(c);
      return { picante: picante.id, novidade: novidade.id };
    });
    let v = await noA(async (s) => (await s.obter()).visao());
    expect(v.etiquetas.map((e) => e.nome)).toEqual(['Novidade', 'Picante']);
    expect([...(calabresaDe(v)?.etiquetas ?? [])].sort()).toEqual([ids.novidade, ids.picante].sort());

    await noA(async (s) => {
      const c = await s.obter();
      c.renomearEtiqueta(ids.novidade, 'Nova');
      c.removerEtiqueta(ids.picante);
      await s.salvar(c);
    });
    v = await noA(async (s) => (await s.obter()).visao());
    expect(v.etiquetas).toEqual([{ id: ids.novidade, nome: 'Nova' }]);
    expect(calabresaDe(v)?.etiquetas).toEqual([ids.novidade]);
  });

  it('promoções: grava vigência e alvo, edita, apaga e cota com o preço promocional', async () => {
    const noA = <T>(fn: Parameters<typeof repositorio.emTransacao<T>>[0]) =>
      executarNoTenant(tenantA, () => repositorio.emTransacao(fn));
    const terca20h = new Date('2026-11-24T20:00:00-03:00');

    const ids = await noA(async (s) => {
      const c = await s.obter();
      const pizzas = c.todasAsCategorias.find((cat) => cat.nome === 'Pizzas');
      const terca = c.cadastrarPromocao({
        nome: 'Terça da pizza',
        tipo: 'Preco',
        forma: 'PrecoFixo',
        valor: 3900,
        tamanho: 'Média',
        idsCategorias: [pizzas?.id ?? ''],
        idsItens: [],
        vigencia: { dias: [2], das: '18:00', ate: '23:00', inicio: '2026-11-01' },
        acumula: false,
        ativa: true,
      });
      const frete = c.cadastrarPromocao({
        nome: 'Frete grátis',
        tipo: 'EntregaGratis',
        aPartirDeCentavos: 8000,
        idsCategorias: [],
        idsItens: [],
        vigencia: { dias: [0, 1, 2, 3, 4, 5, 6] },
        acumula: false,
        ativa: true,
      });
      await s.salvar(c);
      return { terca: terca.id, frete: frete.id };
    });

    const lidas = await noA(async (s) => (await s.obter()).visaoDasPromocoes(terca20h));
    expect(lidas.map((p) => [p.nome, p.valendoAgora])).toEqual([
      ['Frete grátis', true],
      ['Terça da pizza', true],
    ]);
    expect(lidas[1]).toMatchObject({ forma: 'PrecoFixo', valor: 3900, tamanho: 'Média', vigencia: { dias: [2], das: '18:00', ate: '23:00', inicio: '2026-11-01' } });

    const cotado = await noA(async (s) => {
      const c = await s.obter();
      const calabresa = c.visao().categorias.flatMap((cat) => cat.itens).find((i) => i.nome === 'Calabresa');
      const media = calabresa?.opcoes.find((o) => o.nome === 'Média');
      return c.cotar(calabresa?.id ?? '', [media?.id ?? ''], undefined, terca20h);
    });
    expect(cotado.precoUnitarioCentavos).toBe(3900);
    expect(cotado.precoSemPromocaoCentavos).toBe(4600);

    await noA(async (s) => {
      const c = await s.obter();
      const [terca] = c.visaoDasPromocoes().filter((p) => p.id === ids.terca);
      if (terca) c.alterarPromocao(ids.terca, { ...terca, ativa: false });
      c.removerPromocao(ids.frete);
      await s.salvar(c);
    });
    const depois = await noA(async (s) => (await s.obter()).visaoDasPromocoes(terca20h));
    expect(depois.map((p) => [p.nome, p.ativa, p.valendoAgora])).toEqual([['Terça da pizza', false, false]]);
  });

  it('combos: grava os grupos, cota as escolhas com o banco, pausa e apaga', async () => {
    const noA = <T>(fn: Parameters<typeof repositorio.emTransacao<T>>[0]) =>
      executarNoTenant(tenantA, () => repositorio.emTransacao(fn));
    const sexta20h = new Date('2026-11-20T20:00:00-03:00');

    const ids = await noA(async (s) => {
      const c = await s.obter();
      const pizzas = c.todasAsCategorias.find((cat) => cat.nome === 'Pizzas');
      const portuguesa = c.visao().categorias.flatMap((cat) => cat.itens).find((i) => i.nome === 'Portuguesa');
      const combo = c.cadastrarCombo({
        nome: 'Dupla média',
        descricao: 'Duas pizzas médias.',
        precoCentavos: 8000,
        grupos: [
          {
            nome: 'Pizzas médias',
            quantidade: 2,
            idsCategorias: [pizzas?.id ?? ''],
            idsItens: [],
            tamanho: 'Média',
            acrescimos: [{ idItem: portuguesa?.id ?? '', centavos: 500 }],
          },
        ],
        vigencia: { dias: [0, 1, 2, 3, 4, 5, 6], das: '18:00', ate: '00:30' },
        ativo: true,
      });
      await s.salvar(c);
      return { combo: combo.id, grupo: combo.grupos[0]?.id ?? '', portuguesa: portuguesa?.id ?? '' };
    });

    const lido = await noA(async (s) => (await s.obter()).visaoDosCombos(sexta20h));
    expect(lido).toMatchObject([
      {
        id: ids.combo,
        nome: 'Dupla média',
        precoCentavos: 8000,
        valendoAgora: true,
        vigencia: { das: '18:00', ate: '00:30' },
        grupos: [{ id: ids.grupo, quantidade: 2, tamanho: 'Média', acrescimos: [{ idItem: ids.portuguesa, centavos: 500 }] }],
      },
    ]);

    const cotado = await noA(async (s) => {
      const c = await s.obter();
      const calabresa = c.visao().categorias.flatMap((cat) => cat.itens).find((i) => i.nome === 'Calabresa');
      return c.cotarCombo(
        ids.combo,
        [
          { idGrupo: ids.grupo, idItem: calabresa?.id ?? '', idsOpcoes: [] },
          { idGrupo: ids.grupo, idItem: ids.portuguesa, idsOpcoes: [] },
        ],
        sexta20h,
      );
    });
    expect(cotado.precoUnitarioCentavos).toBe(8500);
    expect(cotado.componentes?.map((k) => k.nome)).toEqual(['Calabresa (Média)', 'Portuguesa (Média)']);

    await noA(async (s) => {
      const c = await s.obter();
      const [combo] = c.visaoDosCombos();
      if (combo) c.alterarCombo(ids.combo, { ...combo, ativo: false });
      await s.salvar(c);
    });
    expect((await noA(async (s) => (await s.obter()).visao(sexta20h))).combos).toEqual([]);

    await noA(async (s) => {
      const c = await s.obter();
      c.removerCombo(ids.combo);
      await s.salvar(c);
    });
    expect(await noA(async (s) => (await s.obter()).visaoDosCombos())).toEqual([]);
  });

  // 02/12/2026: tirar do cardápio sem apagar; a data fica no banco e o item volta como era.
  it('item e categoria tirados do cardápio ficam guardados com a data e voltam', async () => {
    const tenantC = { idTenant: novoId(), nome: 'Teste C', dominio: 'c.teste' };
    const noC = <T>(fn: Parameters<typeof repositorio.emTransacao<T>>[0]) =>
      executarNoTenant(tenantC, () => repositorio.emTransacao(fn));
    const quando = new Date('2026-12-02T15:00:00.000Z');
    try {
      const ids = await noC(async (s) => {
        const c = Cardapio.criar(tenantC.idTenant);
        const pizzas = c.salvarCategoria(undefined, 'Pizzas', 1);
        const bebidas = c.salvarCategoria(undefined, 'Bebidas', 2);
        const calabresa = c.salvarItem(pizzas.id, undefined, { nome: 'Calabresa', preco: Quantia.deReais(45), admiteMeioAMeio: false, idsOpcoes: [] });
        c.salvarItem(bebidas.id, undefined, { nome: 'Guaraná 2 L', preco: Quantia.deReais(11), admiteMeioAMeio: false, idsOpcoes: [] });
        c.tirarItem(calabresa.id, quando);
        c.tirarCategoria(bebidas.id, quando);
        await s.salvar(c);
        return { calabresa: calabresa.id, bebidas: bebidas.id };
      });

      const lido = await noC(async (s) => {
        const c = await s.obter();
        return { loja: c.visao().categorias.map((k) => [k.nome, k.itens.length]), fora: c.foraDoCardapio() };
      });
      expect(lido.loja).toEqual([['Pizzas', 0]]);
      expect(lido.fora).toEqual({
        categorias: [{ id: ids.bebidas, nome: 'Bebidas', tiradaEm: quando.toISOString(), itens: 1 }],
        itens: [{ id: ids.calabresa, nome: 'Calabresa', idCategoria: expect.any(String), categoria: 'Pizzas', tiradoEm: quando.toISOString() }],
      });

      await noC(async (s) => {
        const c = await s.obter();
        c.voltarComItem(ids.calabresa);
        c.voltarComCategoria(ids.bebidas);
        await s.salvar(c);
      });
      const depois = await noC(async (s) => (await s.obter()).visao().categorias.map((k) => `${k.nome}: ${k.itens.map((i) => i.nome).join(', ')}`));
      expect(depois).toEqual(['Pizzas: Calabresa', 'Bebidas: Guaraná 2 L']);
    } finally {
      await apagar(tenantC.idTenant);
    }
  });
});
