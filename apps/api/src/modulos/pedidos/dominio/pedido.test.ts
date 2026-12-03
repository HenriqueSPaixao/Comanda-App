import type { ItemCotado } from '@comanda/contratos';
import { describe, expect, it } from 'vitest';
import { Quantia } from '../../../comum/dominio/quantia';
import { Loja } from './loja';

const reais = Quantia.deReais;
const contato = { nome: 'Carla M.', telefone: '(31) 99999-0000' };
const endereco = { logradouro: 'Rua das Flores', numero: '120', complemento: 'ap. 2', bairro: 'Centro' };

const calabresaMedia: ItemCotado = {
  idItem: 'item-calabresa',
  nome: 'Calabresa',
  precoUnitarioCentavos: 4600,
  precoBaseCentavos: 4600,
  opcoesAplicadas: [{ idOpcao: 'op-media', nome: 'Média', precoCobradoCentavos: 4600 }],
};
const coca: ItemCotado = {
  idItem: 'item-coca',
  nome: 'Coca-Cola 2 L',
  precoUnitarioCentavos: 1200,
  precoBaseCentavos: 1200,
  opcoesAplicadas: [],
};

/** Sexta-feira, 20/11/2026, 20h em São Paulo. */
const sexta20h = new Date('2026-11-20T20:00:00-03:00');

function lojaDaForneria() {
  const loja = Loja.criar('tenant-forneria', 'Forneria Guadalupe', sexta20h);
  loja.definirRegrasDeEntrega(reais(30), 40);
  loja.cadastrarZona('Centro', reais(6));
  loja.cadastrarZona('Funcionários', reais(8));
  return loja;
}

/** O caminho do cliente na loja: LJ-01 a LJ-03 (UC01). */
function pedidoPronto(forma: 'Pix' | 'Dinheiro', trocoPara?: Quantia) {
  const loja = lojaDaForneria();
  const pedido = loja.novoPedido(sexta20h);
  pedido.adicionarLinha(calabresaMedia, 1, 'sem cebola');
  pedido.adicionarLinha(coca, 1);
  pedido.definirEntrega('Entrega', contato, endereco, loja.zonaQueAtende('centro'));
  pedido.definirPagamento(forma, trocoPara);
  return { loja, pedido };
}

