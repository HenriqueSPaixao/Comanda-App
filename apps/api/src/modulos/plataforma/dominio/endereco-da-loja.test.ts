import { describe, expect, it } from 'vitest';
import { enderecoDaLoja } from './endereco-da-loja';

describe('Endereço da loja nova (CP-01 · D)', () => {
  it('subdomínio escolhido mais o domínio fixo da plataforma', () => {
    expect(enderecoDaLoja(' Pizzaria-Bella ', 'comanda.app')).toBe('pizzaria-bella.comanda.app');
    expect(enderecoDaLoja('bella2', 'localhost')).toBe('bella2.localhost');
  });

  it('só letras minúsculas, números e hífen, sem hífen nas pontas', () => {
    expect(() => enderecoDaLoja('Bella Pizza!', 'comanda.app')).toThrow(/endereço/);
    expect(() => enderecoDaLoja('-bella', 'comanda.app')).toThrow(/endereço/);
    expect(() => enderecoDaLoja('bella.sul', 'comanda.app')).toThrow(/endereço/);
    expect(() => enderecoDaLoja('', 'comanda.app')).toThrow(/endereço/);
  });

  it('os endereços da plataforma não servem para loja', () => {
    expect(() => enderecoDaLoja('console', 'comanda.app')).toThrow(/não pode ser usado/);
    expect(() => enderecoDaLoja('www', 'comanda.app')).toThrow(/não pode ser usado/);
  });
});
