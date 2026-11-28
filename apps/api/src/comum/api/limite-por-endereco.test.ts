import type { Request } from 'express';
import { describe, expect, it } from 'vitest';
import { ErroDeDominio } from '../dominio/erro-de-dominio';
import { ErroDeEntrada } from '../infra/erros';
import { LimitePorEndereco } from './limite-por-endereco';

const de = (ip: string) => ({ ip }) as Request;
const senhaErrada = () => Promise.reject(new ErroDeDominio('ACESSO_NEGADO', 'E-mail ou senha incorretos.'));

describe('LimitePorEndereco nas rotas de entrada (27/11/2026)', () => {
  it('20 erros do mesmo endereço na loja: o 21º pedido recebe 429, mesmo com a senha certa', async () => {
    const limite = new LimitePorEndereco();
    for (let i = 0; i < 20; i++) await expect(limite.proteger('loja', de('10.0.0.1'), senhaErrada)).rejects.toThrow(/incorretos/);
    await expect(limite.proteger('loja', de('10.0.0.1'), async () => 'entrou')).rejects.toMatchObject({ status: 429 });
    // Outro endereço e o console seguem livres.
    expect(await limite.proteger('loja', de('10.0.0.2'), async () => 'entrou')).toBe('entrou');
    expect(await limite.proteger('console', de('10.0.0.1'), async () => 'entrou')).toBe('entrou');
  });

  it('o console é mais rígido: 10 erros bloqueiam', async () => {
    const limite = new LimitePorEndereco();
    for (let i = 0; i < 10; i++) await expect(limite.proteger('console', de('10.0.0.3'), senhaErrada)).rejects.toThrow();
    await expect(limite.proteger('console', de('10.0.0.3'), async () => 'entrou')).rejects.toMatchObject({ status: 429 });
  });

  it('só senha ou código errado conta; campo faltando não', async () => {
    const limite = new LimitePorEndereco();
    const campoFaltando = () => Promise.reject(new ErroDeEntrada('email', 'Informe o e-mail.'));
    for (let i = 0; i < 30; i++) await expect(limite.proteger('loja', de('10.0.0.4'), campoFaltando)).rejects.toThrow();
    const codigoErrado = () => Promise.reject(new ErroDeDominio('CODIGO_INVALIDO', 'Esse código não vale.'));
    for (let i = 0; i < 19; i++) await expect(limite.proteger('loja', de('10.0.0.4'), codigoErrado)).rejects.toThrow();
    expect(await limite.proteger('loja', de('10.0.0.4'), async () => 'entrou')).toBe('entrou');
  });
});