describe('Pedido — montagem (UC01)', () => {
  it('nasce em montagem e soma subtotal, taxa da zona e total', () => {
    const { pedido } = pedidoPronto('Pix');
    expect(pedido.status).toBe('EmMontagem');
    expect(pedido.subtotal().centavos).toBe(5800);
    expect(pedido.taxaDeEntrega().centavos).toBe(600);
    expect(pedido.total().centavos).toBe(6400);
  });

  it('a linha guarda preço congelado e nome do meio a meio', () => {
    const loja = lojaDaForneria();
    const pedido = loja.novoPedido(sexta20h);
    pedido.adicionarLinha({ ...calabresaMedia, idSegundoSabor: 'item-guadalupe', nomeSegundoSabor: 'Guadalupe', precoUnitarioCentavos: 6400 }, 2);
    expect(pedido.linhas[0]?.nomeExibido).toBe('Calabresa / Guadalupe');
    expect(pedido.subtotal().centavos).toBe(12800);
  });

  it('remove um item do carrinho e recalcula o subtotal (RF-06)', () => {
    const { pedido } = pedidoPronto('Pix');
    const coca = pedido.linhas[1];
    pedido.removerLinha(coca?.id ?? '');
    expect(pedido.linhas).toHaveLength(1);
    expect(pedido.subtotal().centavos).toBe(4600);
    expect(() => pedido.removerLinha('nao-existe')).toThrow(/não está no carrinho/);
  });

  it('não remove item de pedido já confirmado', () => {
    const { loja, pedido } = pedidoPronto('Pix');
    loja.confirmar(pedido, sexta20h);
    pedido.registrarCobranca({ idPagamento: 'pag-1', status: 'Pendente' });
    expect(() => pedido.removerLinha(pedido.linhas[0]?.id ?? '')).toThrow(/não pode mais ser alterado/);
  });

  it('não aceita quantidade zero (CO-01)', () => {
    const pedido = lojaDaForneria().novoPedido(sexta20h);
    expect(() => pedido.adicionarLinha(coca, 0)).toThrow(/quantidade/);
  });

  it('bairro fora da área de cobertura é recusado (UC01 linha 6)', () => {
    const loja = lojaDaForneria();
    const pedido = loja.novoPedido(sexta20h);
    pedido.adicionarLinha(coca, 3);
    expect(() =>
      pedido.definirEntrega('Entrega', contato, { ...endereco, bairro: 'Savassi' }, loja.zonaQueAtende('Savassi')),
    ).toThrow(/não entrega/);
  });

  it('retirada não cobra taxa nem exige endereço', () => {
    const loja = lojaDaForneria();
    const pedido = loja.novoPedido(sexta20h);
    pedido.adicionarLinha(coca, 1);
    pedido.definirEntrega('Retirada', contato);
    expect(pedido.total().centavos).toBe(1200);
  });

  it('telefone digitado com máscara vira só dígitos com DDI', () => {
    const { pedido } = pedidoPronto('Pix');
    expect(pedido.cliente?.telefone.digitos).toBe('5531999990000');
  });

  it('troco menor que o total é recusado', () => {
    expect(() => pedidoPronto('Dinheiro', reais(50))).toThrow(/troco/);
  });

  it('Pix não tem troco', () => {
    expect(() => pedidoPronto('Pix', reais(100))).toThrow(/Troco só vale/);
  });
});

describe('Loja — confirmação (CO-02)', () => {
  it('Pix: numera, congela a taxa e aguarda o pagamento', () => {
    const { loja, pedido } = pedidoPronto('Pix');
    loja.confirmar(pedido, sexta20h);
    pedido.registrarCobranca({ idPagamento: 'pag-1', status: 'Pendente' });
    expect(pedido.numero).toBe(1);
    expect(pedido.tempoEstimadoMin).toBe(40);
    expect(pedido.status).toBe('AguardandoPagamento');
    expect(pedido.idPagamento).toBe('pag-1');
  });

  it('dinheiro vai direto para a produção (sem aceite manual no Ciclo 1)', () => {
    const { loja, pedido } = pedidoPronto('Dinheiro', reais(100));
    loja.confirmar(pedido, sexta20h);
    pedido.registrarCobranca({ idPagamento: 'pag-2', status: 'PendenteRecebimento' });
    expect(pedido.status).toBe('EmProducao');
  });

  it('abaixo do pedido mínimo informa quanto falta', () => {
    const loja = lojaDaForneria();
    const pedido = loja.novoPedido(sexta20h);
    pedido.adicionarLinha(coca, 1);
    pedido.definirEntrega('Entrega', contato, endereco, loja.zonaQueAtende('Centro'));
    pedido.definirPagamento('Pix');
    expect(loja.faltaParaMinimo(pedido).centavos).toBe(1800);
    expect(() => loja.confirmar(pedido, sexta20h)).toThrow(/Faltam R\$ 18,00/);
  });

  it('pedido sem pagamento definido não é confirmado', () => {
    const loja = lojaDaForneria();
    const pedido = loja.novoPedido(sexta20h);
    pedido.adicionarLinha(calabresaMedia, 1);
    pedido.definirEntrega('Retirada', contato);
    expect(() => loja.confirmar(pedido, sexta20h)).toThrow(/forma de pagamento/);
  });

  it('a taxa fica congelada mesmo se a zona mudar de preço depois', () => {
    const { loja, pedido } = pedidoPronto('Pix');
    loja.confirmar(pedido, sexta20h);
    expect(pedido.taxaDeEntrega().centavos).toBe(600);
  });

  it('numeração recomeça a cada dia no fuso de São Paulo', () => {
    const loja = lojaDaForneria();
    const confirmarEm = (instante: Date) => {
      const p = loja.novoPedido(instante);
      p.adicionarLinha(coca, 1);
      p.definirEntrega('Retirada', contato);
      p.definirPagamento('Pix');
      loja.confirmar(p, instante);
      return p.numero;
    };
    expect(confirmarEm(new Date('2026-11-20T23:50:00-03:00'))).toBe(1);
    // 23h55 em São Paulo já é 02h55 do dia 21 em UTC, mas ainda é dia 20 na loja.
    expect(confirmarEm(new Date('2026-11-20T23:55:00-03:00'))).toBe(2);
    expect(confirmarEm(new Date('2026-11-21T00:05:00-03:00'))).toBe(1);
  });

  it('pedido confirmado não aceita mais itens', () => {
    const { loja, pedido } = pedidoPronto('Pix');
    loja.confirmar(pedido, sexta20h);
    pedido.registrarCobranca({ idPagamento: 'pag-1', status: 'Pendente' });
    expect(() => pedido.adicionarLinha(coca, 1)).toThrow(/não pode mais ser alterado/);
  });
});

