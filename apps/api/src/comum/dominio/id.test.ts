import { describe, expect, it } from 'vitest';
import { novoId } from './id';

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
