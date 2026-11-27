import { describe, expect, it } from 'vitest';
import { Quantia } from '../../../comum/dominio/quantia';
import { Pagamento } from './pagamento';

const reais = Quantia.deReais;
const agora = new Date('2026-11-20T20:10:00-03:00');

describe('Pagamento — Pix (UC04, CO-03)', () => {
  it('nasce pendente e é aprovado uma vez só (webhook idempotente)', () => {
    const pg = Pagamento.criar('pedido-1', reais(64), 'Pix');
    pg.associarTransacao('MercadoPago', 'tx-123');
    expect(pg.status).toBe('Pendente');
    expect(pg.aprovar(agora)).toBe(true);
    expect(pg.aprovar(agora)).toBe(false);
    expect(pg.status).toBe('Aprovado');
  });

  it('não troca a transação depois de associada', () => {
    const pg = Pagamento.criar('pedido-1', reais(64), 'Pix');
    pg.associarTransacao('MercadoPago', 'tx-123');
    expect(() => pg.associarTransacao('MercadoPago', 'tx-999')).toThrow(/outra transação/);
  });

  it('dinheiro não é aprovado pelo gateway', () => {
    const pg = Pagamento.criar('pedido-2', reais(64), 'Dinheiro');
    expect(() => pg.aprovar(agora)).toThrow(/Pix/);
  });
});

describe('Pagamento — dinheiro (UC17, CO-06)', () => {
  it('nasce pendente de recebimento e fecha na baixa', () => {
    const pg = Pagamento.criar('pedido-2', reais(64), 'Dinheiro', reais(100));
    expect(pg.status).toBe('PendenteRecebimento');
    expect(pg.registrarRecebimento(reais(100), reais(36), agora)).toBe(true);
    expect(pg.registrarRecebimento(reais(100), reais(36), agora)).toBe(false);
    expect(pg.status).toBe('Recebido');
  });

  it('troco que não fecha a conta é recusado', () => {
    const pg = Pagamento.criar('pedido-2', reais(64), 'Dinheiro');
    expect(() => pg.registrarRecebimento(reais(100), reais(30), agora)).toThrow(/não confere/);
  });

  it('valor recebido menor que o pedido é recusado', () => {
    const pg = Pagamento.criar('pedido-2', reais(64), 'Dinheiro');
    expect(() => pg.registrarRecebimento(reais(50), Quantia.ZERO, agora)).toThrow(/menor/);
  });
});

describe('Pagamento — lançamento manual (UC06, RF-42, RF-84)', () => {
  it('Pix já pago na chave da loja nasce aprovado: o balcão conferiu o comprovante', () => {
    const pg = Pagamento.criar('pedido-3', reais(49), 'PixManual', undefined, agora);
    expect(pg.status).toBe('Aprovado');
    expect(pg.comoCobranca().status).toBe('Aprovado');
    expect(() => pg.aprovar(agora)).toThrow(/Pix/);
  });

  it('cartão na entrega é recebido pelo valor exato, sem troco', () => {
    const pg = Pagamento.criar('pedido-4', reais(49), 'CartaoNaEntrega');
    expect(pg.status).toBe('PendenteRecebimento');
    expect(() => pg.registrarRecebimento(reais(50), reais(1), agora)).toThrow(/cartão/);
    expect(pg.registrarRecebimento(reais(49), Quantia.ZERO, agora)).toBe(true);
    expect(pg.status).toBe('Recebido');
  });
});
