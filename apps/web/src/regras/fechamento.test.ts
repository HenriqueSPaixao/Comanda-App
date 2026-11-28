import { describe, expect, it } from 'vitest';
import { diaDeHoje, textoDoAcerto } from './fechamento';

describe('Fechamento do dia: o acerto com o entregador (27/11/2026)', () => {
  it('diz quem paga quem e quanto', () => {
    expect(textoDoAcerto({ nome: 'Marcos', saldoCentavos: 3800 })).toBe('Marcos entrega R$ 38,00 à loja');
    expect(textoDoAcerto({ nome: 'Joana', saldoCentavos: -1250 })).toBe('A loja paga R$ 12,50 à Joana');
    expect(textoDoAcerto({ nome: 'Rui', saldoCentavos: 0 })).toBe('Nada a acertar');
  });
});

describe('Fechamento do dia: o dia de hoje é o da loja', () => {
  it('às 23h em São Paulo ainda é o mesmo dia, mesmo já sendo o dia seguinte em UTC', () => {
    expect(diaDeHoje(new Date('2026-11-28T02:00:00Z'))).toBe('2026-11-27');
    expect(diaDeHoje(new Date('2026-11-28T03:30:00Z'))).toBe('2026-11-28');
  });
});
