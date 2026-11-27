import { describe, expect, it } from 'vitest';
import type { VisaoDoPedido } from '../api';
import { mostraEstimativa, pagamentoNaFila, retiradaNoBalcao, situacaoParaOCliente } from './situacao-do-pedido';

const pedido = (dados: Partial<VisaoDoPedido>): VisaoDoPedido => ({
  id: 'p',
  status: 'EmProducao',
  canal: 'Site',
  linhas: [],
  subtotalCentavos: 0,
  descontos: [],
  valorDosItensCentavos: 0,
  taxaEntregaCentavos: 0,
  totalCentavos: 4600,
  economiaCentavos: 0,
  faltaParaMinimoCentavos: 0,
  ...dados,
});

describe('Situação do pedido nas telas (regressões de 20 a 24/11/2026)', () => {
  it('a estimativa de preparo some quando o pedido já está pronto ou retirado', () => {
    // O cliente via "Pronto para retirar" e, embaixo, "Fica pronto em cerca de 40 min".
    expect(mostraEstimativa(pedido({ status: 'AguardandoPagamento' }))).toBe(true);
    expect(mostraEstimativa(pedido({ status: 'EmProducao' }))).toBe(true);
    expect(mostraEstimativa(pedido({ status: 'Pronto' }))).toBe(false);
    expect(mostraEstimativa(pedido({ status: 'Entregue' }))).toBe(false);
  });

  it('o cliente vê "Pronto para retirar", "Pronto, esperando o entregador" e "Retirado"', () => {
    expect(situacaoParaOCliente(pedido({ status: 'EmProducao' })).texto).toBe('Em preparo');
    expect(situacaoParaOCliente(pedido({ status: 'Pronto', tipo: 'Retirada' })).texto).toBe('Pronto para retirar');
    expect(situacaoParaOCliente(pedido({ status: 'Pronto', tipo: 'Entrega' })).texto).toBe('Pronto, esperando o entregador');
    expect(situacaoParaOCliente(pedido({ status: 'Entregue', tipo: 'Retirada' })).texto).toBe('Retirado');
    expect(situacaoParaOCliente(pedido({ status: 'Entregue', tipo: 'Entrega' })).texto).toBe('Entregue');
  });

  it('a fila mostra a situação do pagamento sem consultar o módulo de Pagamentos', () => {
    // A fila mostrava "Dinheiro · —".
    expect(pagamentoNaFila(pedido({ forma: 'Dinheiro', trocoParaCentavos: 10000 }))).toBe('Dinheiro · a receber · troco para R$ 100,00');
    expect(pagamentoNaFila(pedido({ forma: 'Dinheiro', status: 'Entregue' }))).toBe('Dinheiro · recebido');
    expect(pagamentoNaFila(pedido({ forma: 'Pix', status: 'AguardandoPagamento' }))).toBe('Pix · esperando o pagamento');
    expect(pagamentoNaFila(pedido({ forma: 'Pix', status: 'Pronto' }))).toBe('Pix · pago');
  });

  it('formas do balcão (UC06): Pix na chave da loja e cartão na entrega', () => {
    expect(pagamentoNaFila(pedido({ forma: 'PixManual' }))).toBe('Pix na chave da loja · pago');
    expect(pagamentoNaFila(pedido({ forma: 'CartaoNaEntrega', modalidadeDoCartao: 'Credito' }))).toBe('Cartão de crédito · a receber');
    expect(pagamentoNaFila(pedido({ forma: 'CartaoNaEntrega', modalidadeDoCartao: 'Debito', status: 'Entregue' }))).toBe('Cartão de débito · recebido');
  });
});

describe('Retirada no balcão (regressão de 25/11/2026)', () => {
  it('cartão e Pix na chave da loja não aparecem como "Pago pelo Pix"', () => {
    // A retirada no cartão mostrava "Pago pelo Pix: é só entregar", e o cartão ainda não foi passado.
    expect(retiradaNoBalcao(pedido({ forma: 'CartaoNaEntrega', modalidadeDoCartao: 'Debito' }))).toBe('Passe R$ 46,00 no débito e entregue.');
    expect(retiradaNoBalcao(pedido({ forma: 'CartaoNaEntrega', modalidadeDoCartao: 'Credito' }))).toBe('Passe R$ 46,00 no crédito e entregue.');
    expect(retiradaNoBalcao(pedido({ forma: 'PixManual' }))).toBe('Já pago na chave da loja: é só entregar.');
    expect(retiradaNoBalcao(pedido({ forma: 'Pix' }))).toBe('Pago pelo Pix: é só entregar.');
    // No dinheiro, a tela pede o valor recebido e calcula o troco.
    expect(retiradaNoBalcao(pedido({ forma: 'Dinheiro' }))).toBeUndefined();
  });
});
