import type { DadosDaComanda } from '@comanda/contratos';
import { existsSync } from 'node:fs';
import { sql } from 'kysely';
import { afterAll, describe, expect, it } from 'vitest';
import { novoId } from '../../../comum/dominio/id';
import { criarBanco } from '../../../comum/infra/banco';
import { lerConfiguracao } from '../../../comum/infra/configuracao';
import { executarNoTenant } from '../../../comum/infra/contexto-do-tenant';
import { ConflitoDeVersao } from '../../../comum/infra/erros';
import { type BancoDaCozinha, RepositorioDeFilas } from './repositorio-de-filas';

// Usa o banco do `docker compose` (porta 5433) e as senhas do .env da raiz.
if (existsSync('../../.env')) process.loadEnvFile('../../.env');
const config = lerConfiguracao({ BANCO_HOST: 'localhost', BANCO_PORTA: '5433', ...process.env });
const db = criarBanco<BancoDaCozinha>(config, 'mod_cozinha');
const repositorio = new RepositorioDeFilas(db);
const tenant = { idTenant: novoId(), nome: 'Cozinha teste', dominio: 'cozinha.teste' };
const noTenant = <T>(fn: Parameters<typeof repositorio.emTransacao<T>>[0]) => executarNoTenant(tenant, () => repositorio.emTransacao(fn));

const t0 = new Date('2026-11-20T19:30:00-03:00');
const minutos = (m: number) => new Date(t0.getTime() + m * 60_000);
const comanda = (idPedido: string, numero: number): DadosDaComanda => ({
  idPedido,
  numero,
  tipo: 'Retirada',
  canal: 'Balcão',
  tempoEstimadoMin: 30,
  itens: [{ qtd: 2, nome: 'Calabresa', detalhes: ['Grande', 'Catupiry'] }],
  observacao: 'bem assada',
});

afterAll(async () => {
  await db.transaction().execute(async (trx) => {
    await sql`select set_config('app.tenant_id', ${tenant.idTenant}, true)`.execute(trx);
    await trx.deleteFrom('cozinha.etapa_producao').execute();
    await trx.deleteFrom('cozinha.comanda_producao').execute();
    await trx.deleteFrom('cozinha.fila_producao').execute();
    await trx.deleteFrom('cozinha.inbox').execute();
    await trx.deleteFrom('cozinha.outbox').execute();
  });
  await db.destroy();
});

describe('RepositorioDeFilas no PostgreSQL', () => {
  const p1 = novoId();
  const p2 = novoId();

  it('grava a fila com as fases, o roteiro de cada pedido e as etapas', async () => {
    await noTenant(async (s) => {
      const fila = await s.fila();
      fila.incluir(comanda(p1, 41), t0);
      fila.incluir(comanda(p2, 42), minutos(1));
      fila.avancar(p1, minutos(2)); // começa o Preparo
      await s.salvar(fila);
    });
    const visao = await noTenant(async (s) => (await s.fila()).visao(minutos(3)));
    expect(visao.fases.map((f) => [f.nome, f.tempoPrevistoMin, f.enviaAoEntregador])).toEqual([
      ['Preparo', 15, false],
      ['Forno', 12, true],
    ]);
    expect(visao.naFila.map((c) => [c.numero, c.posicao, c.situacao, c.canal])).toEqual([
      [41, 1, 'EmAndamento', 'Balcão'],
      [42, 2, 'Aguardando', 'Balcão'],
    ]);
    expect(visao.naFila[0]).toMatchObject({ observacao: 'bem assada', desde: minutos(2).toISOString(), slaMinutos: 15 });
  });

  it('pronto publica na outbox; despachado sai da fila e a posição continua', async () => {
    await noTenant(async (s) => {
      const fila = await s.fila();
      fila.avancar(p1, minutos(10));
      fila.avancar(p1, minutos(11));
      expect(fila.avancar(p1, minutos(20))).toBe(true);
      await s.publicar({ id: novoId(), tipo: 'PedidoPronto', idTenant: tenant.idTenant, ocorridoEm: minutos(20).toISOString(), dados: { idPedido: p1 } }, p1);
      await s.salvar(fila);
    });
    let visao = await noTenant(async (s) => (await s.fila()).visao(minutos(21)));
    expect(visao.prontos.map((c) => c.numero)).toEqual([41]);

    await noTenant(async (s) => {
      const fila = await s.fila();
      fila.despachar(p1, minutos(25));
      fila.incluir(comanda(novoId(), 43), minutos(26));
      await s.salvar(fila);
    });
    visao = await noTenant(async (s) => (await s.fila()).visao(minutos(27)));
    expect(visao.prontos).toEqual([]);
    expect(visao.naFila.map((c) => [c.numero, c.posicao])).toEqual([
      [42, 2],
      [43, 3],
    ]);
  });

  it('a configuração das fases fica gravada; a inbox não deixa repetir o evento', async () => {
    await noTenant(async (s) => {
      const fila = await s.fila();
      fila.configurarFases([...fila.fasesDaLoja, { nome: 'Embalagem', tempoPrevistoMin: 3, enviaAoEntregador: true }]);
      await s.salvar(fila);
    });
    const fases = await noTenant(async (s) => (await s.fila()).fasesDaLoja.map((f) => f.nome));
    expect(fases).toEqual(['Preparo', 'Forno', 'Embalagem']);

    const idEvento = novoId();
    expect(await noTenant((s) => s.registrarNaInbox(idEvento, 'cozinha'))).toBe(true);
    expect(await noTenant((s) => s.registrarNaInbox(idEvento, 'cozinha'))).toBe(false);
  });

  it('duas gravações sobre a mesma versão: a segunda recebe conflito', async () => {
    const [a, b] = await Promise.all([noTenant((s) => s.fila()), noTenant((s) => s.fila())]);
    await noTenant((s) => s.salvar(a));
    await expect(noTenant((s) => s.salvar(b))).rejects.toBeInstanceOf(ConflitoDeVersao);
  });
});