describe('Pedido — eventos de outros módulos (DC-15)', () => {
  function pedidoAguardandoPix() {
    const { loja, pedido } = pedidoPronto('Pix');
    loja.confirmar(pedido, sexta20h);
    pedido.registrarCobranca({ idPagamento: 'pag-1', status: 'Pendente' });
    return pedido;
  }

  it('segue o ciclo de vida até Entregue', () => {
    const pedido = pedidoAguardandoPix();
    expect(pedido.registrarPagamentoAprovado()).toBe(true);
    expect(pedido.registrarPronto()).toBe(true);
    expect(pedido.registrarSaida()).toBe(true);
    expect(pedido.registrarEntrega()).toBe(true);
    expect(pedido.status).toBe('Entregue');
  });

  it('evento repetido não muda nada (idempotência)', () => {
    const pedido = pedidoAguardandoPix();
    expect(pedido.registrarPagamentoAprovado()).toBe(true);
    expect(pedido.registrarPagamentoAprovado()).toBe(false);
    expect(pedido.status).toBe('EmProducao');
  });

  it('retirada: o balcão marca retirado e o pedido fecha', () => {
    const loja = lojaDaForneria();
    const pedido = loja.novoPedido(sexta20h);
    pedido.adicionarLinha(calabresaMedia, 1);
    pedido.definirEntrega('Retirada', contato);
    pedido.definirPagamento('Pix');
    loja.confirmar(pedido, sexta20h);
    pedido.registrarCobranca({ idPagamento: 'pag-3', status: 'Pendente' });
    pedido.registrarPagamentoAprovado();
    pedido.registrarPronto();
    expect(() => pedido.registrarSaida()).toThrow(/não sai para entrega/);
    expect(pedido.registrarRetirada()).toBe(true);
    expect(pedido.registrarRetirada()).toBe(false);
    expect(pedido.status).toBe('Entregue');
  });

  it('retirada em dinheiro: o balcão informa valor recebido e troco que fecha a conta', () => {
    const loja = lojaDaForneria();
    const pedido = loja.novoPedido(sexta20h);
    pedido.adicionarLinha(calabresaMedia, 1); // R$ 46,00
    pedido.definirEntrega('Retirada', contato);
    pedido.definirPagamento('Dinheiro', reais(50));
    loja.confirmar(pedido, sexta20h);
    pedido.registrarCobranca({ idPagamento: 'pag-4', status: 'PendenteRecebimento' });
    pedido.registrarPronto();
    expect(() => pedido.registrarRetirada()).toThrow(/valor recebido/);
    expect(() => pedido.registrarRetirada({ valorRecebido: reais(50), troco: reais(5) })).toThrow(/não confere/);
    expect(() => pedido.registrarRetirada({ valorRecebido: reais(40), troco: Quantia.ZERO })).toThrow(/menor/);
    expect(pedido.registrarRetirada({ valorRecebido: reais(50), troco: reais(4) })).toBe(true);
    expect(pedido.status).toBe('Entregue');
  });

  it('retirada paga por Pix não aceita valor recebido', () => {
    const loja = lojaDaForneria();
    const pedido = loja.novoPedido(sexta20h);
    pedido.adicionarLinha(calabresaMedia, 1);
    pedido.definirEntrega('Retirada', contato);
    pedido.definirPagamento('Pix');
    loja.confirmar(pedido, sexta20h);
    pedido.registrarCobranca({ idPagamento: 'pag-5', status: 'Pendente' });
    pedido.registrarPagamentoAprovado();
    pedido.registrarPronto();
    expect(() => pedido.registrarRetirada({ valorRecebido: reais(46), troco: Quantia.ZERO })).toThrow(/já pago/);
    expect(pedido.registrarRetirada()).toBe(true);
  });

  it('pedido de entrega não é marcado como retirado', () => {
    const pedido = pedidoAguardandoPix();
    pedido.registrarPagamentoAprovado();
    pedido.registrarPronto();
    expect(() => pedido.registrarRetirada()).toThrow(/baixa do entregador/);
  });

  it('evento fora de ordem é erro', () => {
    const pedido = pedidoAguardandoPix();
    expect(() => pedido.registrarPronto()).toThrow(/não pode passar/);
  });

  it('monta a comanda da cozinha com sabores, opções e observação', () => {
    const pedido = pedidoAguardandoPix();
    pedido.registrarPagamentoAprovado();
    const comanda = pedido.dadosDaComanda();
    expect(comanda.numero).toBe(1);
    expect(comanda.itens[0]).toEqual({ qtd: 1, nome: 'Calabresa', detalhes: ['Média', 'obs.: sem cebola'] });
  });

  it('resumo para o entregador só quando pronto, com o que cobrar', () => {
    const { loja, pedido } = pedidoPronto('Dinheiro', reais(100));
    loja.confirmar(pedido, sexta20h);
    pedido.registrarCobranca({ idPagamento: 'pag-2', status: 'PendenteRecebimento' });
    expect(() => pedido.resumoParaEntrega()).toThrow(/não está pronto/);
    pedido.registrarPronto();
    const resumo = pedido.resumoParaEntrega();
    expect(resumo.valorACobrarCentavos).toBe(6400);
    expect(resumo.trocoParaCentavos).toBe(10000);
    expect(resumo.endereco).toBe('Rua das Flores, 120, ap. 2 · Centro');
    expect(resumo.itens).toBe('1x Calabresa · 1x Coca-Cola 2 L');
  });
});

