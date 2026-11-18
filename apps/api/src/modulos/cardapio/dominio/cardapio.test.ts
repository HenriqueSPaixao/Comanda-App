import { describe, expect, it } from 'vitest';
import { Quantia } from '../../../comum/dominio/quantia';
import { Cardapio } from './cardapio';

const reais = Quantia.deReais;

/** Cardápio real da Forneria (tradicionais e especiais em P/M/G). */
function cardapioDaForneria() {
  const c = Cardapio.criar('tenant-forneria');
  const pT = c.cadastrarOpcao('Pequena', 'Tamanho', reais(43), 'Tradicionais');
  const mT = c.cadastrarOpcao('Média', 'Tamanho', reais(46), 'Tradicionais');
  const gT = c.cadastrarOpcao('Grande', 'Tamanho', reais(49), 'Tradicionais');
  const pE = c.cadastrarOpcao('Pequena', 'Tamanho', reais(60), 'Especiais');
  const mE = c.cadastrarOpcao('Média', 'Tamanho', reais(64), 'Especiais');
  const gE = c.cadastrarOpcao('Grande', 'Tamanho', reais(69), 'Especiais');
  const catupiry = c.cadastrarOpcao('Catupiry', 'Borda', reais(10));

  const tradicionais = c.salvarCategoria(undefined, 'Pizzas tradicionais', 2);
  const especiais = c.salvarCategoria(undefined, 'Especiais do chef', 1);
  const bebidas = c.salvarCategoria(undefined, 'Bebidas', 3);

  const calabresa = c.salvarItem(tradicionais.id, undefined, {
    nome: 'Calabresa',
    admiteMeioAMeio: true,
    idsOpcoes: [pT.id, mT.id, gT.id, catupiry.id],
  });
  const guadalupe = c.salvarItem(especiais.id, undefined, {
    nome: 'Guadalupe',
    admiteMeioAMeio: true,
    idsOpcoes: [pE.id, mE.id, gE.id, catupiry.id],
  });
  const coca = c.salvarItem(bebidas.id, undefined, {
    nome: 'Coca-Cola 2 L',
    preco: reais(12),
    admiteMeioAMeio: false,
    idsOpcoes: [],
  });
  return { c, mT, gT, mE, catupiry, calabresa, guadalupe, coca, tradicionais };
}

describe('Cardápio — cotar (DC-08)', () => {
  it('preço "a partir de" é o do menor tamanho', () => {
    const { calabresa, guadalupe } = cardapioDaForneria();
    expect(calabresa.preco.centavos).toBe(4300);
    expect(guadalupe.preco.centavos).toBe(6000);
  });

  it('tamanho troca o preço base', () => {
    const { c, calabresa, mT } = cardapioDaForneria();
    expect(c.cotar(calabresa.id, [mT.id]).precoUnitarioCentavos).toBe(4600);
  });

  it('borda soma ao preço do tamanho', () => {
    const { c, calabresa, mT, catupiry } = cardapioDaForneria();
    const cotado = c.cotar(calabresa.id, [mT.id, catupiry.id]);
    expect(cotado.precoUnitarioCentavos).toBe(5600);
    expect(cotado.opcoesAplicadas.map((o) => o.nome)).toEqual(['Média', 'Catupiry']);
  });

  it('meio a meio cobra o sabor mais caro no mesmo tamanho (regra da Forneria)', () => {
    const { c, calabresa, guadalupe, mT, catupiry } = cardapioDaForneria();
    const cotado = c.cotar(calabresa.id, [mT.id, catupiry.id], guadalupe.id);
    // Calabresa M = 46, Guadalupe M (faixa Especiais) = 64 → vale 64, + borda 10
    expect(cotado.precoUnitarioCentavos).toBe(7400);
    expect(cotado.nomeSegundoSabor).toBe('Guadalupe');
  });

  it('meio a meio pela média, quando a loja configura assim', () => {
    const { c, calabresa, guadalupe, mT } = cardapioDaForneria();
    c.definirRegraMeioAMeio('Media');
    expect(c.cotar(calabresa.id, [mT.id], guadalupe.id).precoUnitarioCentavos).toBe(5500);
  });

  it('item com tamanhos exige escolher um tamanho', () => {
    const { c, calabresa } = cardapioDaForneria();
    expect(() => c.cotar(calabresa.id, [])).toThrow(/tamanho/);
  });

  it('não aceita dois tamanhos', () => {
    const { c, calabresa, mT, gT } = cardapioDaForneria();
    expect(() => c.cotar(calabresa.id, [mT.id, gT.id])).toThrow(/um tamanho só/);
  });

  it('não aceita opção que o item não admite', () => {
    const { c, calabresa, mE } = cardapioDaForneria();
    expect(() => c.cotar(calabresa.id, [mE.id])).toThrow(/não vale/);
  });

  it('item esgotado não é cotado (CO-01)', () => {
    const { c, calabresa, mT } = cardapioDaForneria();
    calabresa.marcarEsgotado();
    expect(() => c.cotar(calabresa.id, [mT.id])).toThrow(/esgotou/);
  });

  it('bebida sem opções usa o próprio preço', () => {
    const { c, coca } = cardapioDaForneria();
    expect(c.cotar(coca.id, []).precoUnitarioCentavos).toBe(1200);
  });

  it('bebida não pode ser meio a meio', () => {
    const { c, coca, calabresa } = cardapioDaForneria();
    expect(() => c.cotar(coca.id, [], calabresa.id)).toThrow(/meio a meio/);
  });
});

