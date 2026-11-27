import { existsSync } from 'node:fs';
import { type Kysely, sql } from 'kysely';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { novoId } from './comum/dominio/id';
import { criarBanco } from './comum/infra/banco';
import { lerConfiguracao } from './comum/infra/configuracao';
import { executarNoTenant } from './comum/infra/contexto-do-tenant';
import type { FachadaDePagamentos, FachadaDoCardapio } from './comum/fachadas';
import { ControladorDaLoja } from './modulos/pedidos/aplicacao/controlador-da-loja';
import { ControladorDePedidos } from './modulos/pedidos/aplicacao/controlador-de-pedidos';
import { Loja } from './modulos/pedidos/dominio/loja';
import { type BancoDePedidos, RepositorioDePedidos } from './modulos/pedidos/infra/repositorio-de-pedidos';

// UC10 (configurações da loja, decisões de 26/11/2026) no PostgreSQL do docker compose:
// horário por dia, pedido mínimo e preparo, bairros com taxa e tempo, e a pausa dos pedidos.
if (existsSync('../../.env')) process.loadEnvFile('../../.env');
const config = lerConfiguracao({ BANCO_HOST: 'localhost', BANCO_PORTA: '5433', ...process.env });
const bancoPedidos = criarBanco<BancoDePedidos>(config, 'mod_pedidos');
const repositorio = new RepositorioDePedidos(bancoPedidos);
const configuracoes = new ControladorDaLoja(repositorio);
// A vitrine da loja (LJ-01 e LJ-03) não chama o Cardápio nem os Pagamentos.
const pedidos = new ControladorDePedidos(repositorio, {} as FachadaDoCardapio, {} as FachadaDePagamentos);

const tenant = { idTenant: novoId(), nome: 'Pizzaria das Configurações', dominio: 'configuracoes.localhost' };
const noTenant = <T>(fn: () => Promise<T>) => executarNoTenant(tenant, fn);
const TODO_DIA = (['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'] as const).map((dia) => ({ dia, turnos: [{ abre: '00:00', fecha: '24:00' }] }));

async function apagar<B>(db: Kysely<B>, tabelas: string[]): Promise<void> {
  await db.transaction().execute(async (trx) => {
    await sql`select set_config('app.tenant_id', ${tenant.idTenant}, true)`.execute(trx);
    for (const t of tabelas) await sql`delete from ${sql.table(t)} where tenant_id = ${tenant.idTenant}`.execute(trx);
  });
}

beforeAll(async () => {
  // Como nasce pelo console: sem horário e sem bairros.
  await noTenant(() => repositorio.emTransacao(async (s) => s.salvarLoja(Loja.criar(tenant.idTenant, tenant.nome, new Date()))));
});

afterAll(async () => {
  await apagar(bancoPedidos, ['pedidos.zona_entrega', 'pedidos.loja']);
  await bancoPedidos.destroy();
});

