import type { ItemCotado, PromocoesDoPedido } from '@comanda/contratos';
import { describe, expect, it } from 'vitest';
import { Quantia } from '../../../comum/dominio/quantia';
import { Loja } from './loja';

const reais = Quantia.deReais;
const sexta20h = new Date('2026-11-20T20:00:00-03:00');

const pizza = (idItem: string, nome: string, centavos: number): ItemCotado => ({
  idItem,
  nome,
  precoUnitarioCentavos: centavos,
  precoBaseCentavos: centavos,
  opcoesAplicadas: [],
});
const guadalupeG = pizza('guadalupe', 'Guadalupe', 6900);
const calabresaG = pizza('calabresa', 'Calabresa', 4900);
const coca = pizza('coca', 'Coca-Cola 2 L', 1200);
/** Calabresa G na "Terça da pizza" (R$ 49 por R$ 39). */
const calabresaNaTerca = (preco = 3900, acumula = false): ItemCotado => ({
  ...calabresaG,
  precoUnitarioCentavos: preco,
  precoBaseCentavos: preco,
  precoSemPromocaoCentavos: 4900,
  promocoes: [{ id: 'terca', nome: 'Terça da pizza', acumula }],
});

const segundaPizza = (dados: Partial<PromocoesDoPedido['segundaPizza'][number]> = {}): PromocoesDoPedido => ({
  segundaPizza: [
    { id: 'segunda', nome: '2ª pizza 50%', acumula: false, idsItens: ['calabresa', 'guadalupe'], forma: 'Percentual', valor: 50, ...dados },
  ],
});

function pedidoCom(promocoes: PromocoesDoPedido, ...linhas: [ItemCotado, number][]) {
  const loja = Loja.criar('tenant-forneria', 'Forneria Guadalupe', sexta20h);
  loja.definirRegrasDeEntrega(reais(30), 40);
  loja.cadastrarZona('Centro', reais(6));
  const pedido = loja.novoPedido(sexta20h);
  for (const [item, quantidade] of linhas) pedido.adicionarLinha(item, quantidade);
  pedido.atualizarPromocoes(promocoes);
  return { loja, pedido };
}

describe('Pedido — 2ª pizza com desconto (RF-82)', () => {
  it('desconto na mais barata do par; a pizza sem par paga inteira', () => {
    const { pedido } = pedidoCom(segundaPizza(), [guadalupeG, 1], [calabresaG, 1], [coca, 1]);
    expect(pedido.subtotal().centavos).toBe(13000);
    expect(pedido.descontos().map((d) => [d.nome, d.valor.centavos])).toEqual([['2ª pizza 50%', 2450]]);
    expect(pedido.valorDosItens().centavos).toBe(10550);

    const tres = pedidoCom(segundaPizza(), [guadalupeG, 1], [calabresaG, 2]).pedido;
    expect(tres.descontos()[0]?.valor.centavos).toBe(2450); // pares: (69, 49) e a outra 49 sozinha
  });

  it('as pizzas formam pares da mais cara para a mais barata', () => {
    const { pedido } = pedidoCom(segundaPizza(), [calabresaG, 2], [guadalupeG, 2]);
    // pares (69, 69) e (49, 49): 34,50 + 24,50
    expect(pedido.descontos()[0]?.valor.centavos).toBe(5900);
  });

  it('a borda não entra na conta do desconto; o valor fixo não passa do preço da pizza', () => {
    const comBorda: ItemCotado = { ...calabresaG, precoUnitarioCentavos: 5900 };
    expect(pedidoCom(segundaPizza(), [guadalupeG, 1], [comBorda, 1]).pedido.descontos()[0]?.valor.centavos).toBe(2450);
    const fixo = segundaPizza({ forma: 'ValorFixo', valor: 10000 });
    expect(pedidoCom(fixo, [guadalupeG, 1], [calabresaG, 1]).pedido.descontos()[0]?.valor.centavos).toBe(4900);
  });

  it('sem acúmulo, a pizza em promoção fica com o que for mais barato para o cliente', () => {
    // Manter R$ 39 dá 39 + 69 = 108; trocar pela 2ª pizza dá 49 + 69 − 24,50 = 93,50.
    const trocou = pedidoCom(segundaPizza(), [calabresaNaTerca(), 1], [guadalupeG, 1]).pedido;
    expect(trocou.valorDosItens().centavos).toBe(9350);
    expect(trocou.usaPromocaoNaLinha(trocou.linhas[0]?.id ?? '')).toBe(false);

    // Com a pizza a R$ 20, manter a promoção (20 + 69 = 89) é melhor.
    const manteve = pedidoCom(segundaPizza(), [calabresaNaTerca(2000), 1], [guadalupeG, 1]).pedido;
    expect(manteve.valorDosItens().centavos).toBe(8900);
    expect(manteve.descontos()).toEqual([]);
    expect(manteve.economia().centavos).toBe(2900);
  });

  it('marcada "acumula", a pizza entra no par com o preço promocional', () => {
    const { pedido } = pedidoCom(segundaPizza({ acumula: true }), [calabresaNaTerca(), 1], [guadalupeG, 1]);
    // (69, 39): 50% de 39 = 19,50 → 108 − 19,50
    expect(pedido.valorDosItens().centavos).toBe(8850);
    expect(pedido.economia().centavos).toBe(1000 + 1950);
  });
});

