import { describe, expect, it } from 'vitest';
import { momentoNaLoja } from '../../../comum/dominio/data';
import { Quantia } from '../../../comum/dominio/quantia';
import { Cardapio } from './cardapio';
import { type DadosDaPromocao, Promocao } from './promocao';

const reais = Quantia.deReais;
const TODO_DIA = [0, 1, 2, 3, 4, 5, 6];
/** Horário de São Paulo. */
const em = (texto: string) => new Date(`${texto}-03:00`);
/** Sexta, 20/11/2026, 20h. */
const sexta20h = em('2026-11-20T20:00:00');
/** Terça, 24/11/2026, 20h. */
const terca20h = em('2026-11-24T20:00:00');

function cardapioDaForneria() {
  const c = Cardapio.criar('tenant-forneria');
  const pT = c.cadastrarOpcao('Pequena', 'Tamanho', reais(43), 'Tradicionais');
  const gT = c.cadastrarOpcao('Grande', 'Tamanho', reais(49), 'Tradicionais');
  const pE = c.cadastrarOpcao('Pequena', 'Tamanho', reais(60), 'Especiais');
  const gE = c.cadastrarOpcao('Grande', 'Tamanho', reais(69), 'Especiais');
  const catupiry = c.cadastrarOpcao('Catupiry', 'Borda', reais(10));
  const tradicionais = c.salvarCategoria(undefined, 'Pizzas tradicionais', 2);
  const especiais = c.salvarCategoria(undefined, 'Especiais do chef', 1);
  const bebidas = c.salvarCategoria(undefined, 'Bebidas', 3);
  const calabresa = c.salvarItem(tradicionais.id, undefined, {
    nome: 'Calabresa',
    admiteMeioAMeio: true,
    idsOpcoes: [pT.id, gT.id, catupiry.id],
  });
  const marguerita = c.salvarItem(tradicionais.id, undefined, {
    nome: 'Marguerita',
    admiteMeioAMeio: true,
    idsOpcoes: [pT.id, gT.id],
  });
  const guadalupe = c.salvarItem(especiais.id, undefined, {
    nome: 'Guadalupe',
    admiteMeioAMeio: true,
    idsOpcoes: [pE.id, gE.id],
  });
  const coca = c.salvarItem(bebidas.id, undefined, { nome: 'Coca-Cola 2 L', preco: reais(12), admiteMeioAMeio: false, idsOpcoes: [] });
  return { c, gT, gE, catupiry, calabresa, marguerita, guadalupe, coca, tradicionais, especiais, bebidas };
}

function promocao(dados: Partial<DadosDaPromocao>): DadosDaPromocao {
  return {
    nome: 'Promoção',
    tipo: 'Preco',
    forma: 'Percentual',
    valor: 10,
    idsCategorias: [],
    idsItens: [],
    vigencia: { dias: TODO_DIA },
    acumula: false,
    ativa: true,
    ...dados,
  };
}

describe('Promoção — quando vale (RF-82, regra 2)', () => {
  const valeEm = (dados: Partial<DadosDaPromocao>, instante: Date) =>
    Promocao.criar(promocao({ idsItens: ['x'], ...dados })).valeEm(momentoNaLoja(instante));

  it('dia da semana e horário no relógio da loja', () => {
    const terca = { vigencia: { dias: [2], das: '18:00', ate: '23:00' } };
    expect(valeEm(terca, terca20h)).toBe(true);
    expect(valeEm(terca, em('2026-11-24T23:00:00'))).toBe(false);
    expect(valeEm(terca, em('2026-11-24T17:59:00'))).toBe(false);
    expect(valeEm(terca, sexta20h)).toBe(false);
  });

  it('faixa que passa da meia-noite vale até a madrugada do dia seguinte', () => {
    const sexta = { vigencia: { dias: [5], das: '22:00', ate: '01:00' } };
    expect(valeEm(sexta, em('2026-11-20T23:30:00'))).toBe(true);
    expect(valeEm(sexta, em('2026-11-21T00:30:00'))).toBe(true);
    expect(valeEm(sexta, em('2026-11-21T01:00:00'))).toBe(false);
    expect(valeEm(sexta, em('2026-11-20T00:30:00'))).toBe(false);
  });

  it('período de/até, inclusive, e pausa pela loja', () => {
    const novembro = { vigencia: { dias: TODO_DIA, inicio: '2026-11-20', fim: '2026-11-22' } };
    expect(valeEm(novembro, sexta20h)).toBe(true);
    expect(valeEm(novembro, em('2026-11-22T23:59:00'))).toBe(true);
    expect(valeEm(novembro, em('2026-11-23T00:00:00'))).toBe(false);
    expect(valeEm({ ...novembro, ativa: false }, sexta20h)).toBe(false);
  });

  it('confere os dados do cadastro', () => {
    const criar = (dados: Partial<DadosDaPromocao>) => () => Promocao.criar(promocao({ idsItens: ['x'], ...dados }));
    expect(criar({ nome: '  ' })).toThrow('nome');
    expect(criar({ idsItens: [] })).toThrow('as categorias, os itens ou os combos');
    expect(criar({ valor: 100 })).toThrow('1% a 99%');
    expect(criar({ vigencia: { dias: [] } })).toThrow('pelo menos um dia');
    expect(criar({ vigencia: { dias: [1], das: '18:00' } })).toThrow('início e de fim');
    expect(criar({ vigencia: { dias: [1], inicio: '2026-11-30', fim: '2026-11-01' } })).toThrow('data final');
    expect(criar({ tipo: 'SegundaPizza', forma: 'Percentual', valor: 100 })().rotulo()).toBe('2ª pizza grátis');
    expect(criar({ tipo: 'SegundaPizza', forma: 'ValorFixo', valor: 1000 })().rotulo()).toBe('2ª pizza −R$ 10,00');
  });
});

