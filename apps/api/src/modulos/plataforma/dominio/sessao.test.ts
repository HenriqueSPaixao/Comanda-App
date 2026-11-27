import { describe, expect, it } from 'vitest';
import { CodigoDeConexao } from './codigo-de-conexao';
import { Sessao } from './sessao';

const agora = new Date('2026-11-25T19:00:00-03:00');
const horas = (h: number) => new Date(agora.getTime() + h * 3_600_000);
const minutos = (m: number) => new Date(agora.getTime() + m * 60_000);
const ana = { tipo: 'Pessoa' as const, idConta: 'c1', nome: 'Ana', papel: 'Balcao' as const };
const forno = { tipo: 'Tablet' as const, idTablet: 't1', nome: 'Forno', papel: 'Cozinha' as const };

describe('Sessão (rodada 6)', () => {
  it('o token só existe no cookie; no banco fica o hash', () => {
    const { sessao, token } = Sessao.abrir('tenant', ana, agora);
    expect(token).toMatch(/^[\w-]{43}$/);
    expect(sessao.tokenHash).toBe(Sessao.hashDoToken(token));
    expect(sessao.tokenHash).not.toContain(token);
  });

  it('pessoa: vale 12 h desde o último uso, e no máximo 7 dias', () => {
    const { sessao } = Sessao.abrir('tenant', ana, agora);
    expect(sessao.valida(horas(11))).toBe(true);
    expect(sessao.valida(horas(13))).toBe(false);
    // Usada a cada 10 h, vai renovando, mas não passa de 7 dias.
    for (let h = 10; h <= 160; h += 10) expect(sessao.usar(horas(h)), `uso na hora ${h}`).toBe(true);
    expect(sessao.valida(horas(167))).toBe(true);
    expect(sessao.valida(horas(169))).toBe(false);
  });

  it('tablet da cozinha: vale 90 dias desde o último uso', () => {
    const { sessao } = Sessao.abrir('tenant', forno, agora);
    expect(sessao.valida(horas(24 * 89))).toBe(true);
    expect(sessao.valida(horas(24 * 91))).toBe(false);
  });

  it('renova no máximo a cada 5 minutos, para não gravar a cada requisição', () => {
    const { sessao } = Sessao.abrir('tenant', ana, agora);
    expect(sessao.usar(minutos(3))).toBe(false);
    expect(sessao.usar(minutos(6))).toBe(true);
    expect(sessao.usar(minutos(8))).toBe(false);
  });

  it('encerrada não vale mais (sair, desconectar o tablet, desativar a pessoa)', () => {
    const { sessao } = Sessao.abrir('tenant', ana, agora);
    sessao.encerrar(minutos(1));
    expect(sessao.valida(minutos(2))).toBe(false);
    expect(sessao.usar(minutos(10))).toBe(false);
  });
});

describe('Código para conectar o tablet da cozinha (rodada 6)', () => {
  it('6 dígitos, vale 10 minutos e uma vez só', () => {
    const c = CodigoDeConexao.gerar(agora);
    expect(c.codigo).toMatch(/^\d{6}$/);
    expect(c.tentar(c.codigo, minutos(11))).toBe(false);
    const outro = CodigoDeConexao.gerar(agora);
    expect(outro.tentar(outro.codigo, minutos(9))).toBe(true);
    expect(outro.tentar(outro.codigo, minutos(9))).toBe(false);
  });

  it('5 tentativas erradas invalidam o código (contra tentativa e erro)', () => {
    const c = CodigoDeConexao.gerar(agora);
    const errado = c.codigo === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i++) expect(c.tentar(errado, minutos(1))).toBe(false);
    expect(c.tentar(c.codigo, minutos(1))).toBe(false);
  });
});
