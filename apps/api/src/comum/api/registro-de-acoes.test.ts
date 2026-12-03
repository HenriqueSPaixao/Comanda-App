import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { type Observable, lastValueFrom, of, throwError } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { executarNoTenant } from '../infra/contexto-do-tenant';
import { Exige } from './guarda-de-acesso';
import {
  type EntradaDoRegistro,
  InterceptadorDoRegistro,
  NaoRegistra,
  Registra,
  doPedido,
  emReais,
  horaNaLoja,
  nomeDoPapel,
  oPedido,
  osPedidos,
  registroDaRota,
} from './registro-de-acoes';

class Rotas {
  @Exige('pedido.cancelar')
  @Registra<{ id: string; numero: number }>(({ resposta, corpo }) => ({
    texto: `cancelou o pedido nº ${resposta.numero}: ${String(corpo.motivo)}`,
    alvo: doPedido(resposta.id),
  }))
  cancelar() {}

  @Exige('loja')
  @Registra(({ params }) => `mudou o bairro ${params.id}`)
  bairro() {}

  @Exige('cardapio')
  @Registra(() => undefined)
  nadaMudou() {}

  @Exige('cozinha.operar')
  @NaoRegistra('os tempos já ficam na comanda')
  avancar() {}

  @Exige('fila')
  semMarca() {}
}

const ANA = { tipo: 'Pessoa' as const, id: 'conta-ana', nome: 'Ana', papel: 'Balcao' as const };
const LOJA = { idTenant: '01a00000-0000-7000-8000-0000000000aa', nome: 'Forneria', dominio: 'forneria.localhost' };

function montar(registrar: (e: EntradaDoRegistro) => Promise<void> = async () => {}) {
  const registradas: EntradaDoRegistro[] = [];
  const interceptador = new InterceptadorDoRegistro(new Reflector(), {
    registrar: async (e) => {
      await registrar(e);
      registradas.push(e);
    },
  });
  const chamar = (handler: () => void, req: object, resposta: () => Observable<unknown>) =>
    executarNoTenant(LOJA, () =>
      lastValueFrom(
        interceptador.intercept(
          {
            getType: () => 'http',
            getHandler: () => handler,
            getClass: () => Rotas,
            switchToHttp: () => ({ getRequest: () => req }),
          } as unknown as ExecutionContext,
          { handle: resposta },
        ),
      ),
    );
  return { registradas, chamar };
}

describe('Registro de quem fez o quê nas rotas (RF-74, 01/12/2026)', () => {
  it('depois que a rota deu certo, grava quem, a ação, a frase e o pedido; a resposta segue igual', async () => {
    const { registradas, chamar } = montar();
    const req = { quem: ANA, params: { id: 'p1' }, body: { motivo: 'Cliente desistiu' } };
    const resposta = await chamar(Rotas.prototype.cancelar, req, () => of({ id: 'p1', numero: 12 }));
    expect(resposta).toEqual({ id: 'p1', numero: 12 });
    expect(registradas).toEqual([
      { quem: ANA, acao: 'pedido.cancelar', texto: 'cancelou o pedido nº 12: Cliente desistiu', alvo: { tipo: 'Pedido', id: 'p1' } },
    ]);
  });

  it('a frase pode usar o caminho; corpo que não é objeto (a foto) chega vazio', async () => {
    const { registradas, chamar } = montar();
    await chamar(Rotas.prototype.bairro, { quem: ANA, params: { id: 'Centro' }, body: Buffer.from('x') }, () => of(undefined));
    expect(registradas.map((e) => e.texto)).toEqual(['mudou o bairro Centro']);
  });

  it('a rota que falhou não entra no registro, e o erro segue para quem chamou', async () => {
    const { registradas, chamar } = montar();
    await expect(chamar(Rotas.prototype.cancelar, { quem: ANA, params: {}, body: {} }, () => throwError(() => new Error('já saiu')))).rejects.toThrow(
      'já saiu',
    );
    expect(registradas).toEqual([]);
  });

  it('não registra sem a marca, com @NaoRegistra, sem frase ou sem sessão', async () => {
    const { registradas, chamar } = montar();
    await chamar(Rotas.prototype.semMarca, { quem: ANA }, () => of(1));
    await chamar(Rotas.prototype.avancar, { quem: ANA }, () => of(1));
    await chamar(Rotas.prototype.nadaMudou, { quem: ANA }, () => of(1));
    await chamar(Rotas.prototype.cancelar, { params: {}, body: {} }, () => of({ id: 'p1', numero: 1 }));
    expect(registradas).toEqual([]);
  });

  it('se gravar o registro falhar, a ação já valeu: a resposta sai normalmente', async () => {
    const { chamar } = montar(async () => {
      throw new Error('banco fora');
    });
    await expect(chamar(Rotas.prototype.bairro, { quem: ANA, params: { id: 'x' }, body: {} }, () => of('ok'))).resolves.toBe('ok');
  });

  it('o teste de cobertura sabe quem registra, quem não registra e quem esqueceu', () => {
    expect(registroDaRota(Rotas.prototype.cancelar)).toBe(true);
    expect(registroDaRota(Rotas.prototype.avancar)).toBe(false);
    expect(registroDaRota(Rotas.prototype.semMarca)).toBeUndefined();
  });

  it('as peças das frases: reais, pedidos, hora da loja e papel', () => {
    expect(emReais(123450)).toBe('R$ 1.234,50');
    expect(oPedido(12)).toBe('o pedido nº 12');
    expect(oPedido(undefined)).toBe('um pedido');
    expect(osPedidos([12])).toBe('o pedido nº 12');
    expect(osPedidos([12, 13, 14])).toBe('os pedidos nº 12, 13 e 14');
    expect(horaNaLoja('2026-12-02T00:30:00.000Z')).toBe('21:30');
    expect(nomeDoPapel('Balcao')).toBe('Balcão');
  });
});
