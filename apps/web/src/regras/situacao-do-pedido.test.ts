import { describe, expect, it } from 'vitest';
import type { VisaoDoPedido } from '../api';
import { avisoDoPixDivergente, mostraEstimativa, ondeEntrega, pagamentoNaFila, retiradaNoBalcao, situacaoParaOCliente } from './situacao-do-pedido';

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

describe('Pix expirado e Pix com outro valor (antes do piloto, 26/11/2026)', () => {
  const expirado = pedido({ status: 'Cancelado', forma: 'Pix', cancelamento: { motivo: 'PixExpirado', em: '2026-11-26T23:40:00.000Z' } });
  const divergente = pedido({
    status: 'AguardandoPagamento',
    forma: 'Pix',
    totalCentavos: 6400,
    pixDivergente: { valorPagoCentavos: 640, em: '2026-11-26T23:20:00.000Z' },
  });

  it('o cliente vê que o Pix expirou, e a fila também', () => {
    expect(situacaoParaOCliente(expirado)).toEqual({ texto: 'Pix expirado', tom: 'forte' });
    expect(pagamentoNaFila(expirado)).toBe('Pix · expirou sem pagamento');
    expect(situacaoParaOCliente(pedido({ status: 'Cancelado' })).texto).toBe('Cancelado');
  });

  it('Pix com outro valor: a fila avisa, com o que entrou e o que devia entrar', () => {
    expect(situacaoParaOCliente(divergente)).toEqual({ texto: 'Pagamento em conferência', tom: 'destaque' });
    expect(pagamentoNaFila(divergente)).toBe('Pix · valor diferente, conferir');
    expect(avisoDoPixDivergente(divergente)).toBe(
      'Pix pago com valor diferente: entrou R$ 6,40, e o pedido é de R$ 64,00. Confira no Mercado Pago antes de liberar.',
    );
    expect(avisoDoPixDivergente(pedido({ status: 'AguardandoPagamento', forma: 'Pix' }))).toBeUndefined();
  });
});

describe('Link do pedido terminado (27/11/2026)', () => {
  it('a linha da entrega mostra a rua enquanto o pedido anda e só o bairro depois', () => {
    const rua = { logradouro: 'Rua das Flores', numero: '120', complemento: 'ap. 2', bairro: 'Centro' };
    expect(ondeEntrega(pedido({ tipo: 'Entrega', endereco: rua }))).toBe('Entrega em Rua das Flores, 120, ap. 2 · Centro.');
    expect(ondeEntrega(pedido({ tipo: 'Entrega', dadosOcultos: { bairro: 'Centro' } }))).toBe('Entrega no bairro Centro.');
    expect(ondeEntrega(pedido({ tipo: 'Retirada', dadosOcultos: {} }))).toBe('Retirada no balcão da loja.');
  });
});
