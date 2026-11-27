import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { Cifra } from './cifra';

const chave = randomBytes(32).toString('base64');

describe('Cifra do segredo do app autenticador (rodada 6, parte 2)', () => {
  it('cifra e decifra; o texto cifrado não mostra o segredo e muda a cada vez', () => {
    const cifra = new Cifra(chave);
    const segredo = randomBytes(20);
    const a = cifra.cifrar(segredo);
    const b = cifra.cifrar(segredo);
    expect(a).not.toBe(b);
    expect(a).not.toContain(segredo.toString('base64'));
    expect(cifra.decifrar(a).equals(segredo)).toBe(true);
  });

  it('texto alterado ou chave errada não decifram (AES-GCM confere a integridade)', () => {
    const cifra = new Cifra(chave);
    const texto = cifra.cifrar(randomBytes(20));
    const alterado = `${texto.slice(0, -4)}${texto.slice(-4) === 'AAAA' ? 'BBBB' : 'AAAA'}`;
    expect(() => cifra.decifrar(alterado)).toThrow();
    expect(() => new Cifra(randomBytes(32).toString('base64')).decifrar(texto)).toThrow();
  });

  it('a chave precisa ter 32 bytes', () => {
    expect(() => new Cifra(randomBytes(16).toString('base64'))).toThrow(/32 bytes/);
  });
});
