// Cancelar pedido nas telas (UC08, decisões de 27/11/2026). Funções puras, com teste.
import type { DevolucaoDoPagamento, VisaoDoPedido } from '../api';
import { horaComData } from './formatos';

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
/** "R$ 64,00" com espaço comum (o Intl usa o inquebrável). */
const emReais = (centavos: number) => moeda.format(centavos / 100).replace(/ /g, ' ');

/** Atalhos de motivo no painel; a pessoa também escreve o próprio. */
export const MOTIVOS_RAPIDOS = ['Cliente desistiu', 'Pedido duplicado', 'Fora da área de entrega', 'Item em falta', 'Erro no lançamento'];

export const NOMES_DAS_DEVOLUCOES: Record<DevolucaoDoPagamento, string> = {
  Estornar: 'Devolver pelo Mercado Pago (estorno)',
  DevolverAMao: 'Devolver à mão, pela chave Pix do cliente',
  Compensar: 'Compensar o cliente',
};

/** PN-03: "Cancelado por Ana às 20:30: Cliente desistiu". */
export function textoDoCancelamento(p: VisaoDoPedido, hoje: Date = new Date()): string {
  const c = p.cancelamento;
  if (!c) return '';
  if (c.motivo === 'PixExpirado') return 'Cancelado sozinho: o Pix expirou sem pagamento';
  return `Cancelado${c.quem ? ` por ${c.quem}` : ''} às ${horaComData(c.em, hoje)}: ${c.texto ?? ''}`;
}

/**
 * PN-03: o que aconteceu com o dinheiro do pedido cancelado. Em alerta, quando a loja ainda
 * precisa devolver à mão (Pix na chave, ou o gateway recusou o estorno).
 */
export function destinoDoDinheiro(p: VisaoDoPedido): { texto: string; alerta: boolean } | undefined {
  const c = p.cancelamento;
  if (c?.motivo !== 'PelaLoja' || !c.devolucao) return undefined;
  if (p.situacaoDoPagamento === 'ADevolver') {
    return { texto: `Devolva ${emReais(p.totalCentavos)} à mão: ${p.motivoDaDevolucao ?? 'confira com o cliente.'}`, alerta: true };
  }
  if (c.devolucao === 'Compensar') return { texto: `Compensado: ${c.compensacao ?? ''}`, alerta: false };
  if (p.situacaoDoPagamento === 'Estornado') return { texto: 'Pix devolvido pelo estorno', alerta: false };
  if (c.devolucao === 'Estornar') return { texto: 'Estorno pedido ao Mercado Pago', alerta: false };
  return { texto: 'Devolver à mão, pela chave Pix do cliente', alerta: true };
}

/** LJ-04: o cliente vê que a loja cancelou e o que acontece com o dinheiro (nunca o motivo interno). */
export function avisoParaOCliente(p: VisaoDoPedido): string {
  const c = p.cancelamento;
  if (c?.motivo !== 'PelaLoja') return '';
  if (c.devolucao === 'Estornar') return 'A loja cancelou este pedido. O Pix volta para a sua conta.';
  if (c.devolucao === 'DevolverAMao') return 'A loja cancelou este pedido e vai devolver o Pix.';
  if (c.devolucao === 'Compensar') return `A loja cancelou este pedido. Combinado com você: ${c.compensacao ?? ''}.`;
  return 'A loja cancelou este pedido.';
}
