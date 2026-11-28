// Como cada tela fala da situação do pedido. Funções puras, com teste (situacao-do-pedido.test.ts).
import type { VisaoDoPedido } from '../api';

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
/** "R$ 100,00" com espaço comum (o Intl usa espaço inquebrável). */
const emReais = (centavos: number) => moeda.format(centavos / 100).replace(/ /g, ' ');

export type TomDoSelo = 'neutro' | 'marca' | 'destaque' | 'sucesso' | 'forte';

const DO_CLIENTE: Record<VisaoDoPedido['status'], { texto: string; tom: TomDoSelo }> = {
  EmMontagem: { texto: 'Em montagem', tom: 'neutro' },
  AguardandoPagamento: { texto: 'Aguardando pagamento', tom: 'destaque' },
  EmProducao: { texto: 'Em preparo', tom: 'sucesso' },
  Pronto: { texto: 'Pronto', tom: 'sucesso' },
  SaiuParaEntrega: { texto: 'Saiu para entrega', tom: 'marca' },
  Entregue: { texto: 'Entregue', tom: 'sucesso' },
  Cancelado: { texto: 'Cancelado', tom: 'forte' },
};

/** LJ-04: o selo do acompanhamento, com o texto certo para retirada e entrega. */
export function situacaoParaOCliente(p: VisaoDoPedido): { texto: string; tom: TomDoSelo } {
  const base = DO_CLIENTE[p.status];
  if (p.status === 'Cancelado' && p.cancelamento?.motivo === 'PixExpirado') return { ...base, texto: 'Pix expirado' };
  if (p.status === 'AguardandoPagamento' && p.pixDivergente) return { ...base, texto: 'Pagamento em conferência' };
  if (p.status === 'Pronto') return { ...base, texto: p.tipo === 'Retirada' ? 'Pronto para retirar' : 'Pronto, esperando o entregador' };
  if (p.status === 'Entregue' && p.tipo === 'Retirada') return { ...base, texto: 'Retirado' };
  return base;
}

/** LJ-04: a estimativa ("fica pronto em cerca de…") só faz sentido antes de ficar pronto. */
export function mostraEstimativa(p: VisaoDoPedido): boolean {
  return p.status === 'AguardandoPagamento' || p.status === 'EmProducao';
}

/**
 * PN-03: situação do pagamento pelo que o Pedidos sabe, sem consultar Pagamentos pedido a
 * pedido. Pix só vai à cozinha depois de pago; dinheiro é recebido na retirada ou na entrega.
 */
export function pagamentoNaFila(p: VisaoDoPedido): string {
  const fechado = p.status === 'Entregue';
  if (p.forma === 'PixManual') return 'Pix na chave da loja · pago';
  if (p.forma === 'CartaoNaEntrega') {
    const cartao = p.modalidadeDoCartao === 'Debito' ? 'Cartão de débito' : 'Cartão de crédito';
    return `${cartao} · ${fechado ? 'recebido' : 'a receber'}`;
  }
  if (p.forma === 'Dinheiro') {
    if (fechado) return 'Dinheiro · recebido';
    return `Dinheiro · a receber${p.trocoParaCentavos ? ` · troco para ${emReais(p.trocoParaCentavos)}` : ''}`;
  }
  if (p.pixDivergente && p.status === 'AguardandoPagamento') return 'Pix · valor diferente, conferir';
  if (p.status === 'AguardandoPagamento') return 'Pix · esperando o pagamento';
  if (p.cancelamento?.motivo === 'PixExpirado') return 'Pix · expirou sem pagamento';
  return p.status === 'Cancelado' ? 'Pix' : 'Pix · pago';
}

/**
 * PN-03: o Pix entrou com outro valor (decisão de 26/11/2026). O aviso diz quanto entrou e
 * quanto devia entrar; só o gestor libera, depois de conferir no gateway.
 */
export function avisoDoPixDivergente(p: VisaoDoPedido): string | undefined {
  if (!p.pixDivergente || p.status !== 'AguardandoPagamento') return undefined;
  return `Pix pago com valor diferente: entrou ${emReais(p.pixDivergente.valorPagoCentavos)}, e o pedido é de ${emReais(p.totalCentavos)}. Confira no Mercado Pago antes de liberar.`;
}

/**
 * PN-03, retirada no balcão: o que fazer antes de entregar. No dinheiro, a tela pede o valor
 * recebido (devolve indefinido). Regressão de 25/11/2026: tudo que não era dinheiro aparecia
 * como "Pago pelo Pix", inclusive o cartão, que ainda precisa ser passado.
 */
export function retiradaNoBalcao(p: VisaoDoPedido): string | undefined {
  if (p.forma === 'Dinheiro') return undefined;
  if (p.forma === 'CartaoNaEntrega') return `Passe ${emReais(p.totalCentavos)} no ${p.modalidadeDoCartao === 'Debito' ? 'débito' : 'crédito'} e entregue.`;
  if (p.forma === 'PixManual') return 'Já pago na chave da loja: é só entregar.';
  return 'Pago pelo Pix: é só entregar.';
}

/**
 * LJ-04: onde o pedido vai. Com o pedido terminado, o link não traz mais a rua, só o bairro
 * (decisão de 26/11/2026).
 */
export function ondeEntrega(p: VisaoDoPedido): string {
  if (p.tipo === 'Retirada') return 'Retirada no balcão da loja.';
  const e = p.endereco;
  if (e) return `Entrega em ${e.logradouro}, ${e.numero}${e.complemento ? `, ${e.complemento}` : ''} · ${e.bairro}.`;
  if (p.dadosOcultos?.bairro) return `Entrega no bairro ${p.dadosOcultos.bairro}.`;
  return 'Retirada no balcão da loja.';
}