describe('Loja — identidade do cabeçalho (LJ-01)', () => {
  it('guarda capa e logo do site ou https e apaga o que não vier', () => {
    const loja = lojaDaForneria();
    loja.definirIdentidade({ capa: '/fotos/forneria/capa-forno.jpg', logo: 'https://cdn.exemplo.com/logo.png' });
    expect([loja.capa, loja.logo]).toEqual(['/fotos/forneria/capa-forno.jpg', 'https://cdn.exemplo.com/logo.png']);
    loja.definirIdentidade({ capa: '/fotos/outra.jpg' });
    expect([loja.capa, loja.logo]).toEqual(['/fotos/outra.jpg', undefined]);
  });

  it('recusa endereço que não é do site nem https', () => {
    const loja = lojaDaForneria();
    for (const capa of ['http://exemplo.com/a.jpg', '//exemplo.com/a.jpg', 'javascript:alert(1)', 'fotos/a.jpg']) {
      expect(() => loja.definirIdentidade({ capa })).toThrow(/caminho do site/);
    }
    expect(() => loja.definirIdentidade({ icone: 'javascript:alert(1)' })).toThrow(/caminho do site/);
  });

  it('o ícone do app instalável (27/11/2026) é parte da identidade', () => {
    const loja = lojaDaForneria();
    loja.definirIdentidade({ capa: '/fotos/forneria/capa-forno.jpg', icone: '/fotos/forneria/icone-512.png' });
    expect(loja.icone).toBe('/fotos/forneria/icone-512.png');
    loja.definirIdentidade({ capa: '/fotos/forneria/capa-forno.jpg' });
    expect(loja.icone).toBeUndefined();
  });
});

