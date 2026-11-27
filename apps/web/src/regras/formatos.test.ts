import { describe, expect, it } from 'vitest';
import { horaComData, telefone, tempoDesde } from './formatos';

describe('Formatos do painel (regressões de 24/11/2026)', () => {
  it('telefone guardado com o 55 aparece no formato brasileiro', () => {
    // A fila mostrava "5531934662472".
    expect(telefone('5531934662472')).toBe('(31) 93466-2472');
    expect(telefone('31934662472')).toBe('(31) 93466-2472');
    expect(telefone('3133334444')).toBe('(31) 3333-4444');
    expect(telefone('123')).toBe('123');
  });

  it('tempo desde o pedido fica legível em horas e dias', () => {
    // A fila mostrava "5946 min" para um pedido de 4 dias.
    const agora = Date.parse('2026-11-24T21:00:00-03:00');
    expect(tempoDesde('2026-11-24T20:52:00-03:00', agora)).toBe('8 min');
    expect(tempoDesde('2026-11-24T18:45:00-03:00', agora)).toBe('2 h 15 min');
    expect(tempoDesde('2026-11-23T20:00:00-03:00', agora)).toBe('1 dia');
    expect(tempoDesde('2026-11-20T19:56:00-03:00', agora)).toBe('4 dias');
    expect(tempoDesde(undefined, agora)).toBe('0 min');
  });

  it('pedido de outro dia mostra a data junto da hora', () => {
    // Pedidos nº 1 de dias diferentes ficavam iguais na lista.
    const hoje = new Date('2026-11-24T21:00:00-03:00');
    expect(horaComData('2026-11-24T19:42:00-03:00', hoje)).toBe('19:42');
    expect(horaComData('2026-11-20T18:33:00-03:00', hoje)).toBe('20/11 18:33');
    expect(horaComData(undefined, hoje)).toBe('');
  });
});
