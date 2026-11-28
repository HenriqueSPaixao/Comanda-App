import type { EntregaDoFechamento, PedidoDoFechamento, SituacaoDoPagamento } from '../../../comum/fachadas';

export type FormaNoFechamento = 'Pix' | 'PixManual' | 'Dinheiro' | 'Credito' | 'Debito';

export interface VisaoDoFechamento {
  dia: string;
  vendas: {
    pedidos: number;
    totalCentavos: number;
    /** O que os clientes pagaram de entrega. */
    taxasDeEntregaCentavos: number;
    /** O que os clientes economizaram com as promoções. */
    descontosCentavos: number;
    ticketMedioCentavos: number;
  };
  porForma: { forma: FormaNoFechamento; nome: string; pedidos: number; totalCentavos: number }[];
  porCanal: { canal: string; pedidos: number; totalCentavos: number }[];
  /** Vendidos e ainda não entregues nem retirados: o dinheiro e o cartão deles ainda não entraram. */
  emAberto: { pedidos: number; totalCentavos: number };
  esperandoPix: number;
  pixExpirados: number;
  cancelados: { numero: number; confirmadoEm: string; totalCentavos: number; forma: FormaNoFechamento; motivo: string; quem?: string; dinheiro: string }[];
  entregadores: {
    nome: string;
    telefone: string;
    entregas: number;
    /** O que a loja paga ao entregador: a taxa do bairro de cada corrida (decisão de 27/11/2026). */
    taxasCentavos: number;
    /** Dinheiro que ficou com ele (recebido menos o troco), a devolver à loja. */
    dinheiroCentavos: number;
    cartaoCentavos: number;
    /** Dinheiro menos as taxas: positivo, o entregador entrega à loja; negativo, a loja paga a ele. */
    saldoCentavos: number;
  }[];
  caixa: {
    dinheiroNoBalcaoCentavos: number;
    dinheiroDosEntregadoresCentavos: number;
    taxasAPagarCentavos: number;
    aDevolverCentavos: number;
  };
}

const ORDEM_DAS_FORMAS: { forma: FormaNoFechamento; nome: string }[] = [
  { forma: 'Pix', nome: 'Pix pelo app' },
  { forma: 'PixManual', nome: 'Pix na chave da loja' },
  { forma: 'Dinheiro', nome: 'Dinheiro' },
  { forma: 'Credito', nome: 'Cartão de crédito' },
  { forma: 'Debito', nome: 'Cartão de débito' },
];

/** O cartão na entrega entra pela modalidade; sem modalidade, conta como crédito. */
function formaNoFechamento(p: PedidoDoFechamento): FormaNoFechamento {
  if (p.forma === 'CartaoNaEntrega') return p.modalidadeDoCartao === 'Debito' ? 'Debito' : 'Credito';
  return p.forma;
}

/** Vendido: confirmado no dia e valendo (sem cancelados e sem o Pix que ainda não foi pago). */
const vendido = (p: PedidoDoFechamento, dia: string) => p.dia === dia && p.status !== 'Cancelado' && p.status !== 'AguardandoPagamento';
const somar = (valores: number[]) => valores.reduce((a, b) => a + b, 0);

/** O que aconteceu com o dinheiro do pedido cancelado pela loja (UC08). */
function destinoDoDinheiro(p: PedidoDoFechamento, situacao: SituacaoDoPagamento | undefined): string {
  switch (situacao?.status) {
    case 'Estornado':
      return 'Pix devolvido pelo estorno';
    case 'EstornoPedido':
      return 'Estorno em andamento';
    case 'ADevolver':
      return `A devolver à mão: ${situacao.motivoDevolucao ?? 'confira com o cliente.'}`;
    case 'Compensado':
      return `Compensado: ${p.cancelamento?.compensacao ?? 'combinado com o cliente'}`;
    default:
      return 'Sem cobrança';
  }
}

/**
 * Fechamento do dia (RF-52 e parte do RF-31, decisões de 27/11/2026): as vendas por forma de
 * pagamento e por canal, o que ainda está em aberto, os cancelados com o destino do dinheiro, o
 * acerto de cada entregador e o caixa. Função pura: as fachadas trazem os dados.
 */