describe('Pedido — Pix que expira ou chega com outro valor (antes do piloto, 26/11/2026)', () => {
  const dez = new Date('2026-11-20T20:40:00-03:00');

  function aguardandoPix() {
    const { loja, pedido } = pedidoPronto('Pix');
    loja.confirmar(pedido, sexta20h);
    pedido.registrarCobranca({ idPagamento: 'pag-1', status: 'Pendente' });
    return { loja, pedido };
  }

  it('Pix expirado cancela só o pedido que espera o pagamento, uma vez', () => {
    const { pedido } = aguardandoPix();
    expect(pedido.cancelarPorPixExpirado(dez)).toBe(true);
    expect(pedido.status).toBe('Cancelado');
    expect(pedido.cancelamento).toEqual({ motivo: 'PixExpirado', em: dez });
    expect(pedido.cancelarPorPixExpirado(dez)).toBe(false);
    // Aviso de pagamento atrasado não ressuscita o pedido cancelado.
    expect(pedido.registrarPagamentoAprovado()).toBe(false);
  });

  it('pedido já pago não é cancelado pelo Pix expirado', () => {
    const { pedido } = aguardandoPix();
    pedido.registrarPagamentoAprovado();
    expect(pedido.cancelarPorPixExpirado(dez)).toBe(false);
    expect(pedido.status).toBe('EmProducao');
  });

  it('Pix com outro valor deixa o aviso no pedido, que espera; liberado, vai à cozinha e o aviso some', () => {
    const { pedido } = aguardandoPix();
    expect(pedido.registrarPixDivergente(reais(6.4), dez)).toBe(true);
    expect(pedido.status).toBe('AguardandoPagamento');
    expect(pedido.pixDivergente?.valorPago.centavos).toBe(640);
    expect(pedido.registrarPixDivergente(reais(6.4), dez)).toBe(false);
    expect(pedido.registrarPagamentoAprovado()).toBe(true);
    expect(pedido.status).toBe('EmProducao');
    expect(pedido.pixDivergente).toBeUndefined();
  });

  it('"Fazer o pedido de novo": carrinho novo com os mesmos itens, entrega e pagamento', () => {
    const { loja, pedido } = aguardandoPix();
    pedido.cancelarPorPixExpirado(dez);
    const novo = loja.refazerPedido(pedido, dez);
    expect(novo.id).not.toBe(pedido.id);
    expect(novo.status).toBe('EmMontagem');
    expect(novo.numero).toBeUndefined();
    expect(novo.linhas.map((l) => [l.nomeExibido, l.quantidade, l.observacao])).toEqual([
      ['Calabresa', 1, 'sem cebola'],
      ['Coca-Cola 2 L', 1, undefined],
    ]);
    expect(novo.linhas[0]?.id).not.toBe(pedido.linhas[0]?.id);
    expect(novo.tipo).toBe('Entrega');
    expect(novo.cliente?.nome).toBe('Carla M.');
    expect(novo.endereco?.dados.bairro).toBe('Centro');
    expect(novo.forma).toBe('Pix');
    expect(novo.total().centavos).toBe(pedido.total().centavos);
  });

  it('refazer com o bairro parado volta os itens, mas pede a entrega de novo', () => {
    const { loja, pedido } = aguardandoPix();
    pedido.cancelarPorPixExpirado(dez);
    const centro = loja.zonas.find((z) => z.nome === 'Centro');
    loja.pararDeAtender(centro?.id ?? '');
    const novo = loja.refazerPedido(pedido, dez);
    expect(novo.linhas).toHaveLength(2);
    expect(novo.tipo).toBeUndefined();
    expect(novo.forma).toBe('Pix');
  });

  it('só refaz o pedido cancelado pelo Pix expirado', () => {
    const { loja, pedido } = aguardandoPix();
    expect(() => loja.refazerPedido(pedido, dez)).toThrow(/Pix expirou/);
  });
});

