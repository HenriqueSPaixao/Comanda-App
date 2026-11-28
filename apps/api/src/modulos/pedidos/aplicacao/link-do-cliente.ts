import type { VisaoDoPedido } from './controlador-de-pedidos';

/** Depois disso o link deixa de mostrar os dados, mesmo com o pedido em andamento. */
const VALIDADE_DOS_DADOS_MS = 12 * 3_600_000;

/** "(31) •••••-4321": dá para o cliente reconhecer o próprio número, e só. */
export function telefoneMascarado(digitos: string): string {
  const nacional = digitos.length > 11 && digitos.startsWith('55') ? digitos.slice(2) : digitos;
  return `(${nacional.slice(0, 2)}) •••••-${nacional.slice(-4)}`;
}

/**
 * O link do pedido (LJ-04) não pede login: quem tem o link vê o pedido. Enquanto o pedido
 * anda, mostra tudo; entregue, cancelado ou 12 h depois de confirmado, só os itens, o total, a
 * situação, o primeiro nome, o telefone mascarado e o bairro (decisão de 26/11/2026). O painel
 * usa a própria lista, que não passa por aqui.
 */
export function paraOLinkDoCliente(visao: VisaoDoPedido, agora: Date): VisaoDoPedido {
  // O que é só do painel nunca vai pelo link: o motivo do cancelamento, quem cancelou e as escolhas da devolução.
  const { cancelavel: _c, devolucoesPossiveis: _d, motivoDaDevolucao: _m, ...v } = visao;
  if (v.cancelamento) {
    const { texto: _t, quem: _q, ...paraOCliente } = v.cancelamento;
    v.cancelamento = paraOCliente;
  }
  if (v.status === 'EmMontagem') return v;
  const terminou = v.status === 'Entregue' || v.status === 'Cancelado';
  const venceu = v.confirmadoEm !== undefined && agora.getTime() - Date.parse(v.confirmadoEm) >= VALIDADE_DOS_DADOS_MS;
  if (!terminou && !venceu) return v;

  const { endereco, ponto, cliente, ...resto } = v;
  return {
    ...resto,
    ...(cliente ? { cliente: { nome: cliente.nome.split(/\s+/)[0] ?? '', telefone: telefoneMascarado(cliente.telefone) } } : {}),
    dadosOcultos: endereco ? { bairro: endereco.bairro } : {},
  };
}
