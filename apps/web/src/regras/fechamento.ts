// Fechamento do dia (RF-52, 27/11/2026). Funções puras, com teste (fechamento.test.ts).

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
/** "R$ 38,00" com espaço comum (o Intl usa o inquebrável). */
const emReais = (centavos: number) => moeda.format(centavos / 100).replace(/ /g, ' ');

/**
 * O acerto com o entregador, numa linha: ele fica com a taxa do bairro de cada corrida e devolve
 * o dinheiro que recebeu (decisão de 27/11/2026). O saldo é o dinheiro menos as taxas.
 */
export function textoDoAcerto(entregador: { nome: string; saldoCentavos: number }): string {
  if (entregador.saldoCentavos > 0) return `${entregador.nome} entrega ${emReais(entregador.saldoCentavos)} à loja`;
  if (entregador.saldoCentavos < 0) return `A loja paga ${emReais(-entregador.saldoCentavos)} à ${entregador.nome}`;
  return 'Nada a acertar';
}

/** O dia de hoje no fuso da loja (AAAA-MM-DD), como a numeração dos pedidos. */
export function diaDeHoje(agora: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(agora);
}
