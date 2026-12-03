import { describe, expect, it } from 'vitest';
import { Quantia } from '../../../comum/dominio/quantia';
import { Cardapio } from './cardapio';
import type { DadosDoCombo } from './combo';
import { TODO_DIA } from './vigencia';

const reais = Quantia.deReais;
/** Sexta, 20/11/2026, 20h em São Paulo. */
const sexta20h = new Date('2026-11-20T20:00:00-03:00');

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
  const guadalupe = c.salvarItem(especiais.id, undefined, { nome: 'Guadalupe', admiteMeioAMeio: true, idsOpcoes: [pE.id, gE.id] });
  const coca = c.salvarItem(bebidas.id, undefined, { nome: 'Coca-Cola 2 L', preco: reais(12), admiteMeioAMeio: false, idsOpcoes: [] });
  return { c, gT, catupiry, calabresa, guadalupe, coca, tradicionais, especiais, bebidas };
}

/** "Combo Família": 1 pizza grande (Especial + R$ 15) + 1 Coca 2 L por R$ 55. */
function comComboFamilia(dados: Partial<DadosDoCombo> = {}) {
  const f = cardapioDaForneria();
  const combo = f.c.cadastrarCombo({
    nome: 'Combo Família',
    precoCentavos: 5500,
    grupos: [
      {
        nome: 'Pizza grande',
        quantidade: 1,
        idsCategorias: [f.tradicionais.id, f.especiais.id],
        idsItens: [],
        tamanho: 'Grande',
        acrescimos: [{ idItem: f.guadalupe.id, centavos: 1500 }],
      },
      { nome: 'Refrigerante', quantidade: 1, idsCategorias: [], idsItens: [f.coca.id], acrescimos: [] },
    ],
    vigencia: { dias: TODO_DIA },
    ativo: true,
    ...dados,
  });
  const [pizza, refri] = combo.grupos;
  if (!pizza || !refri) throw new Error('grupos');
  const escolha = (idGrupo: string, idItem: string, extra: { idSegundoSabor?: string; idsOpcoes?: string[] } = {}) => ({
    idGrupo,
    idItem,
    idsOpcoes: extra.idsOpcoes ?? [],
    ...(extra.idSegundoSabor ? { idSegundoSabor: extra.idSegundoSabor } : {}),
  });
  return { ...f, combo, pizza, refri, escolha };
}

