import { describe, expect, it } from 'vitest';
import type { EntregaDoFechamento, PedidoDoFechamento, SituacaoDoPagamento } from '../../../comum/fachadas';
import { montarFechamento } from './fechamento';

const DIA = '2026-11-27';
let seq = 0;
function pedido(dados: Partial<PedidoDoFechamento>): PedidoDoFechamento {
  seq++;
  return {
    idPedido: `p${seq}`,
    numero: seq,
    dia: DIA,
    confirmadoEm: `2026-11-27T1${seq % 10}:00:00.000Z`,
    status: 'Entregue',
    tipo: 'Entrega',
    canal: 'Site',
    forma: 'Pix',
    totalCentavos: 5000,
    taxaCobradaCentavos: 0,
    taxaDoBairroCentavos: 0,
    descontosCentavos: 0,
    idPagamento: `pag${seq}`,
    ...dados,
  };
}
const marcos = { id: 'e-marcos', nome: 'Marcos', telefone: '5531977772222' };
const joana = { id: 'e-joana', nome: 'Joana', telefone: '5531966663333' };

function diaDaForneria() {
  seq = 0;
  const p1 = pedido({ forma: 'Pix', totalCentavos: 6400, taxaCobradaCentavos: 600, taxaDoBairroCentavos: 600, descontosCentavos: 300 });
  // Entrega grátis para o cliente: o entregador ganha a taxa do bairro mesmo assim.
  const p2 = pedido({ forma: 'Dinheiro', totalCentavos: 5200, taxaDoBairroCentavos: 800, descontosCentavos: 800 });
  const p3 = pedido({ forma: 'CartaoNaEntrega', modalidadeDoCartao: 'Debito', tipo: 'Retirada', canal: 'Balcão', totalCentavos: 4600 });
  const p4 = pedido({ forma: 'Dinheiro', tipo: 'Retirada', canal: 'Balcão', totalCentavos: 3000 });
  const p5 = pedido({ forma: 'Pix', status: 'EmProducao', totalCentavos: 5000 });
  const p6 = pedido({ forma: 'Pix', status: 'Cancelado', totalCentavos: 7000, cancelamento: { motivo: 'PelaLoja', texto: 'Cliente desistiu', quem: 'Ana', devolucao: 'Estornar' } });
  const p7 = pedido({ forma: 'PixManual', status: 'Cancelado', canal: 'Telefone', totalCentavos: 4900, cancelamento: { motivo: 'PelaLoja', texto: 'Sabor errado', quem: 'Bia', devolucao: 'Compensar', compensacao: 'Brinde no próximo' } });
  const p8 = pedido({ forma: 'Dinheiro', status: 'Cancelado', totalCentavos: 3800, cancelamento: { motivo: 'PelaLoja', texto: 'Pedido duplicado', quem: 'Ana' } });
  const p9 = pedido({ forma: 'Pix', status: 'Cancelado', totalCentavos: 5000, cancelamento: { motivo: 'PixExpirado' } });
  const p10 = pedido({ forma: 'Pix', status: 'AguardandoPagamento', totalCentavos: 5000 });
  // Confirmado ontem, entregue hoje: entra no acerto, não nas vendas de hoje.
  const p11 = pedido({ dia: '2026-11-26', forma: 'Dinheiro', totalCentavos: 4000, taxaDoBairroCentavos: 500 });
  const pedidos = [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11];

  const entregas: EntregaDoFechamento[] = [
    { idPedido: p1.idPedido, numero: 1, entregador: marcos, tipoBaixa: 'JaPagoOnline', valorRecebidoCentavos: 0, trocoCentavos: 0 },
    { idPedido: p2.idPedido, numero: 2, entregador: marcos, tipoBaixa: 'RecebidoDinheiro', valorRecebidoCentavos: 10000, trocoCentavos: 4800 },
    { idPedido: p11.idPedido, numero: 11, entregador: joana, tipoBaixa: 'RecebidoDinheiro', valorRecebidoCentavos: 4000, trocoCentavos: 0 },
  ];
  const pagamentos: SituacaoDoPagamento[] = [
    { idPagamento: 'pag6', status: 'Estornado', valorCentavos: 7000 },
    { idPagamento: 'pag7', status: 'Compensado', valorCentavos: 4900 },
    { idPagamento: 'pag8', status: 'Cancelado', valorCentavos: 3800 },
  ];
  return { pedidos, entregas, pagamentos };
}

