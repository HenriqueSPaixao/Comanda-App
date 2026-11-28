import { describe, expect, it } from 'vitest';
import { podeTerCertificado } from './certificado';

const lojas = new Set(['forneria.comanda.com.br', 'pizzaria-nova.comanda.com.br']);
const regra = { dominioDaPlataforma: 'comanda.com.br', existeLoja: async (d: string) => lojas.has(d) };

describe('Certificado HTTPS sob demanda (implantação, 27/11/2026)', () => {
  it('o Caddy só emite para o endereço de uma loja cadastrada ou para o console', async () => {
    expect(await podeTerCertificado('forneria.comanda.com.br', regra)).toBe(true);
    expect(await podeTerCertificado('FORNERIA.comanda.com.br', regra)).toBe(true);
    expect(await podeTerCertificado('console.comanda.com.br', regra)).toBe(true);
  });

  it('endereço que ninguém cadastrou não ganha certificado (senão qualquer um gastaria o limite do Let’s Encrypt)', async () => {
    expect(await podeTerCertificado('qualquer.comanda.com.br', regra)).toBe(false);
    expect(await podeTerCertificado('outro-site.com', regra)).toBe(false);
    expect(await podeTerCertificado('', regra)).toBe(false);
    expect(await podeTerCertificado('a'.repeat(300), regra)).toBe(false);
  });
});