describe('Combo — cotação com as escolhas (RF-81, regras 1 a 3)', () => {
  it('preço fechado; a borda soma; a cozinha recebe os itens escolhidos', () => {
    const { c, combo, pizza, refri, escolha, calabresa, coca, catupiry } = comComboFamilia();
    const simples = c.cotarCombo(combo.id, [escolha(pizza.id, calabresa.id), escolha(refri.id, coca.id)], sexta20h);
    expect(simples.precoUnitarioCentavos).toBe(5500);
    expect(simples.nome).toBe('Combo Família');
    expect(simples.componentes).toEqual([
      { nome: 'Calabresa (Grande)', detalhes: [] },
      { nome: 'Coca-Cola 2 L', detalhes: [] },
    ]);

    const comBorda = c.cotarCombo(
      combo.id,
      [escolha(pizza.id, calabresa.id, { idsOpcoes: [catupiry.id] }), escolha(refri.id, coca.id)],
      sexta20h,
    );
    expect(comBorda.precoUnitarioCentavos).toBe(6500);
    expect(comBorda.precoBaseCentavos).toBe(5500);
    expect(comBorda.componentes?.[0]).toEqual({ nome: 'Calabresa (Grande)', detalhes: ['Catupiry'] });
  });

  it('acréscimo do item; no meio a meio segue a regra da loja', () => {
    const { c, combo, pizza, refri, escolha, calabresa, guadalupe, coca } = comComboFamilia();
    expect(c.cotarCombo(combo.id, [escolha(pizza.id, guadalupe.id), escolha(refri.id, coca.id)], sexta20h).precoUnitarioCentavos).toBe(7000);

    const meio = [escolha(pizza.id, calabresa.id, { idSegundoSabor: guadalupe.id }), escolha(refri.id, coca.id)];
    const maiorValor = c.cotarCombo(combo.id, meio, sexta20h);
    expect(maiorValor.precoUnitarioCentavos).toBe(7000);
    expect(maiorValor.componentes?.[0]?.nome).toBe('Calabresa / Guadalupe (Grande)');
    c.definirRegraMeioAMeio('Media');
    expect(c.cotarCombo(combo.id, meio, sexta20h).precoUnitarioCentavos).toBe(6250);
  });

  it('grupo com 2 escolhas pede as duas', () => {
    const f = cardapioDaForneria();
    const combo = f.c.cadastrarCombo({
      nome: 'Dupla',
      precoCentavos: 8900,
      grupos: [{ nome: 'Pizzas grandes', quantidade: 2, idsCategorias: [f.tradicionais.id], idsItens: [], tamanho: 'Grande', acrescimos: [] }],
      vigencia: { dias: TODO_DIA },
      ativo: true,
    });
    const idGrupo = combo.grupos[0]?.id ?? '';
    const uma = { idGrupo, idItem: f.calabresa.id, idsOpcoes: [] };
    expect(() => f.c.cotarCombo(combo.id, [uma], sexta20h)).toThrow('Escolha 2 itens em Pizzas grandes');
    expect(f.c.cotarCombo(combo.id, [uma, uma], sexta20h).componentes).toHaveLength(2);
  });

  it('recusa escolha fora do grupo, tamanho escolhido à parte e combo fora do horário', () => {
    const { c, combo, pizza, refri, escolha, calabresa, coca, gT } = comComboFamilia();
    expect(() => c.cotarCombo(combo.id, [escolha(pizza.id, calabresa.id)], sexta20h)).toThrow('Refrigerante');
    expect(() => c.cotarCombo(combo.id, [escolha(pizza.id, coca.id), escolha(refri.id, coca.id)], sexta20h)).toThrow(
      'não faz parte de Pizza grande',
    );
    expect(() =>
      c.cotarCombo(combo.id, [escolha(pizza.id, calabresa.id, { idsOpcoes: [gT.id] }), escolha(refri.id, coca.id)], sexta20h),
    ).toThrow('tamanho já vem');

    const terca = comComboFamilia({ vigencia: { dias: [2] } });
    expect(() =>
      terca.c.cotarCombo(terca.combo.id, [terca.escolha(terca.pizza.id, terca.calabresa.id), terca.escolha(terca.refri.id, terca.coca.id)], sexta20h),
    ).toThrow('não está valendo agora');
  });
});

