// Ordem e tempo na fila (RF-71 e RF-72, 01/12/2026). Funções puras, com teste.
import type { FilaDaCozinha } from '../api';

/** "2º de 5": onde o pedido está entre os que ainda esperam ou estão em preparo na cozinha. */
export function posicaoNaCozinha(fila: FilaDaCozinha | undefined, idPedido: string): { posicao: number; total: number } | undefined {
  const i = fila?.naFila.findIndex((c) => c.idPedido === idPedido) ?? -1;
  if (!fila || i < 0) return undefined;
  return { posicao: i + 1, total: fila.naFila.length };
}

/** "21:15": a confirmação mais o tempo prometido, no fuso da loja. */
export function previstoPara(p: { confirmadoEm?: string; tempoEstimadoMin?: number }): string | undefined {
  if (!p.confirmadoEm || p.tempoEstimadoMin === undefined) return undefined;
  const quando = new Date(Date.parse(p.confirmadoEm) + p.tempoEstimadoMin * 60_000);
  return quando.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });
}