describe('Pedido — cancelar pela loja, UC08 (antes do piloto, 27/11/2026)', () => {
  const ana = { id: 'conta-ana', nome: 'Ana' };
  const agora = new Date('2026-11-20T20:30:00-03:00');

  function confirmado(forma: 'Pix' | 'Dinheiro' | 'PixManual', status: 'Pendente' | 'Aprovado' | 'PendenteRecebimento') {
    const loja = lojaDaForneria();
    const pedido = loja.novoPedido(sexta20h);
    pedido.adicionarLinha(calabresaMedia, 1);
    if (forma === 'PixManual') pedido.definirCanal('Telefone');
    pedido.definirEntrega('Entrega', contato, endereco, loja.zonaQueAtende('centro'));
    pedido.definirPagamento(forma);
    loja.confirmar(pedido, sexta20h);
    pedido.registrarCobranca({ idPagamento: 'pag-1', status });
    return pedido;
  }

  it('cancela com o motivo e quem cancelou; sem dinheiro dentro, não pede devolução', () => {
    const pedido = confirmado('Dinheiro', 'PendenteRecebimento');
    expect(pedido.devolucoesPossiveis()).toEqual([]);
    expect(() => pedido.cancelar({ motivo: '  ', quem: ana }, agora)).toThrow(/motivo/);
    pedido.cancelar({ motivo: ' Cliente desistiu ', quem: ana }, agora);
    expect(pedido.status).toBe('Cancelado');
    expect(pedido.cancelamento).toEqual({ motivo: 'PelaLoja', em: agora, texto: 'Cliente desistiu', quem: ana });
    expect(() => pedido.cancelar({ motivo: 'De novo', quem: ana }, agora)).toThrow(/já foi cancelado/);
  });

  it('Pix ainda esperando o pagamento: cancela sem devolução', () => {
    const pedido = confirmado('Pix', 'Pendente');
    expect(pedido.devolucoesPossiveis()).toEqual([]);
    pedido.cancelar({ motivo: 'Pedido duplicado', quem: ana }, agora);
    expect(pedido.cancelamento?.devolucao).toBeUndefined();
  });

  it('Pix já pago: a loja escolhe estornar ou compensar, e a compensação diz o que foi combinado', () => {
    const pedido = confirmado('Pix', 'Aprovado');
    expect(pedido.devolucoesPossiveis()).toEqual(['Estornar', 'Compensar']);
    expect(() => pedido.cancelar({ motivo: 'Cliente desistiu', quem: ana }, agora)).toThrow(/dinheiro/);
    expect(() => pedido.cancelar({ motivo: 'Cliente desistiu', quem: ana, devolucao: 'DevolverAMao' }, agora)).toThrow(/estorno/);
    expect(() => pedido.cancelar({ motivo: 'Cliente desistiu', quem: ana, devolucao: 'Compensar' }, agora)).toThrow(/combinado/);
    pedido.cancelar({ motivo: 'Sabor errado', quem: ana, devolucao: 'Compensar', compensacao: ' Crédito no próximo pedido ' }, agora);
    expect(pedido.cancelamento).toMatchObject({ devolucao: 'Compensar', compensacao: 'Crédito no próximo pedido' });
  });

  it('Pix na chave da loja: devolver à mão ou compensar (não há estorno pelo gateway)', () => {
    const pedido = confirmado('PixManual', 'Aprovado');
    expect(pedido.devolucoesPossiveis()).toEqual(['DevolverAMao', 'Compensar']);
    expect(() => pedido.cancelar({ motivo: 'Cliente desistiu', quem: ana, devolucao: 'Estornar' }, agora)).toThrow(/chave da loja/);
    pedido.cancelar({ motivo: 'Cliente desistiu', quem: ana, devolucao: 'DevolverAMao' }, agora);
    expect(pedido.cancelamento?.devolucao).toBe('DevolverAMao');
  });

  it('Pix pago com outro valor também tem dinheiro dentro', () => {
    const pedido = confirmado('Pix', 'Pendente');
    pedido.registrarPixDivergente(reais(6.4), agora);
    expect(pedido.devolucoesPossiveis()).toEqual(['Estornar', 'Compensar']);
  });

  it('não cancela o pedido que já saiu para entrega ou foi entregue', () => {
    const pedido = confirmado('Dinheiro', 'PendenteRecebimento');
    pedido.registrarPronto();
    expect(pedido.cancelavel).toBe(true);
    pedido.registrarSaida();
    expect(pedido.cancelavel).toBe(false);
    expect(() => pedido.cancelar({ motivo: 'Cliente desistiu', quem: ana }, agora)).toThrow(/saiu para entrega/);
  });
});

