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

describe('Pagamento — Pix que expira ou chega com outro valor (antes do piloto, 26/11/2026)', () => {
  const gestor = { id: 'conta-1', nome: 'Ana Gestora' };

  function pixPendente(): Pagamento {
    const pg = Pagamento.criar('pedido-5', reais(64), 'Pix');
    pg.associarTransacao('MercadoPago', 'tx-5');
    return pg;
  }

  it('expira uma vez só, e só enquanto pendente', () => {
    const pg = pixPendente();
    expect(pg.expirar()).toBe(true);
    expect(pg.status).toBe('Expirado');
    expect(pg.expirar()).toBe(false);
    expect(() => pg.aprovar(agora)).toThrow(/Expirado/);
  });

  it('Pix já aprovado não expira', () => {
    const pg = pixPendente();
    pg.aprovar(agora);
    expect(pg.expirar()).toBe(false);
    expect(pg.status).toBe('Aprovado');
  });

  it('pago com outro valor fica divergente, com o valor que entrou, e não vai à cozinha sozinho', () => {
    const pg = pixPendente();
    expect(pg.marcarDivergente(reais(6.4), agora)).toBe(true);
    expect(pg.status).toBe('Divergente');
    expect(pg.valorRecebido?.centavos).toBe(640);
    expect(pg.marcarDivergente(reais(6.4), agora)).toBe(false);
    expect(pg.expirar()).toBe(false);
    expect(() => pg.aprovar(agora)).toThrow(/Divergente/);
  });

  it('só o divergente é liberado, e a liberação guarda quem liberou', () => {
    const pg = pixPendente();
    expect(() => pg.liberar(gestor, agora)).toThrow(/valor diferente/);
    pg.marcarDivergente(reais(60), agora);
    expect(pg.liberar(gestor, agora)).toBe(true);
    expect(pg.status).toBe('Aprovado');
    expect(pg.copiaDoEstado().liberadoPor).toEqual(gestor);
    expect(pg.copiaDoEstado().aprovadoEm).toEqual(agora);
    expect(pg.liberar(gestor, agora)).toBe(false);
  });

  it('dinheiro não expira nem fica divergente', () => {
    const pg = Pagamento.criar('pedido-6', reais(64), 'Dinheiro');
    expect(() => pg.expirar()).toThrow(/Pix/);
    expect(() => pg.marcarDivergente(reais(1), agora)).toThrow(/Pix/);
  });
});

describe('Pagamento — pedido cancelado pela loja, UC08 (27/11/2026)', () => {
  function pixPago(): Pagamento {
    const pg = Pagamento.criar('pedido-7', reais(64), 'Pix');
    pg.associarTransacao('MercadoPago', 'tx-7');
    pg.aprovar(agora);
    return pg;
  }

  it('sem dinheiro dentro, só deixa de valer; repetir não muda nada', () => {
    const pix = Pagamento.criar('pedido-8', reais(64), 'Pix');
    expect(pix.cancelar()).toBe(true);
    expect(pix.status).toBe('Cancelado');
    expect(pix.cancelar()).toBe(false);
    const dinheiro = Pagamento.criar('pedido-9', reais(64), 'Dinheiro');
    expect(dinheiro.cancelar()).toBe(true);
    expect(() => pixPago().cancelar()).toThrow(/dinheiro já entrou/);
  });

  it('estorno em dois passos: pedido ao gateway e confirmado; repetir não muda nada', () => {
    const pg = pixPago();
    expect(pg.pedirEstorno()).toBe(true);
    expect(pg.status).toBe('EstornoPedido');
    expect(pg.pedirEstorno()).toBe(false);
    expect(pg.confirmarEstorno(agora)).toBe(true);
    expect(pg.status).toBe('Estornado');
    expect(pg.copiaDoEstado().estornadoEm).toEqual(agora);
    expect(pg.confirmarEstorno(agora)).toBe(false);
  });

  it('o gateway recusou o estorno: a loja devolve à mão, com o motivo', () => {
    const pg = pixPago();
    pg.pedirEstorno();
    pg.devolverAMao('O Mercado Pago recusou o estorno: saldo insuficiente.');
    expect(pg.status).toBe('ADevolver');
    expect(pg.copiaDoEstado().motivoDevolucao).toBe('O Mercado Pago recusou o estorno: saldo insuficiente.');
  });

  it('Pix na chave da loja: devolver à mão ou compensar; não tem estorno pelo gateway', () => {
    const manual = Pagamento.criar('pedido-10', reais(49), 'PixManual', undefined, agora);
    expect(() => manual.pedirEstorno()).toThrow(/gateway/);
    expect(manual.devolverAMao('Devolver pela chave Pix do cliente.')).toBe(true);
    const outro = Pagamento.criar('pedido-11', reais(49), 'PixManual', undefined, agora);
    expect(outro.compensar()).toBe(true);
    expect(outro.status).toBe('Compensado');
  });

  it('compensar só com o dinheiro dentro; Pix divergente também pode ser estornado', () => {
    expect(() => Pagamento.criar('pedido-12', reais(64), 'Dinheiro').compensar()).toThrow(/dinheiro/);
    const divergente = Pagamento.criar('pedido-13', reais(64), 'Pix');
    divergente.associarTransacao('MercadoPago', 'tx-13');
    divergente.marcarDivergente(reais(6.4), agora);
    expect(divergente.pedirEstorno()).toBe(true);
  });

  it('pago depois de cancelado (o cliente pagou o Pix antigo): volta pelo estorno', () => {
    const pg = Pagamento.criar('pedido-14', reais(64), 'Pix');
    pg.associarTransacao('MercadoPago', 'tx-14');
    pg.cancelar();
    expect(pg.pagoDepoisDeCancelado()).toBe(true);
    expect(pg.status).toBe('EstornoPedido');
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