describe('Cardápio — preço com promoção (RF-82, regras 1, 3 e 5)', () => {
  it('"Terça da pizza": grande tradicional por R$ 39 só na terça à noite', () => {
    const { c, calabresa, gT, catupiry, tradicionais } = cardapioDaForneria();
    c.cadastrarPromocao(
      promocao({
        nome: 'Terça da pizza',
        forma: 'PrecoFixo',
        valor: 3900,
        tamanho: 'Grande',
        idsCategorias: [tradicionais.id],
        vigencia: { dias: [2], das: '18:00', ate: '23:00' },
      }),
    );
    const naTerca = c.cotar(calabresa.id, [gT.id, catupiry.id], undefined, terca20h);
    expect(naTerca.precoUnitarioCentavos).toBe(4900); // 39 + borda 10
    expect(naTerca.precoBaseCentavos).toBe(3900);
    expect(naTerca.precoSemPromocaoCentavos).toBe(5900);
    expect(naTerca.promocoes?.map((p) => p.nome)).toEqual(['Terça da pizza']);

    const naSexta = c.cotar(calabresa.id, [gT.id], undefined, sexta20h);
    expect(naSexta.precoUnitarioCentavos).toBe(4900);
    expect(naSexta.promocoes).toBeUndefined();
  });

  it('sem acúmulo vale a de menor preço; "acumula" aplica por cima', () => {
    const { c, coca, bebidas } = cardapioDaForneria();
    c.cadastrarPromocao(promocao({ nome: '10% bebidas', valor: 10, idsCategorias: [bebidas.id] }));
    c.cadastrarPromocao(promocao({ nome: 'Coca por 10', forma: 'PrecoFixo', valor: 1000, idsItens: [coca.id] }));
    const cotado = c.cotar(coca.id, [], undefined, sexta20h);
    expect(cotado.precoUnitarioCentavos).toBe(1000);
    expect(cotado.promocoes?.map((p) => p.nome)).toEqual(['Coca por 10']);

    c.cadastrarPromocao(promocao({ nome: 'Clube 5%', valor: 5, idsItens: [coca.id], acumula: true }));
    const acumulado = c.cotar(coca.id, [], undefined, sexta20h);
    expect(acumulado.precoUnitarioCentavos).toBe(950);
    expect(acumulado.promocoes?.map((p) => p.nome)).toEqual(['Coca por 10', 'Clube 5%']);
  });

  it('no meio a meio, cada sabor entra com o seu preço promocional', () => {
    const { c, calabresa, guadalupe, gT, tradicionais } = cardapioDaForneria();
    c.cadastrarPromocao(promocao({ forma: 'PrecoFixo', valor: 3900, tamanho: 'Grande', idsCategorias: [tradicionais.id] }));
    // Calabresa G 39 (promoção) / Guadalupe G 69: vale o mais caro, sem promoção.
    const cotado = c.cotar(calabresa.id, [gT.id], guadalupe.id, sexta20h);
    expect(cotado.precoUnitarioCentavos).toBe(6900);
    expect(cotado.promocoes).toBeUndefined();
  });

  it('o cardápio mostra o preço riscado, o selo e a entrega grátis', () => {
    const { c, calabresa, tradicionais } = cardapioDaForneria();
    c.cadastrarPromocao(promocao({ nome: 'Terça da pizza', forma: 'PrecoFixo', valor: 3900, tamanho: 'Grande', idsCategorias: [tradicionais.id] }));
    c.cadastrarPromocao(promocao({ nome: '2ª pizza', tipo: 'SegundaPizza', forma: 'Percentual', valor: 50, idsCategorias: [tradicionais.id] }));
    c.cadastrarPromocao(promocao({ nome: 'Frete grátis', tipo: 'EntregaGratis', aPartirDeCentavos: 8000 }));

    const visao = c.visao(sexta20h);
    const item = visao.categorias.flatMap((cat) => cat.itens).find((i) => i.id === calabresa.id);
    expect(item?.precoCentavos).toBe(4300);
    expect(item?.precoPromocionalCentavos).toBe(3900); // a grande ficou mais barata que a pequena
    expect(item?.opcoes.find((o) => o.nome === 'Grande')?.precoPromocionalCentavos).toBe(3900);
    expect(item?.opcoes.find((o) => o.nome === 'Pequena')?.precoPromocionalCentavos).toBeUndefined();
    expect(item?.selosDePromocao).toEqual(['Promoção', '2ª pizza −50%']);
    expect(visao.entregaGratis).toEqual({ nome: 'Frete grátis', aPartirDeCentavos: 8000 });
  });

  it('promoções do pedido: itens da 2ª pizza e a entrega grátis de menor valor', () => {
    const { c, calabresa, marguerita, tradicionais } = cardapioDaForneria();
    c.cadastrarPromocao(promocao({ nome: '2ª pizza', tipo: 'SegundaPizza', forma: 'Percentual', valor: 50, idsCategorias: [tradicionais.id] }));
    c.cadastrarPromocao(promocao({ nome: 'Frete 100', tipo: 'EntregaGratis', aPartirDeCentavos: 10000 }));
    c.cadastrarPromocao(promocao({ nome: 'Frete 80', tipo: 'EntregaGratis', aPartirDeCentavos: 8000 }));
    const doPedido = c.promocoesDoPedido(sexta20h);
    expect(doPedido.segundaPizza[0]?.idsItens.sort()).toEqual([calabresa.id, marguerita.id].sort());
    expect(doPedido.entregaGratis?.nome).toBe('Frete 80');
  });

  it('confere categorias, itens e tamanho', () => {
    const { c, tradicionais, coca } = cardapioDaForneria();
    expect(() => c.cadastrarPromocao(promocao({ idsItens: ['nao-existe'] }))).toThrow('Item não encontrado');
    expect(() => c.cadastrarPromocao(promocao({ forma: 'PrecoFixo', valor: 3900, idsCategorias: [tradicionais.id] }))).toThrow(
      'escolha o tamanho',
    );
    expect(() => c.cadastrarPromocao(promocao({ tamanho: 'Gigante', idsCategorias: [tradicionais.id] }))).toThrow('Gigante');
    const p = c.cadastrarPromocao(promocao({ idsItens: [coca.id] }));
    c.alterarPromocao(p.id, promocao({ nome: 'Coca 20%', valor: 20, idsItens: [coca.id] }));
    expect(c.visaoDasPromocoes(sexta20h)).toMatchObject([{ nome: 'Coca 20%', valendoAgora: true, rotulo: 'Promoção' }]);
    c.removerPromocao(p.id);
    expect(c.todasAsPromocoes).toHaveLength(0);
  });
});

// 02/12/2026: item tirado do cardápio não conta na promoção; a promoção continua editável.
describe('Promoção — item tirado do cardápio (02/12/2026)', () => {
  it('a 2ª pizza deixa de contar o item tirado; salvar a promoção que cita o item não é recusado', () => {
    const { c, calabresa, marguerita, tradicionais } = cardapioDaForneria();
    const p = c.cadastrarPromocao(
      promocao({ nome: '2ª pizza', tipo: 'SegundaPizza', forma: 'Percentual', valor: 50, idsCategorias: [tradicionais.id], idsItens: [marguerita.id] }),
    );
    c.tirarItem(marguerita.id, new Date('2026-12-02T15:00:00.000Z'));
    expect(c.promocoesDoPedido(sexta20h).segundaPizza[0]?.idsItens).toEqual([calabresa.id]);
    expect(() => c.alterarPromocao(p.id, { ...p.estado(), nome: '2ª pizza pela metade' })).not.toThrow();
  });
});