describe('Pedido — combo (RF-81)', () => {
  const combo: ItemCotado = {
    idItem: 'combo-familia',
    nome: 'Combo Família',
    precoUnitarioCentavos: 6500,
    precoBaseCentavos: 5500,
    opcoesAplicadas: [{ idOpcao: 'catupiry', nome: 'Catupiry', precoCobradoCentavos: 1000 }],
    componentes: [
      { nome: 'Calabresa (Grande)', detalhes: ['Catupiry'] },
      { nome: 'Coca-Cola 2 L', detalhes: [] },
    ],
  };

  it('a cozinha recebe o combo desmembrado, com o nome do combo', () => {
    const { loja, pedido } = pedidoCom({ segundaPizza: [] }, [combo, 1]);
    pedido.definirEntrega('Retirada', { nome: 'Carla M.', telefone: '(31) 99999-0000' });
    pedido.definirPagamento('Dinheiro');
    loja.confirmar(pedido, sexta20h);
    pedido.registrarCobranca({ idPagamento: 'pag-1', status: 'PendenteRecebimento' });
    expect(pedido.dadosDaComanda().itens).toEqual([
      { qtd: 1, nome: 'Combo Família', detalhes: ['Calabresa (Grande) · Catupiry', 'Coca-Cola 2 L'] },
    ]);
  });

  it('o combo tem preço fechado: não entra nos pares da 2ª pizza', () => {
    const { pedido } = pedidoCom(segundaPizza(), [combo, 1], [calabresaG, 1]);
    expect(pedido.descontos()).toEqual([]);
    expect(pedido.valorDosItens().centavos).toBe(6500 + 4900);
  });
});

describe('Pedido — entrega grátis e pedido mínimo com promoção (RF-82)', () => {
  const contato = { nome: 'Carla M.', telefone: '(31) 99999-0000' };
  const endereco = { logradouro: 'Rua das Flores', numero: '120', bairro: 'Centro' };
  const freteGratis = (aPartirDeCentavos: number): PromocoesDoPedido => ({
    ...segundaPizza(),
    entregaGratis: { id: 'frete', nome: 'Entrega grátis', aPartirDeCentavos },
  });

  it('zera a taxa quando os itens, já com desconto, chegam ao valor', () => {
    const { loja, pedido } = pedidoCom(freteGratis(10000), [guadalupeG, 1], [calabresaG, 1]);
    pedido.definirEntrega('Entrega', contato, endereco, loja.zonaQueAtende('Centro'));
    pedido.atualizarPromocoes(freteGratis(10000));
    // 118 − 24,50 = 93,50: não chega a 100
    expect(pedido.taxaDeEntrega().centavos).toBe(600);
    expect(pedido.total().centavos).toBe(9950);

    pedido.adicionarLinha(coca, 1);
    expect(pedido.taxaDeEntrega().centavos).toBe(0);
    expect(pedido.total().centavos).toBe(10550);
    expect(pedido.economia().centavos).toBe(2450 + 600);
  });

  it('o pedido mínimo olha o valor dos itens depois do desconto', () => {
    const { loja, pedido } = pedidoCom(segundaPizza({ valor: 100 }), [calabresaG, 1], [pizza('guadalupe', 'Guadalupe', 1000), 1]);
    pedido.definirEntrega('Entrega', contato, endereco, loja.zonaQueAtende('Centro'));
    // 49 + 10 − 10 (2ª grátis) = 49: acima do mínimo de 30
    expect(loja.faltaParaMinimo(pedido).centavos).toBe(0);
    const pouco = pedidoCom(segundaPizza({ valor: 100 }), [pizza('calabresa', 'Calabresa', 2000), 1], [pizza('guadalupe', 'G', 2000), 1]);
    pouco.pedido.definirEntrega('Entrega', contato, endereco, pouco.loja.zonaQueAtende('Centro'));
    expect(pouco.loja.faltaParaMinimo(pouco.pedido).centavos).toBe(1000);
  });

  it('depois da confirmação, as promoções do pedido não mudam', () => {
    const { loja, pedido } = pedidoCom(freteGratis(5000), [guadalupeG, 1], [calabresaG, 1]);
    pedido.definirEntrega('Entrega', contato, endereco, loja.zonaQueAtende('Centro'));
    pedido.definirPagamento('Dinheiro');
    loja.confirmar(pedido, sexta20h);
    expect(pedido.taxaDeEntrega().centavos).toBe(0);
    expect(() => pedido.atualizarPromocoes({ segundaPizza: [] })).toThrow('já foi confirmado');
    expect(pedido.total().centavos).toBe(9350);
  });
});

describe('Pedido — canal de origem (RF-69, regra 11)', () => {
  it('a cozinha recebe o canal; a loja online é Site e o painel marca os outros', () => {
    const { loja, pedido } = pedidoCom({ segundaPizza: [] }, [calabresaG, 1]);
    expect(pedido.canal).toBe('Site');
    pedido.definirCanal('WhatsApp');
    pedido.definirEntrega('Retirada', { nome: 'Carla M.', telefone: '(31) 99999-0000' });
    pedido.definirPagamento('Dinheiro');
    loja.confirmar(pedido, sexta20h);
    pedido.registrarCobranca({ idPagamento: 'pag-1', status: 'PendenteRecebimento' });
    expect(pedido.dadosDaComanda().canal).toBe('WhatsApp');
    expect(() => pedido.definirCanal('Balcão')).toThrow('não pode mais ser alterado');
  });
});
