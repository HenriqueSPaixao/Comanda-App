import { describe, expect, it } from 'vitest';
import type { EntregaNoPainel, VisaoDaEntrega, VisaoDoPedido } from '../api';
import { baixaDoEntregador, entregaNaFila, podeEnviar, valorSugerido } from './entrega';

const visao = (dados: Partial<VisaoDaEntrega> = {}): VisaoDaEntrega => ({
  numero: 12,
  clienteNome: 'Ana',
  clienteTelefone: '5531900001111',
  endereco: 'Rua A, 1 · Centro',
  itens: '1x Calabresa',
  linkRota: 'https://www.google.com/maps/search/?api=1&query=Rua%20A',
  forma: 'Dinheiro',
  valorACobrarCentavos: 5300,
  cobrar: 'Receber R$ 53,00 em dinheiro · sem troco',
  saiu: true,
  fechada: false,
  ...dados,
});

describe('Baixa na página do entregador (EN-01)', () => {
  it('dinheiro: o campo já vem com o troco que o cliente pediu, ou com o total', () => {
    expect(valorSugerido(visao({ trocoParaCentavos: 10000 }))).toBe('100,00');
    expect(valorSugerido(visao())).toBe('53,00');
  });

  it('dinheiro: calcula o troco a devolver', () => {
    expect(baixaDoEntregador(visao(), '100')).toEqual({ valorRecebidoCentavos: 10000, trocoCentavos: 4700 });
    expect(baixaDoEntregador(visao(), '53,00')).toEqual({ valorRecebidoCentavos: 5300, trocoCentavos: 0 });
  });

  it('dinheiro: valor vazio ou menor que o total não passa', () => {
    expect(baixaDoEntregador(visao(), '')).toEqual({ erro: 'Digite o valor que o cliente entregou.' });
    expect(baixaDoEntregador(visao(), '50')).toEqual({ erro: 'O valor recebido é menor que R$ 53,00.' });
  });

  it('cartão: o valor do pedido, sem troco; já pago: nada a receber', () => {
    expect(baixaDoEntregador(visao({ forma: 'CartaoNaEntrega', cartao: 'Credito' }), '')).toEqual({ valorRecebidoCentavos: 5300, trocoCentavos: 0 });
    expect(baixaDoEntregador(visao({ forma: 'Pix', valorACobrarCentavos: 0 }), '')).toEqual({ valorRecebidoCentavos: 0, trocoCentavos: 0 });
    expect(baixaDoEntregador(visao({ forma: 'PixManual', valorACobrarCentavos: 0 }), '')).toEqual({ valorRecebidoCentavos: 0, trocoCentavos: 0 });
  });
});

const pedido = (dados: Partial<VisaoDoPedido> = {}): VisaoDoPedido => ({
  id: 'p1',
  status: 'Pronto',
  tipo: 'Entrega',
  canal: 'Site',
  linhas: [],
  subtotalCentavos: 0,
  descontos: [],
  valorDosItensCentavos: 0,
  taxaEntregaCentavos: 0,
  totalCentavos: 5300,
  economiaCentavos: 0,
  faltaParaMinimoCentavos: 0,
  ...dados,
});
const entrega = (dados: Partial<EntregaNoPainel> = {}): EntregaNoPainel => ({
  idEntrega: 'e1',
  idPedido: 'p1',
  numero: 12,
  entregador: 'Marcos',
  enviadaEm: '2026-11-25T20:00:00-03:00',
  ...dados,
});
const agora = new Date('2026-11-25T20:10:00-03:00').getTime();
const naoFeita = { motivo: 'Cliente ausente', em: '2026-11-25T20:08:00-03:00' };

describe('Entrega na fila do painel (PN-03, rodada 5)', () => {
  it('só pedido de entrega pronto e sem entrega aberta pode ser enviado', () => {
    expect(podeEnviar(pedido(), [])).toBe(true);
    expect(podeEnviar(pedido({ tipo: 'Retirada' }), [])).toBe(false);
    expect(podeEnviar(pedido({ status: 'EmProducao' }), [])).toBe(false);
    expect(podeEnviar(pedido(), [entrega()])).toBe(false);
    // Voltou sem entregar: pode ser reenviado.
    expect(podeEnviar(pedido({ entregaNaoFeita: naoFeita }), [entrega({ resultado: 'Insucesso', motivo: 'Cliente ausente' })])).toBe(true);
  });

  it('diz com quem está o pedido e desde quando', () => {
    expect(entregaNaFila(pedido(), [entrega()], agora)).toEqual({ texto: 'Enviado a Marcos · esperando sair', alerta: false });
    expect(entregaNaFila(pedido({ status: 'SaiuParaEntrega' }), [entrega({ saiuEm: '2026-11-25T20:02:00-03:00' })], agora)).toEqual({
      texto: 'Com Marcos · saiu há 8 min',
      alerta: false,
    });
    expect(entregaNaFila(pedido({ status: 'Entregue' }), [entrega({ resultado: 'Sucesso' })], agora)).toEqual({ texto: 'Entregue por Marcos', alerta: false });
    expect(entregaNaFila(pedido(), [], agora)).toBeUndefined();
  });

  it('"não consegui entregar" aparece em destaque, com o motivo, até o reenvio', () => {
    const voltou = pedido({ entregaNaoFeita: naoFeita });
    expect(entregaNaFila(voltou, [entrega({ resultado: 'Insucesso', motivo: 'Cliente ausente' })], agora)).toEqual({
      texto: 'Não entregue (Marcos): Cliente ausente',
      alerta: true,
    });
    // A entrega já saiu da janela do painel, mas o pedido ainda guarda o aviso.
    expect(entregaNaFila(voltou, [], agora)).toEqual({ texto: 'Não entregue: Cliente ausente', alerta: true });
    // Reenviado ao Zé: vale a entrega nova, a mais recente.
    const reenvio = entrega({ idEntrega: 'e2', entregador: 'Zé', enviadaEm: '2026-11-25T20:09:00-03:00' });
    expect(entregaNaFila(pedido(), [entrega({ resultado: 'Insucesso', motivo: 'Cliente ausente' }), reenvio], agora)?.texto).toBe(
      'Enviado a Zé · esperando sair',
    );
  });
});
