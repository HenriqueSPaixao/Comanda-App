import type { DadosDaComanda } from '@comanda/contratos';
import { describe, expect, it } from 'vitest';
import { FilaDeProducao } from './fila-de-producao';

const minutos = (inicio: Date, m: number) => new Date(inicio.getTime() + m * 60_000);
const t0 = new Date('2026-11-20T19:30:00-03:00');

function comanda(idPedido: string, numero: number): DadosDaComanda {
  return {
    idPedido,
    numero,
    tipo: 'Entrega',
    canal: 'Site',
    tempoEstimadoMin: 40,
    itens: [{ qtd: 1, nome: 'Calabresa', detalhes: ['Grande'] }],
  };
}

describe('Fila de produção (UC16)', () => {
  it('pedido novo entra no fim, na ordem de chegada (RF-70)', () => {
    const fila = FilaDeProducao.criar('loja-1');
    fila.incluir(comanda('p-1039', 1039), t0);
    fila.incluir(comanda('p-1041', 1041), minutos(t0, 13));
    fila.incluir(comanda('p-1042', 1042), minutos(t0, 24));
    expect(fila.visao(minutos(t0, 25)).naFila.map((c) => c.numero)).toEqual([1039, 1041, 1042]);
  });

  it('evento repetido não duplica a comanda (DC-19)', () => {
    const fila = FilaDeProducao.criar('loja-1');
    expect(fila.incluir(comanda('p-1', 1), t0)).toBe(true);
    expect(fila.incluir(comanda('p-1', 1), t0)).toBe(false);
    expect(fila.visao(t0).naFila).toHaveLength(1);
  });

  it('avança Preparando → No forno → pronta, com os botões da KD-01 (CO-05)', () => {
    const fila = FilaDeProducao.criar('loja-1');
    fila.incluir(comanda('p-1', 1), t0);
    expect(fila.visao(t0).naFila[0]?.proximaAcao).toBe('Iniciar preparo');

    expect(fila.avancar('p-1', minutos(t0, 1))).toBe(false);
    expect(fila.visao(minutos(t0, 1)).naFila[0]?.proximaAcao).toBe('Levar ao forno');

    expect(fila.avancar('p-1', minutos(t0, 10))).toBe(false);
    expect(fila.visao(minutos(t0, 10)).naFila[0]?.etapaAtual).toBe('NoForno');

    expect(fila.avancar('p-1', minutos(t0, 20))).toBe(true);
    const visao = fila.visao(minutos(t0, 21));
    expect(visao.naFila).toHaveLength(0);
    expect(visao.prontos[0]?.numero).toBe(1);
  });

  it('registra o tempo real de cada etapa (RF-23)', () => {
    const fila = FilaDeProducao.criar('loja-1');
    fila.incluir(comanda('p-1', 1), t0);
    fila.avancar('p-1', minutos(t0, 1));
    fila.avancar('p-1', minutos(t0, 9));
    const etapas = fila.todasAsComandas[0]?.etapas ?? [];
    expect(etapas.map((e) => e.etapa)).toEqual(['Preparando', 'NoForno']);
    expect(etapas[0]?.concluidaEm).toEqual(minutos(t0, 9));
  });

  it('alerta de SLA quando a etapa passa do tempo previsto', () => {
    const fila = FilaDeProducao.criar('loja-1');
    fila.incluir(comanda('p-1', 1), t0);
    fila.avancar('p-1', t0); // Preparando, previsto 15 min
    expect(fila.visao(minutos(t0, 14)).naFila[0]?.atrasada).toBe(false);
    expect(fila.visao(minutos(t0, 16)).naFila[0]?.atrasada).toBe(true);
  });

  it('pronto sai da faixa quando o pedido sai para entrega ou é retirado (DC-29)', () => {
    const fila = FilaDeProducao.criar('loja-1');
    fila.incluir(comanda('p-1', 1), t0);
    fila.incluir(comanda('p-2', 2), t0);
    for (const id of ['p-1', 'p-2']) {
      fila.avancar(id, t0);
      fila.avancar(id, t0);
      fila.avancar(id, t0);
    }
    expect(fila.visao(t0).prontos).toHaveLength(2);
    expect(fila.despachar('p-1', minutos(t0, 30))).toBe(true);
    expect(fila.despachar('p-1', minutos(t0, 31))).toBe(false);
    expect(fila.visao(minutos(t0, 31)).prontos.map((c) => c.numero)).toEqual([2]);
  });

  it('comanda que ainda não está pronta não é despachada', () => {
    const fila = FilaDeProducao.criar('loja-1');
    fila.incluir(comanda('p-1', 1), t0);
    expect(() => fila.despachar('p-1', t0)).toThrow(/ainda não está pronta/);
    expect(fila.despachar('outro-pedido', t0)).toBe(false);
  });

  it('comanda pronta não avança mais', () => {
    const fila = FilaDeProducao.criar('loja-1');
    fila.incluir(comanda('p-1', 1), t0);
    fila.avancar('p-1', t0);
    fila.avancar('p-1', t0);
    fila.avancar('p-1', t0);
    expect(() => fila.avancar('p-1', t0)).toThrow(/já está pronta/);
  });
});
