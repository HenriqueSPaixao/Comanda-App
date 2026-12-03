import { describe, expect, it } from 'vitest';
import type { FilaDaCozinha } from '../api';
import { posicaoNaCozinha, previstoPara } from './ordem-da-fila';

const comanda = (idPedido: string, numero: number) => ({
  idPedido,
  numero,
  tipo: 'Entrega' as const,
  canal: 'Site',
  posicao: numero,
  itens: [],
  entrouEm: '2026-12-01T23:00:00.000Z',
  situacao: 'Aguardando' as const,
  desde: '2026-12-01T23:00:00.000Z',
  atrasada: false,
});

describe('Ordem e tempo na fila (RF-71 e RF-72, 01/12/2026)', () => {
  it('a posição do pedido entre os que ainda estão na cozinha', () => {
    const fila: FilaDaCozinha = { fases: [], naFila: [comanda('a', 7), comanda('b', 8), comanda('c', 9)], prontos: [comanda('d', 5)] };
    expect(posicaoNaCozinha(fila, 'b')).toEqual({ posicao: 2, total: 3 });
    expect(posicaoNaCozinha(fila, 'd')).toBeUndefined();
    expect(posicaoNaCozinha(undefined, 'a')).toBeUndefined();
  });

  it('o horário previsto: a confirmação mais o tempo prometido, no fuso da loja', () => {
    expect(previstoPara({ confirmadoEm: '2026-12-01T23:20:00.000Z', tempoEstimadoMin: 55 })).toBe('21:15');
    expect(previstoPara({ tempoEstimadoMin: 55 })).toBeUndefined();
  });
});
