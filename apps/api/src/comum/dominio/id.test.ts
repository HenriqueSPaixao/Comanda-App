import { describe, expect, it } from 'vitest';
import { instanteDoId, novoId } from './id';

describe('instanteDoId', () => {
  it('devolve o instante em que o id foi criado; id que não é v7 não tem instante', () => {
    const instante = Date.parse('2026-11-26T20:00:00-03:00');
    expect(instanteDoId(novoId(instante))).toBe(instante);
    expect(instanteDoId('5b0c3f1e-8a2b-4c1d-9e0f-123456789abc')).toBeUndefined();
    expect(instanteDoId('qualquer coisa')).toBeUndefined();
  });
});

describe('novoId (UUID v7)', () => {
  it('tem o formato de UUID versão 7, variante RFC 9562', () => {
    expect(novoId()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it('ids criados no mesmo milissegundo saem em ordem de criação', () => {
    const instante = Date.now() + 10_000;
    const ids = Array.from({ length: 50 }, () => novoId(instante));
    expect([...ids].sort()).toEqual(ids);
    expect(new Set(ids).size).toBe(50);
  });
});