describe('Cardápio — manutenção (UC09)', () => {
  it('visão mostra as categorias na ordem de exibição', () => {
    const { c } = cardapioDaForneria();
    expect(c.visao().categorias.map((cat) => cat.nome)).toEqual([
      'Especiais do chef',
      'Pizzas tradicionais',
      'Bebidas',
    ]);
  });

  it('item não pode misturar tamanhos de duas faixas', () => {
    const { c, tradicionais, mT, mE } = cardapioDaForneria();
    expect(() =>
      c.salvarItem(tradicionais.id, undefined, { nome: 'Mista', admiteMeioAMeio: true, idsOpcoes: [mT.id, mE.id] }),
    ).toThrow(/faixa só/);
  });

  it('o mesmo tamanho na mesma faixa não entra duas vezes no catálogo', () => {
    const { c } = cardapioDaForneria();
    expect(() => c.cadastrarOpcao('media', 'Tamanho', reais(50), 'Tradicionais')).toThrow(/Já existe/);
  });

  it('não aceita categoria com nome repetido, ignorando acento e maiúscula', () => {
    const { c } = cardapioDaForneria();
    expect(() => c.salvarCategoria(undefined, 'bebidas', 9)).toThrow(/Já existe/);
  });

  it('item sem tamanho exige preço (UC09 linha 4 alternativa)', () => {
    const { c, tradicionais } = cardapioDaForneria();
    expect(() =>
      c.salvarItem(tradicionais.id, undefined, { nome: 'Sem preço', admiteMeioAMeio: false, idsOpcoes: [] }),
    ).toThrow(/preço/);
  });

  it('define e tira a foto do item, aceitando só https ou caminho do site', () => {
    const { c, calabresa } = cardapioDaForneria();
    c.item(calabresa.id).definirFoto('/fotos/forneria/calabresa.jpg');
    expect(c.item(calabresa.id).resumo().foto).toBe('/fotos/forneria/calabresa.jpg');
    expect(() => c.item(calabresa.id).definirFoto('http://inseguro.com/x.jpg')).toThrow(/https/);
    c.item(calabresa.id).definirFoto(undefined);
    expect(c.item(calabresa.id).resumo().foto).toBeUndefined();
  });

  it('esgotar e voltar a disponibilizar (CO-04)', () => {
    const { c, calabresa } = cardapioDaForneria();
    c.item(calabresa.id).marcarEsgotado();
    expect(c.visao().categorias[1]?.itens[0]?.disponivel).toBe(false);
    c.item(calabresa.id).marcarDisponivel();
    expect(c.visao().categorias[1]?.itens[0]?.disponivel).toBe(true);
  });

  it('editar o item mantém o id e troca os dados', () => {
    const { c, tradicionais, calabresa, mT } = cardapioDaForneria();
    c.salvarItem(tradicionais.id, calabresa.id, {
      nome: 'Calabresa acebolada',
      admiteMeioAMeio: true,
      idsOpcoes: [mT.id],
    });
    expect(c.item(calabresa.id).nome).toBe('Calabresa acebolada');
    expect(c.item(calabresa.id).preco.centavos).toBe(4600);
  });
});
