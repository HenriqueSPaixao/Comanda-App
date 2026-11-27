import { afterEach, describe, expect, it, vi } from 'vitest';
import { ErroDaApi, api } from './api';

const responder = (corpo: string, status = 200) => vi.stubGlobal('fetch', vi.fn(async () => new Response(corpo, { status })));

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Chamadas à API (regressão de 25/11/2026)', () => {
  it('cliente novo: a API responde 200 sem corpo, e a busca devolve nulo', async () => {
    // O NestJS manda o `null` do controlador como corpo vazio; o json() quebrava, e o
    // balcão não via "Cliente novo.".
    responder('');
    await expect(api.buscarCliente('(31) 90000-1111')).resolves.toBeNull();
  });

  it('cliente conhecido: devolve o nome e o endereço', async () => {
    responder(JSON.stringify({ nome: 'Ana', telefone: '5531900001111' }));
    await expect(api.buscarCliente('31900001111')).resolves.toMatchObject({ nome: 'Ana' });
  });

  it('erro da API vira ErroDaApi com a mensagem e o código', async () => {
    responder(JSON.stringify({ codigo: 'TELEFONE_INVALIDO', mensagem: 'Telefone inválido. Informe DDD e número.' }), 400);
    const erro = await api.buscarCliente('123').catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(ErroDaApi);
    expect(erro).toMatchObject({ codigo: 'TELEFONE_INVALIDO', message: 'Telefone inválido. Informe DDD e número.' });
  });
});
