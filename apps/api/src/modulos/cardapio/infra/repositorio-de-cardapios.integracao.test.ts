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
});
