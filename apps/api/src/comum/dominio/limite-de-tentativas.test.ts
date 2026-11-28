import { describe, expect, it } from 'vitest';
import { LimiteDeTentativas } from './limite-de-tentativas';

const MIN = 60_000;

describe('LimiteDeTentativas por endereço de rede (antes do piloto, 27/11/2026)', () => {
  function limite() {
    let agora = Date.parse('2026-11-27T20:00:00-03:00');
    const l = new LimiteDeTentativas({ maximo: 3, janelaMs: 15 * MIN, bloqueioMs: 15 * MIN, chavesNoMaximo: 4 }, () => agora);
    return { l, passar: (ms: number) => (agora += ms) };
  }

  it('bloqueia o endereço na tentativa errada que chega ao máximo, por 15 minutos', () => {
    const { l, passar } = limite();
    l.registrarFalha('10.0.0.1');
    l.registrarFalha('10.0.0.1');
    expect(l.esperaEmMs('10.0.0.1')).toBe(0);
    l.registrarFalha('10.0.0.1');
    expect(l.esperaEmMs('10.0.0.1')).toBe(15 * MIN);
    passar(10 * MIN);
    expect(l.esperaEmMs('10.0.0.1')).toBe(5 * MIN);
    passar(5 * MIN);
    expect(l.esperaEmMs('10.0.0.1')).toBe(0);
  });

  it('erros fora da janela de 15 minutos não contam; cada endereço conta sozinho', () => {
    const { l, passar } = limite();
    l.registrarFalha('10.0.0.1');
    l.registrarFalha('10.0.0.1');
    passar(16 * MIN);
    l.registrarFalha('10.0.0.1');
    expect(l.esperaEmMs('10.0.0.1')).toBe(0);
    l.registrarFalha('10.0.0.2');
    expect(l.esperaEmMs('10.0.0.2')).toBe(0);
  });

  it('guarda no máximo um tanto de endereços: um ataque de muitos endereços não enche a memória', () => {
    const { l } = limite();
    for (let i = 0; i < 10; i++) l.registrarFalha(`10.0.0.${i}`);
    expect(l.enderecosGuardados).toBe(4);
  });
});
