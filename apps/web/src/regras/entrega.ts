// Regras de tela da entrega (UC17): a baixa na página do entregador (EN-01) e o que a fila
// do painel (PN-03) mostra. Funções puras, com teste (entrega.test.ts).
import type { EntregaNoPainel, VisaoDaEntrega, VisaoDoPedido } from '../api';
import { centavosDe, tempoDesde } from './formatos';

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
/** "R$ 53,00" com espaço comum (o Intl usa espaço inquebrável). */
const emReais = (centavos: number) => moeda.format(centavos / 100).replace(/ /g, ' ');
const noCampo = (centavos: number) => (centavos / 100).toFixed(2).replace('.', ',');

/** No dinheiro, o campo do valor recebido já vem com o troco pedido ou com o total. */
export function valorSugerido(v: VisaoDaEntrega): string {
  return noCampo(v.trocoParaCentavos ?? v.valorACobrarCentavos);
}

export type BaixaDoEntregador = { valorRecebidoCentavos: number; trocoCentavos: number } | { erro: string };

/**
 * O que vai na baixa: no dinheiro, o valor digitado e o troco a devolver; no cartão, o
 * valor do pedido sem troco; já pago (Pix ou Pix na chave da loja), nada a receber.
 */
export function baixaDoEntregador(v: VisaoDaEntrega, valorDigitado: string): BaixaDoEntregador {
  if (v.forma === 'Pix' || v.forma === 'PixManual') return { valorRecebidoCentavos: 0, trocoCentavos: 0 };
  if (v.forma === 'CartaoNaEntrega') return { valorRecebidoCentavos: v.valorACobrarCentavos, trocoCentavos: 0 };
  const recebido = centavosDe(valorDigitado);
  if (recebido === undefined) return { erro: 'Digite o valor que o cliente entregou.' };
  if (recebido < v.valorACobrarCentavos) return { erro: `O valor recebido é menor que ${emReais(v.valorACobrarCentavos)}.` };
  return { valorRecebidoCentavos: recebido, trocoCentavos: recebido - v.valorACobrarCentavos };
}

/** A entrega mais recente do pedido (um reenvio vale mais que a tentativa anterior). */
function ultimaDo(p: VisaoDoPedido, entregas: EntregaNoPainel[]): EntregaNoPainel | undefined {
  return entregas.filter((e) => e.idPedido === p.id).sort((a, b) => b.enviadaEm.localeCompare(a.enviadaEm))[0];
}

/** Pedido de entrega pronto, sem entrega aberta: entra na lista do "Enviar ao entregador". */
export function podeEnviar(p: VisaoDoPedido, entregas: EntregaNoPainel[]): boolean {
  if (p.tipo !== 'Entrega' || p.status !== 'Pronto') return false;
  return !entregas.some((e) => e.idPedido === p.id && !e.resultado);
}

/** A linha da entrega na fila: com quem está, desde quando, e o insucesso em destaque. */
export function entregaNaFila(p: VisaoDoPedido, entregas: EntregaNoPainel[], agora: number): { texto: string; alerta: boolean } | undefined {
  const ultima = ultimaDo(p, entregas);
  if (p.status === 'Pronto' && p.entregaNaoFeita && (!ultima || ultima.resultado === 'Insucesso')) {
    return { texto: `Não entregue${ultima ? ` (${ultima.entregador})` : ''}: ${p.entregaNaoFeita.motivo}`, alerta: true };
  }
  if (!ultima) return undefined;
  if (!ultima.resultado) {
    return ultima.saiuEm
      ? { texto: `Com ${ultima.entregador} · saiu há ${tempoDesde(ultima.saiuEm, agora)}`, alerta: false }
      : { texto: `Enviado a ${ultima.entregador} · esperando sair`, alerta: false };
  }
  if (ultima.resultado === 'Sucesso') return { texto: `Entregue por ${ultima.entregador}`, alerta: false };
  return { texto: `Não entregue (${ultima.entregador}): ${ultima.motivo ?? ''}`, alerta: true };
}