describe('Combo — cadastro, vitrine e promoção (RF-81, regras 1 e 4; RF-82)', () => {
  it('confere tamanho do grupo de pizza, acréscimo e dados', () => {
    const f = cardapioDaForneria();
    const combo = (grupo: Partial<DadosDoCombo['grupos'][number]>, dados: Partial<DadosDoCombo> = {}) => () =>
      f.c.cadastrarCombo({
        nome: 'Combo',
        precoCentavos: 5000,
        grupos: [{ nome: 'Pizza', quantidade: 1, idsCategorias: [f.tradicionais.id], idsItens: [], acrescimos: [], ...grupo }],
        vigencia: { dias: TODO_DIA },
        ativo: true,
        ...dados,
      });
    expect(combo({})).toThrow('escolha o tamanho do grupo');
    expect(combo({ tamanho: 'Gigante' })).toThrow('Gigante');
    expect(combo({ tamanho: 'Grande', acrescimos: [{ idItem: f.coca.id, centavos: 100 }] })).toThrow('só para itens de Pizza');
    expect(combo({ tamanho: 'Grande' }, { precoCentavos: 0 })).toThrow('preço do combo');
    expect(combo({ tamanho: 'Grande' }, { grupos: [] })).toThrow('pelo menos um grupo');
  });

  it('a vitrine mostra os grupos com os itens disponíveis; sem escolha num grupo, o combo sai', () => {
    const { c, combo, coca, guadalupe } = comComboFamilia();
    const naLoja = c.visao(sexta20h).combos;
    expect(naLoja.map((k) => k.nome)).toEqual(['Combo Família']);
    const pizza = naLoja[0]?.grupos[0];
    expect(pizza?.tamanho).toBe('Grande');
    expect(pizza?.opcoes.map((o) => [o.nome, o.acrescimoCentavos])).toEqual([
      ['Calabresa', 0],
      ['Guadalupe', 1500],
    ]);
    expect(pizza?.opcoes[0]?.opcoes.map((o) => o.nome)).toEqual(['Catupiry']);

    guadalupe.marcarEsgotado();
    expect(c.visao(sexta20h).combos[0]?.grupos[0]?.opcoes.map((o) => o.nome)).toEqual(['Calabresa']);
    coca.marcarEsgotado();
    expect(c.visao(sexta20h).combos).toEqual([]);
    expect(c.visaoDosCombos(sexta20h)).toMatchObject([{ id: combo.id, valendoAgora: true, gruposSemEscolha: ['Refrigerante'] }]);
  });

  it('de/por no combo; apagar o combo tira ele da promoção', () => {
    const { c, combo, pizza, refri, escolha, calabresa, coca } = comComboFamilia();
    const promocao = c.cadastrarPromocao({
      nome: 'Combo 10% off',
      tipo: 'Preco',
      forma: 'Percentual',
      valor: 10,
      idsCategorias: [],
      idsItens: [],
      idsCombos: [combo.id],
      vigencia: { dias: TODO_DIA },
      acumula: false,
      ativa: true,
    });
    const cotado = c.cotarCombo(combo.id, [escolha(pizza.id, calabresa.id), escolha(refri.id, coca.id)], sexta20h);
    expect(cotado.precoUnitarioCentavos).toBe(4950);
    expect(cotado.precoSemPromocaoCentavos).toBe(5500);
    expect(c.visao(sexta20h).combos[0]).toMatchObject({ precoCentavos: 5500, precoPromocionalCentavos: 4950, promocoes: ['Combo 10% off'] });

    c.removerCombo(combo.id);
    expect(promocao.idsCombos).toEqual([]);
    expect(c.todosOsCombos).toHaveLength(0);
  });
});

// 02/12/2026: item tirado do cardápio sai do combo como o esgotado; o combo continua editável.
describe('Combo — item tirado do cardápio (02/12/2026)', () => {
  const quando = new Date('2026-12-02T15:00:00.000Z');

  it('o item tirado some do grupo e não é escolhido; sem escolha num grupo, o combo sai da loja', () => {
    const { c, combo, pizza, refri, escolha, coca, guadalupe } = comComboFamilia();
    c.tirarItem(guadalupe.id, quando);
    expect(c.visao(sexta20h).combos[0]?.grupos[0]?.opcoes.map((o) => o.nome)).toEqual(['Calabresa']);
    expect(() => c.cotarCombo(combo.id, [escolha(pizza.id, guadalupe.id), escolha(refri.id, coca.id)], sexta20h)).toThrow(/Guadalupe saiu do cardápio/);
    c.tirarItem(coca.id, quando);
    expect(c.visao(sexta20h).combos).toEqual([]);
    expect(c.visaoDosCombos(sexta20h)).toMatchObject([{ gruposSemEscolha: ['Refrigerante'] }]);
    // O combo ainda guarda o item e o acréscimo dele: salvar de novo não é recusado.
    expect(() => c.alterarCombo(combo.id, combo.copiaDoEstado())).not.toThrow();
  });
});