export function montarFechamento(
  dia: string,
  pedidos: readonly PedidoDoFechamento[],
  entregas: readonly EntregaDoFechamento[],
  pagamentos: readonly SituacaoDoPagamento[],
): VisaoDoFechamento {
  const vendas = pedidos.filter((p) => vendido(p, dia));
  const total = somar(vendas.map((p) => p.totalCentavos));

  const porForma = ORDEM_DAS_FORMAS.map(({ forma, nome }) => {
    const desta = vendas.filter((p) => formaNoFechamento(p) === forma);
    return { forma, nome, pedidos: desta.length, totalCentavos: somar(desta.map((p) => p.totalCentavos)) };
  }).filter((f) => f.pedidos > 0);

  const canais = new Map<string, { canal: string; pedidos: number; totalCentavos: number }>();
  for (const p of vendas) {
    const c = canais.get(p.canal) ?? { canal: p.canal, pedidos: 0, totalCentavos: 0 };
    c.pedidos++;
    c.totalCentavos += p.totalCentavos;
    canais.set(p.canal, c);
  }

  const emAberto = vendas.filter((p) => p.status !== 'Entregue');
  const situacoes = new Map(pagamentos.map((s) => [s.idPagamento, s]));
  const cancelados = pedidos
    .filter((p) => p.dia === dia && p.status === 'Cancelado' && p.cancelamento?.motivo === 'PelaLoja')
    .sort((a, b) => a.confirmadoEm.localeCompare(b.confirmadoEm))
    .map((p) => ({
      numero: p.numero,
      confirmadoEm: p.confirmadoEm,
      totalCentavos: p.totalCentavos,
      forma: formaNoFechamento(p),
      motivo: p.cancelamento?.texto ?? '',
      ...(p.cancelamento?.quem ? { quem: p.cancelamento.quem } : {}),
      dinheiro: destinoDoDinheiro(p, p.idPagamento ? situacoes.get(p.idPagamento) : undefined),
    }));

  const taxaDoBairro = new Map(pedidos.map((p) => [p.idPedido, p.taxaDoBairroCentavos]));
  const porEntregador = new Map<string, VisaoDoFechamento['entregadores'][number]>();
  for (const e of entregas) {
    const linha = porEntregador.get(e.entregador.id) ?? {
      nome: e.entregador.nome,
      telefone: e.entregador.telefone,
      entregas: 0,
      taxasCentavos: 0,
      dinheiroCentavos: 0,
      cartaoCentavos: 0,
      saldoCentavos: 0,
    };
    linha.entregas++;
    linha.taxasCentavos += taxaDoBairro.get(e.idPedido) ?? 0;
    if (e.tipoBaixa === 'RecebidoDinheiro') linha.dinheiroCentavos += e.valorRecebidoCentavos - e.trocoCentavos;
    if (e.tipoBaixa === 'RecebidoCartao') linha.cartaoCentavos += e.valorRecebidoCentavos;
    linha.saldoCentavos = linha.dinheiroCentavos - linha.taxasCentavos;
    porEntregador.set(e.entregador.id, linha);
  }
  const entregadores = [...porEntregador.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

  return {
    dia,
    vendas: {
      pedidos: vendas.length,
      totalCentavos: total,
      taxasDeEntregaCentavos: somar(vendas.map((p) => p.taxaCobradaCentavos)),
      descontosCentavos: somar(vendas.map((p) => p.descontosCentavos)),
      ticketMedioCentavos: vendas.length > 0 ? Math.round(total / vendas.length) : 0,
    },
    porForma,
    porCanal: [...canais.values()].sort((a, b) => b.totalCentavos - a.totalCentavos),
    emAberto: { pedidos: emAberto.length, totalCentavos: somar(emAberto.map((p) => p.totalCentavos)) },
    esperandoPix: pedidos.filter((p) => p.dia === dia && p.status === 'AguardandoPagamento').length,
    pixExpirados: pedidos.filter((p) => p.dia === dia && p.cancelamento?.motivo === 'PixExpirado').length,
    cancelados,
    entregadores,
    caixa: {
      dinheiroNoBalcaoCentavos: somar(
        vendas.filter((p) => p.tipo === 'Retirada' && p.forma === 'Dinheiro' && p.status === 'Entregue').map((p) => p.totalCentavos),
      ),
      dinheiroDosEntregadoresCentavos: somar(entregadores.map((e) => e.dinheiroCentavos)),
      taxasAPagarCentavos: somar(entregadores.map((e) => e.taxasCentavos)),
      aDevolverCentavos: somar(pagamentos.filter((s) => s.status === 'ADevolver').map((s) => s.valorRecebidoCentavos ?? s.valorCentavos)),
    },
  };
}