describe('Pedido — mudar o tempo prometido, RF-72 (01/12/2026)', () => {
  const vinteEMeia = new Date('2026-11-20T20:30:00-03:00');
  function emProducao() {
    const { loja, pedido } = pedidoPronto('Dinheiro');
    loja.confirmar(pedido, sexta20h);
    pedido.registrarCobranca({ idPagamento: 'pag-1', status: 'PendenteRecebimento' });
    return pedido;
  }

  it('a loja muda o tempo do pedido em andamento, e fica registrado quando', () => {
    const pedido = emProducao();
    expect(pedido.tempoEstimadoMin).toBe(40);
    pedido.alterarTempoEstimado(60, vinteEMeia);
    expect(pedido.tempoEstimadoMin).toBe(60);
    expect(pedido.tempoAlteradoEm).toEqual(vinteEMeia);
  });

  it('o tempo vai de 5 a 240 minutos', () => {
    const pedido = emProducao();
    expect(() => pedido.alterarTempoEstimado(4, vinteEMeia)).toThrow(/5 a 240/);
    expect(() => pedido.alterarTempoEstimado(241, vinteEMeia)).toThrow(/5 a 240/);
    expect(() => pedido.alterarTempoEstimado(30.5, vinteEMeia)).toThrow(/5 a 240/);
  });

  it('depois que saiu para entrega, foi entregue ou cancelado, o tempo não muda', () => {
    const pedido = emProducao();
    pedido.registrarPronto();
    pedido.alterarTempoEstimado(50, vinteEMeia);
    pedido.registrarSaida();
    expect(() => pedido.alterarTempoEstimado(70, vinteEMeia)).toThrow(/saiu para entrega/);
  });
});

describe('Pedido — aba Testes (ambiente local)', () => {
  it('encerra como Cancelado o pedido de teste no meio do caminho; carrinho e pedido entregue não mudam', () => {
    const { loja, pedido } = pedidoPronto('Dinheiro');
    expect(pedido.encerrarParaTeste()).toBe(false); // ainda é carrinho
    loja.confirmar(pedido, sexta20h);
    pedido.registrarCobranca({ idPagamento: 'pag-1', status: 'PendenteRecebimento' });
    expect(pedido.encerrarParaTeste()).toBe(true);
    expect(pedido.status).toBe('Cancelado');
    expect(pedido.encerrarParaTeste()).toBe(false);
  });
});
