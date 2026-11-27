import { describe, expect, it } from 'vitest';
import type { VisaoDoPedido } from '../api';
import { type Rascunho, pendenciasDoLancamento, totaisDaSacola } from './lancamento';

const pedido = (dados: Partial<VisaoDoPedido> = {}): VisaoDoPedido => ({
  id: 'p',
  status: 'EmMontagem',
  canal: 'Telefone',
  linhas: [{ id: 'l', quantidade: 1, nome: 'Calabresa', opcoes: [], precoUnitarioCentavos: 4900, subtotalCentavos: 4900 }],
  subtotalCentavos: 4900,
  descontos: [],
  valorDosItensCentavos: 4900,
  taxaEntregaCentavos: 0,
  totalCentavos: 4900,
  economiaCentavos: 0,
  faltaParaMinimoCentavos: 0,
  ...dados,
});

const rascunho = (dados: Partial<Rascunho> = {}): Rascunho => ({
  telefone: '(31) 98888-7777',
  nome: 'Dona Maria',
  tipo: 'Retirada',
  bairro: '',
  logradouro: '',
  numero: '',
  forma: 'Dinheiro',
  ...dados,
});

describe('Totais da sacola e do balcão (taxa, entrega grátis e economia)', () => {
  it('retirada não paga taxa; entrega paga a taxa do bairro', () => {
    expect(totaisDaSacola(pedido(), 'Retirada', 600)).toMatchObject({ taxaCentavos: 0, totalCentavos: 4900 });
    expect(totaisDaSacola(pedido(), 'Entrega', 600)).toMatchObject({ taxaCentavos: 600, totalCentavos: 5500 });
  });

  it('entrega grátis quando os itens, já com desconto, chegam ao valor', () => {
    const comFrete = pedido({ valorDosItensCentavos: 10_000, totalCentavos: 10_000, entregaGratis: { nome: 'Frete', aPartirDeCentavos: 8000 } });
    expect(totaisDaSacola(comFrete, 'Entrega', 600)).toMatchObject({ taxaCentavos: 0, ganhouFrete: true, totalCentavos: 10_000, economiaCentavos: 600 });
    const semFrete = pedido({ entregaGratis: { nome: 'Frete', aPartirDeCentavos: 8000 } });
    expect(totaisDaSacola(semFrete, 'Entrega', 600)).toMatchObject({ taxaCentavos: 600, faltaParaFreteCentavos: 3100 });
  });

  it('a economia soma o preço riscado das linhas e os descontos', () => {
    const promo = pedido({
      linhas: [{ id: 'l', quantidade: 2, nome: 'Calabresa', opcoes: [], precoUnitarioCentavos: 3900, subtotalCentavos: 7800, precoSemPromocaoCentavos: 4900 }],
      descontos: [{ nome: '2ª pizza', valorCentavos: 1950 }],
    });
    expect(totaisDaSacola(promo, 'Retirada', 0).economiaCentavos).toBe(2000 + 1950);
  });
});

describe('Lançamento manual (UC06): o que falta antes de lançar', () => {
  it('pede telefone com DDD, nome e pelo menos um item', () => {
    expect(pendenciasDoLancamento(rascunho({ telefone: '9888', nome: ' ' }), pedido({ linhas: [] }))).toEqual([
      'o telefone com DDD',
      'o nome do cliente',
      'pelo menos um item',
    ]);
  });

  it('na entrega, pede bairro, rua e número', () => {
    expect(pendenciasDoLancamento(rascunho({ tipo: 'Entrega' }), pedido())).toEqual(['o bairro', 'a rua e o número']);
  });

  it('no cartão, pede crédito ou débito; no Pix já pago, a conferência do comprovante', () => {
    expect(pendenciasDoLancamento(rascunho({ forma: 'CartaoNaEntrega' }), pedido())).toEqual(['crédito ou débito']);
    expect(pendenciasDoLancamento(rascunho({ forma: 'PixManual' }), pedido())).toEqual(['a conferência do comprovante do Pix']);
    expect(pendenciasDoLancamento(rascunho({ forma: 'PixManual', comprovanteConferido: true }), pedido())).toEqual([]);
  });

  it('sem forma de pagamento escolhida, pede a forma', () => {
    const { forma: _, ...semForma } = rascunho();
    expect(pendenciasDoLancamento(semForma, pedido())).toEqual(['a forma de pagamento']);
  });
});