describe('Configurações da loja (UC10)', () => {
  it('o gestor monta o horário por dia, com dois turnos no sábado, e o painel devolve como gravou', () =>
    noTenant(async () => {
      const antes = await configuracoes.configuracoes();
      expect(antes).toMatchObject({ temHorario: false, pedidoMinimoCentavos: 0, tempoPreparoMin: 40, bairros: [] });

      const depois = await configuracoes.definirHorario([
        { dia: 'ter', turnos: [{ abre: '18:00', fecha: '23:30' }] },
        { dia: 'sab', turnos: [{ abre: '18:00', fecha: '00:30' }, { abre: '11:00', fecha: '14:00' }] },
      ]);
      expect(depois.temHorario).toBe(true);
      expect(depois.horario.find((d) => d.dia === 'sab')?.turnos).toEqual([
        { abre: '11:00', fecha: '14:00' },
        { abre: '18:00', fecha: '00:30' },
      ]);
      expect(depois.horario.find((d) => d.dia === 'seg')?.turnos).toEqual([]);
      await expect(configuracoes.definirHorario([{ dia: 'ter', turnos: [{ abre: '18:00', fecha: '23:00' }, { abre: '22:00', fecha: '23:30' }] }])).rejects.toThrow(
        /sobrepõem/,
      );
    }));

  it('mínimo e preparo; bairros com taxa e tempo; a vitrine só mostra os bairros atendidos', () =>
    noTenant(async () => {
      await configuracoes.definirHorario(TODO_DIA);
      await configuracoes.definirRegras(3000, 35);
      const centro = (await configuracoes.cadastrarBairro('Centro', 500, 15)).bairros.find((b) => b.nome === 'Centro');
      await configuracoes.cadastrarBairro('Setor Norte', 700, 25);
      expect(centro).toMatchObject({ taxaCentavos: 500, tempoMin: 15, ativo: true });

      const alterada = await configuracoes.alterarBairro(centro?.id ?? '', { nome: 'Centro Histórico', taxaCentavos: 600, tempoMin: 12 });
      expect(alterada.bairros.find((b) => b.id === centro?.id)).toMatchObject({ nome: 'Centro Histórico', taxaCentavos: 600, tempoMin: 12 });
      await expect(configuracoes.cadastrarBairro('centro histórico', 100, 5)).rejects.toThrow(/já está cadastrado/);

      const norte = alterada.bairros.find((b) => b.nome === 'Setor Norte');
      const parado = await configuracoes.definirAtendimento(norte?.id ?? '', false);
      expect(parado.bairros.find((b) => b.id === norte?.id)?.ativo).toBe(false);

      const vitrine = await pedidos.consultarLoja();
      expect(vitrine).toMatchObject({ aberta: true, pedidoMinimoCentavos: 3000, tempoEstimadoMin: 35 });
      expect(vitrine.zonas).toEqual([{ nome: 'Centro Histórico', taxaCentavos: 600, tempoMin: 12 }]);

      await configuracoes.definirAtendimento(norte?.id ?? '', true);
      expect((await pedidos.consultarLoja()).zonas.map((z) => z.nome)).toEqual(['Centro Histórico', 'Setor Norte']);
      await expect(configuracoes.definirRegras(3000, 2)).rejects.toThrow(/5 a 180 minutos/);
    }));

  it('pausar fecha a vitrine com a hora da volta; reabrir antes devolve a loja', () =>
    noTenant(async () => {
      const pausada = await configuracoes.pausar({ minutos: 30 });
      expect(pausada.situacao.aberta).toBe(false);
      expect(pausada.situacao.texto).toMatch(/^Pausada · volta (amanhã )?às \d{2}:\d{2}$/);
      expect(Date.parse(pausada.pausadaAte ?? '') - Date.now()).toBeGreaterThan(29 * 60_000);
      const vitrine = await pedidos.consultarLoja();
      expect(vitrine).toMatchObject({ aberta: false, situacao: pausada.situacao.texto });

      const reaberta = await configuracoes.retomar();
      expect(reaberta.situacao.aberta).toBe(true);
      expect(reaberta.pausadaAte).toBeUndefined();
      expect((await pedidos.consultarLoja()).aberta).toBe(true);
    }));

  it('a pausa até o próximo turno grava a abertura seguinte do horário', () =>
    noTenant(async () => {
      await configuracoes.definirHorario([{ dia: 'ter', turnos: [{ abre: '18:00', fecha: '23:30' }] }]);
      const pausada = await configuracoes.pausar({ ateOProximoTurno: true });
      const volta = new Date(pausada.pausadaAte ?? '');
      // Uma terça às 18:00 no fuso da loja (21:00 UTC), nos próximos 7 dias.
      expect(volta.getUTCDay()).toBe(2);
      expect(volta.getUTCHours()).toBe(21);
      expect(volta.getTime() - Date.now()).toBeLessThanOrEqual(7 * 24 * 3600_000);
      await configuracoes.retomar();
    }));
});
