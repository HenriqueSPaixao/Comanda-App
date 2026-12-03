import { describe, expect, it } from 'vitest';
import { LIMITE_DO_TEXTO, novaLinha } from './registro-de-acao';

const ANA = { tipo: 'Pessoa' as const, id: '01a00000-0000-7000-8000-000000000001', nome: 'Ana', papel: 'Balcao' as const };

describe('Registro de quem fez o quê (RF-74, 01/12/2026)', () => {
  it('a linha guarda quem, a ação, o texto, o pedido e o dia na loja', () => {
    // 23h30 em São Paulo ainda é o dia 1º, embora já seja dia 2 em UTC.
    const agora = new Date('2026-12-02T02:30:00.000Z');
    const alvo = { tipo: 'Pedido' as const, id: '01a00000-0000-7000-8000-000000000099' };
    const linha = novaLinha({ quem: ANA, acao: 'pedido.cancelar', texto: 'cancelou o pedido nº 12: Cliente desistiu', alvo }, agora);
    expect(linha).toMatchObject({ em: agora, dia: '2026-12-01', quem: ANA, acao: 'pedido.cancelar', texto: 'cancelou o pedido nº 12: Cliente desistiu', alvo });
    expect(linha.id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('o texto vem numa linha só, sem espaços sobrando, e o longo é cortado com reticências', () => {
    const agora = new Date('2026-12-01T20:00:00.000Z');
    expect(novaLinha({ quem: ANA, acao: 'fila', texto: '  mudou   o tempo\n do pedido nº 3 ' }, agora).texto).toBe('mudou o tempo do pedido nº 3');
    const longo = novaLinha({ quem: ANA, acao: 'pedido.cancelar', texto: `cancelou o pedido nº 4: ${'x'.repeat(400)}` }, agora).texto;
    expect(longo).toHaveLength(LIMITE_DO_TEXTO);
    expect(longo.endsWith('…')).toBe(true);
  });

  it('ação sem texto não entra', () => {
    expect(() => novaLinha({ quem: ANA, acao: 'fila', texto: '   ' }, new Date())).toThrow(/texto/);
  });

  it('o nome de quem fez fica como era, mesmo que a pessoa mude depois', () => {
    const quem = { ...ANA };
    const linha = novaLinha({ quem, acao: 'fila', texto: 'subiu o pedido nº 3 na fila da cozinha' }, new Date());
    quem.nome = 'Ana Paula';
    expect(linha.quem.nome).toBe('Ana');
  });
});
