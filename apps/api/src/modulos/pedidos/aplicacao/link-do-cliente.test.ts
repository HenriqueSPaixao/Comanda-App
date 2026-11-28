import { describe, expect, it } from 'vitest';
import type { VisaoDoPedido } from './controlador-de-pedidos';
import { paraOLinkDoCliente, telefoneMascarado } from './link-do-cliente';

const confirmado = new Date('2026-11-27T20:00:00-03:00');
const horas = (h: number) => new Date(confirmado.getTime() + h * 3_600_000);

const visao = (dados: Partial<VisaoDoPedido>): VisaoDoPedido => ({
  id: 'p',
  status: 'EmProducao',
  canal: 'Site',
  linhas: [],
  subtotalCentavos: 5800,
  descontos: [],
  valorDosItensCentavos: 5800,
  taxaEntregaCentavos: 600,
  totalCentavos: 6400,
  economiaCentavos: 0,
  faltaParaMinimoCentavos: 0,
  confirmadoEm: confirmado.toISOString(),
  tipo: 'Entrega',
  cliente: { nome: 'Carla Menezes', telefone: '5531999994321' },
  endereco: { logradouro: 'Rua das Flores', numero: '120', complemento: 'ap. 2', bairro: 'Centro' },
  ponto: { latitude: -19.93, longitude: -43.93, aproximado: false, linkDoMaps: 'https://maps.google.com/?q=-19.93,-43.93' },
  ...dados,
});

describe('Link do pedido: os dados do cliente somem quando o pedido termina (27/11/2026)', () => {
  it('enquanto o pedido anda, o link mostra tudo', () => {
    const v = paraOLinkDoCliente(visao({}), horas(1));
    expect(v.cliente?.telefone).toBe('5531999994321');
    expect(v.endereco?.logradouro).toBe('Rua das Flores');
    expect(v.ponto).toBeDefined();
    expect(v.dadosOcultos).toBeUndefined();
  });

  it('entregue, cancelado ou 12 h depois: só o primeiro nome, o telefone mascarado e o bairro', () => {
    for (const v of [
      paraOLinkDoCliente(visao({ status: 'Entregue' }), horas(1)),
      paraOLinkDoCliente(visao({ status: 'Cancelado' }), horas(1)),
      paraOLinkDoCliente(visao({}), horas(12)),
    ]) {
      expect(v.cliente).toEqual({ nome: 'Carla', telefone: '(31) •••••-4321' });
      expect(v.endereco).toBeUndefined();
      expect(v.ponto).toBeUndefined();
      expect(v.dadosOcultos).toEqual({ bairro: 'Centro' });
      // Itens, total e situação continuam.
      expect(v.totalCentavos).toBe(6400);
    }
  });

  it('o carrinho em montagem mostra tudo (é o próprio cliente preenchendo)', () => {
    const v = paraOLinkDoCliente(visao({ status: 'EmMontagem', confirmadoEm: undefined }), horas(48));
    expect(v.endereco?.logradouro).toBe('Rua das Flores');
  });

  it('retirada não tem bairro; telefone sem o 55 também é mascarado', () => {
    const v = paraOLinkDoCliente(visao({ status: 'Entregue', tipo: 'Retirada', endereco: undefined, ponto: undefined }), horas(1));
    expect(v.dadosOcultos).toEqual({});
    expect(telefoneMascarado('31999994321')).toBe('(31) •••••-4321');
  });
});

describe('Link do pedido cancelado pela loja (UC08, 27/11/2026)', () => {
  it('o cliente vê que foi cancelado e o que foi feito com o dinheiro, nunca o motivo interno nem quem cancelou', () => {
    const v = paraOLinkDoCliente(
      visao({
        status: 'Cancelado',
        cancelamento: { motivo: 'PelaLoja', em: horas(1).toISOString(), texto: 'Cliente trote', quem: 'Ana', devolucao: 'Compensar', compensacao: 'Pizza grátis no próximo pedido' },
        cancelavel: true,
        devolucoesPossiveis: ['Estornar', 'Compensar'],
        motivoDaDevolucao: 'interno',
      }),
      horas(1),
    );
    expect(v.cancelamento).toEqual({ motivo: 'PelaLoja', em: horas(1).toISOString(), devolucao: 'Compensar', compensacao: 'Pizza grátis no próximo pedido' });
    expect(v.cancelavel).toBeUndefined();
    expect(v.devolucoesPossiveis).toBeUndefined();
    expect(v.motivoDaDevolucao).toBeUndefined();
  });
});