describe('Fechamento do dia (RF-52, 27/11/2026)', () => {
  it('vendas do dia: só os pedidos confirmados hoje que valem (sem cancelados nem Pix ainda não pago)', () => {
    const { pedidos, entregas, pagamentos } = diaDaForneria();
    const f = montarFechamento(DIA, pedidos, entregas, pagamentos);
    expect(f.vendas).toEqual({ pedidos: 5, totalCentavos: 24200, taxasDeEntregaCentavos: 600, descontosCentavos: 1100, ticketMedioCentavos: 4840 });
    expect(f.porForma).toEqual([
      { forma: 'Pix', nome: 'Pix pelo app', pedidos: 2, totalCentavos: 11400 },
      { forma: 'Dinheiro', nome: 'Dinheiro', pedidos: 2, totalCentavos: 8200 },
      { forma: 'Debito', nome: 'Cartão de débito', pedidos: 1, totalCentavos: 4600 },
    ]);
    expect(f.porCanal).toEqual([
      { canal: 'Site', pedidos: 3, totalCentavos: 16600 },
      { canal: 'Balcão', pedidos: 2, totalCentavos: 7600 },
    ]);
    expect(f.emAberto).toEqual({ pedidos: 1, totalCentavos: 5000 });
    expect(f.esperandoPix).toBe(1);
    expect(f.pixExpirados).toBe(1);
  });

  it('cancelados pela loja, com o motivo, quem cancelou e o que aconteceu com o dinheiro', () => {
    const { pedidos, entregas, pagamentos } = diaDaForneria();
    const f = montarFechamento(DIA, pedidos, entregas, pagamentos);
    expect(f.cancelados.map((c) => [c.numero, c.motivo, c.quem, c.dinheiro])).toEqual([
      [6, 'Cliente desistiu', 'Ana', 'Pix devolvido pelo estorno'],
      [7, 'Sabor errado', 'Bia', 'Compensado: Brinde no próximo'],
      [8, 'Pedido duplicado', 'Ana', 'Sem cobrança'],
    ]);
  });

  it('acerto: o entregador fica com a taxa do bairro de cada corrida e acerta o dinheiro que recebeu', () => {
    const { pedidos, entregas, pagamentos } = diaDaForneria();
    const f = montarFechamento(DIA, pedidos, entregas, pagamentos);
    expect(f.entregadores).toEqual([
      { nome: 'Joana', telefone: '5531966663333', entregas: 1, taxasCentavos: 500, dinheiroCentavos: 4000, cartaoCentavos: 0, saldoCentavos: 3500 },
      { nome: 'Marcos', telefone: '5531977772222', entregas: 2, taxasCentavos: 1400, dinheiroCentavos: 5200, cartaoCentavos: 0, saldoCentavos: 3800 },
    ]);
    expect(f.caixa).toEqual({ dinheiroNoBalcaoCentavos: 3000, dinheiroDosEntregadoresCentavos: 9200, taxasAPagarCentavos: 1900, aDevolverCentavos: 0 });
  });

  it('estorno recusado ou Pix na chave: o valor a devolver aparece no caixa e no cancelado', () => {
    seq = 0;
    const p = pedido({ forma: 'Pix', status: 'Cancelado', totalCentavos: 7000, cancelamento: { motivo: 'PelaLoja', texto: 'Cliente desistiu', quem: 'Ana', devolucao: 'Estornar' } });
    const f = montarFechamento(DIA, [p], [], [
      { idPagamento: 'pag1', status: 'ADevolver', valorCentavos: 7000, motivoDevolucao: 'O Mercado Pago recusou o estorno (cannot_refund_order). Devolva ao cliente à mão.' },
    ]);
    expect(f.cancelados[0]?.dinheiro).toBe('A devolver à mão: O Mercado Pago recusou o estorno (cannot_refund_order). Devolva ao cliente à mão.');
    expect(f.caixa.aDevolverCentavos).toBe(7000);
  });

  it('dia sem pedidos não divide por zero', () => {
    const f = montarFechamento(DIA, [], [], []);
    expect(f.vendas).toEqual({ pedidos: 0, totalCentavos: 0, taxasDeEntregaCentavos: 0, descontosCentavos: 0, ticketMedioCentavos: 0 });
    expect(f.entregadores).toEqual([]);
  });
});
