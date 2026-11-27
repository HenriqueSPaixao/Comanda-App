// Contas e conferências da sacola do site e do lançamento manual (UC06). Funções puras,
// com teste (lancamento.test.ts). O valor que vale é o do servidor na confirmação.
import type { FormaDePagamento, ModalidadeDoCartao, TipoDePedido, VisaoDoPedido } from '../api';

export interface TotaisDaSacola {
  taxaCentavos: number;
  /** A entrega grátis zerou a taxa deste pedido. */
  ganhouFrete: boolean;
  /** Quanto falta nos itens para a entrega grátis (zero se não há promoção ou já chegou). */
  faltaParaFreteCentavos: number;
  totalCentavos: number;
  /** Preço riscado das linhas + descontos do pedido + a taxa zerada. */
  economiaCentavos: number;
}

/**
 * Antes de confirmar, o endereço ainda não está no servidor: a tela soma a taxa do bairro
 * escolhido, com a entrega grátis (RF-82) sobre os itens já com os descontos.
 */
export function totaisDaSacola(pedido: VisaoDoPedido, tipo: TipoDePedido, taxaDaZonaCentavos: number): TotaisDaSacola {
  const taxaDaZona = tipo === 'Entrega' ? taxaDaZonaCentavos : 0;
  const gratis = pedido.entregaGratis;
  const ganhouFrete = gratis !== undefined && taxaDaZona > 0 && pedido.valorDosItensCentavos >= gratis.aPartirDeCentavos;
  const faltaParaFreteCentavos = gratis && tipo === 'Entrega' ? Math.max(0, gratis.aPartirDeCentavos - pedido.valorDosItensCentavos) : 0;
  const taxaCentavos = ganhouFrete ? 0 : taxaDaZona;
  const economiaCentavos =
    pedido.linhas.reduce((soma, l) => soma + ((l.precoSemPromocaoCentavos ?? l.precoUnitarioCentavos) - l.precoUnitarioCentavos) * l.quantidade, 0) +
    pedido.descontos.reduce((soma, d) => soma + d.valorCentavos, 0) +
    (ganhouFrete ? taxaDaZona : 0);
  return { taxaCentavos, ganhouFrete, faltaParaFreteCentavos, totalCentavos: pedido.valorDosItensCentavos + taxaCentavos, economiaCentavos };
}

/** O que o balcão preenche no lançamento manual. */
export interface Rascunho {
  telefone: string;
  nome: string;
  tipo: TipoDePedido;
  bairro: string;
  logradouro: string;
  numero: string;
  forma?: FormaDePagamento;
  modalidade?: ModalidadeDoCartao;
  /** Pix já pago na chave da loja: o balcão conferiu o comprovante (RF-42). */
  comprovanteConferido?: boolean;
}

/** O que ainda falta preencher, na ordem da tela; lista vazia = pode lançar. */
export function pendenciasDoLancamento(r: Rascunho, pedido: VisaoDoPedido | undefined): string[] {
  const faltam: string[] = [];
  if (r.telefone.replace(/\D/g, '').length < 10) faltam.push('o telefone com DDD');
  if (!r.nome.trim()) faltam.push('o nome do cliente');
  if (!pedido || pedido.linhas.length === 0) faltam.push('pelo menos um item');
  if (r.tipo === 'Entrega') {
    if (!r.bairro) faltam.push('o bairro');
    if (!r.logradouro.trim() || !r.numero.trim()) faltam.push('a rua e o número');
  }
  if (!r.forma) faltam.push('a forma de pagamento');
  else if (r.forma === 'CartaoNaEntrega' && !r.modalidade) faltam.push('crédito ou débito');
  else if (r.forma === 'PixManual' && !r.comprovanteConferido) faltam.push('a conferência do comprovante do Pix');
  return faltam;
}
