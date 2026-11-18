import type { ResumoParaEntrega } from '@comanda/contratos';
import { describe, expect, it } from 'vitest';
import { Quantia } from '../../../comum/dominio/quantia';
import { Entrega } from './entrega';
import { Entregador } from './entregador';

const reais = Quantia.deReais;
const agora = new Date('2026-11-20T20:30:00-03:00');
const marcos = Entregador.criar('Marcos', '(31) 97777-2222');

function resumo(forma: 'Pix' | 'Dinheiro'): ResumoParaEntrega {
  const r: ResumoParaEntrega = {
    idPedido: 'p-1038',
    idPagamento: 'pag-1038',
    numero: 1038,
    clienteNome: 'Pedro L.',
    clienteTelefone: '5531988881111',
    endereco: 'Av. Brasil, 455 · Funcionários',
    itens: '1x Sertaneja · 1x Guaraná 2 L',
    forma,
    valorACobrarCentavos: forma === 'Dinheiro' ? 8000 : 0,
  };
  if (forma === 'Dinheiro') r.trocoParaCentavos = 10000;
  return r;
}

describe('Entrega pelo link (UC17)', () => {
  it('guarda só o hash do token e acha a entrega por ele', () => {
    const { entrega, token } = Entrega.criar(resumo('Pix'), marcos, agora);
    expect(token).not.toBe(entrega.tokenHash);
    expect(Entrega.hashDoToken(token)).toBe(entrega.tokenHash);
    expect(entrega.tokenHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('link de rota é uma busca no Maps pelo endereço', () => {
    const { entrega } = Entrega.criar(resumo('Pix'), marcos, agora);
    expect(entrega.visao().linkRota).toContain('google.com/maps/search');
    expect(entrega.visao().linkRota).toContain(encodeURIComponent('Av. Brasil'));
  });

  it('Pix: sai, entrega e dá baixa como já pago (CO-06)', () => {
    const { entrega } = Entrega.criar(resumo('Pix'), marcos, agora);
    expect(entrega.iniciar(agora)).toBe(true);
    expect(entrega.iniciar(agora)).toBe(false);
    const baixa = entrega.concluir(Quantia.ZERO, Quantia.ZERO, agora);
    expect(baixa.tipoBaixa).toBe('JaPagoOnline');
    expect(entrega.visao().fechada).toBe(true);
  });

  it('dinheiro: troco tem de fechar a conta', () => {
    const { entrega } = Entrega.criar(resumo('Dinheiro'), marcos, agora);
    entrega.iniciar(agora);
    expect(() => entrega.concluir(reais(100), reais(10), agora)).toThrow(/não confere/);
    const baixa = entrega.concluir(reais(100), reais(20), agora);
    expect(baixa.tipoBaixa).toBe('RecebidoDinheiro');
    expect(baixa.troco.centavos).toBe(2000);
  });

  it('não conclui sem ter saído (exceção do CO-06)', () => {
    const { entrega } = Entrega.criar(resumo('Pix'), marcos, agora);
    expect(() => entrega.concluir(Quantia.ZERO, Quantia.ZERO, agora)).toThrow(/Saí para entrega/);
  });

  it('insucesso exige motivo, não cria baixa e fecha o link', () => {
    const { entrega } = Entrega.criar(resumo('Dinheiro'), marcos, agora);
    entrega.iniciar(agora);
    expect(() => entrega.registrarInsucesso('  ', agora)).toThrow(/motivo/);
    entrega.registrarInsucesso('Cliente ausente', agora);
    expect(entrega.baixa).toBeUndefined();
    expect(entrega.visao().resultado).toBe('Insucesso');
    expect(() => entrega.iniciar(agora)).toThrow(/fechada/);
  });
});
