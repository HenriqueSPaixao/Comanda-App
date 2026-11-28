import { describe, expect, it } from 'vitest';
import type { VisaoDoPedido } from '../api';
import { avisoParaOCliente, destinoDoDinheiro, NOMES_DAS_DEVOLUCOES, textoDoCancelamento } from './cancelamento';

const pedido = (dados: Partial<VisaoDoPedido>): VisaoDoPedido => ({
  id: 'p',
  status: 'Cancelado',
  canal: 'Site',
  linhas: [],
  subtotalCentavos: 0,
  descontos: [],
  valorDosItensCentavos: 0,
  taxaEntregaCentavos: 0,
  totalCentavos: 6400,
  economiaCentavos: 0,
  faltaParaMinimoCentavos: 0,
  ...dados,
});
const pelaLoja = (extra: Partial<NonNullable<VisaoDoPedido['cancelamento']>> = {}) => ({
  cancelamento: { motivo: 'PelaLoja' as const, em: '2026-11-27T23:30:00.000Z', texto: 'Cliente desistiu', quem: 'Ana', ...extra },
});

describe('Cancelar pedido nas telas (UC08, 27/11/2026)', () => {
  it('o painel diz quem cancelou, quando e por quê', () => {
    expect(textoDoCancelamento(pedido(pelaLoja()), new Date('2026-11-27T23:59:00.000Z'))).toMatch(/^Cancelado por Ana às \d{2}:\d{2}: Cliente desistiu$/);
    expect(textoDoCancelamento(pedido({ cancelamento: { motivo: 'PixExpirado', em: '2026-11-27T23:30:00.000Z' } }))).toBe('Cancelado sozinho: o Pix expirou sem pagamento');
  });

  it('o destino do dinheiro, pela escolha da loja e pelo que o gateway respondeu', () => {
    expect(destinoDoDinheiro(pedido(pelaLoja()))).toBeUndefined();
    expect(destinoDoDinheiro(pedido({ ...pelaLoja({ devolucao: 'Estornar' }), situacaoDoPagamento: 'Estornado' }))).toEqual({ texto: 'Pix devolvido pelo estorno', alerta: false });
    expect(destinoDoDinheiro(pedido({ ...pelaLoja({ devolucao: 'Estornar' }), situacaoDoPagamento: 'EstornoPedido' }))).toEqual({ texto: 'Estorno pedido ao Mercado Pago', alerta: false });
    expect(destinoDoDinheiro(pedido({ ...pelaLoja({ devolucao: 'Estornar' }), situacaoDoPagamento: 'ADevolver', motivoDaDevolucao: 'O Mercado Pago recusou o estorno (cannot_refund_order). Devolva ao cliente à mão.' }))).toEqual({
      texto: 'Devolva R$ 64,00 à mão: O Mercado Pago recusou o estorno (cannot_refund_order). Devolva ao cliente à mão.',
      alerta: true,
    });
    expect(destinoDoDinheiro(pedido(pelaLoja({ devolucao: 'Compensar', compensacao: 'Brinde no próximo' })))).toEqual({ texto: 'Compensado: Brinde no próximo', alerta: false });
    expect(destinoDoDinheiro(pedido({ ...pelaLoja({ devolucao: 'DevolverAMao' }), situacaoDoPagamento: 'ADevolver', motivoDaDevolucao: 'Devolva ao cliente pela chave Pix dele.' }))).toEqual({
      texto: 'Devolva R$ 64,00 à mão: Devolva ao cliente pela chave Pix dele.',
      alerta: true,
    });
  });

  it('o cliente vê que a loja cancelou e o que acontece com o dinheiro, sem o motivo interno', () => {
    const semMotivo = (extra: Partial<NonNullable<VisaoDoPedido['cancelamento']>>) => pedido({ cancelamento: { motivo: 'PelaLoja', em: '2026-11-27T23:30:00.000Z', ...extra } });
    expect(avisoParaOCliente(semMotivo({}))).toBe('A loja cancelou este pedido.');
    expect(avisoParaOCliente(semMotivo({ devolucao: 'Estornar' }))).toBe('A loja cancelou este pedido. O Pix volta para a sua conta.');
    expect(avisoParaOCliente(semMotivo({ devolucao: 'DevolverAMao' }))).toBe('A loja cancelou este pedido e vai devolver o Pix.');
    expect(avisoParaOCliente(semMotivo({ devolucao: 'Compensar', compensacao: 'Brinde no próximo' }))).toBe('A loja cancelou este pedido. Combinado com você: Brinde no próximo.');
  });

  it('os nomes das escolhas, como o lojista lê', () => {
    expect(NOMES_DAS_DEVOLUCOES).toEqual({
      Estornar: 'Devolver pelo Mercado Pago (estorno)',
      DevolverAMao: 'Devolver à mão, pela chave Pix do cliente',
      Compensar: 'Compensar o cliente',
    });
  });
});
