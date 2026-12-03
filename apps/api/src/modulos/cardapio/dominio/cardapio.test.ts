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

describe('Cardápio — tela de editar o item, PN-02 (antes do piloto, 27/11/2026)', () => {
  it('editar o item noutra categoria leva o item junto, com o id, o esgotado e a foto', () => {
    const { c, mT, coca, calabresa } = cardapioDaForneria();
    const especiais = c.visao().categorias.find((k) => k.nome === 'Especiais do chef');
    calabresa.marcarEsgotado();
    const movido = c.salvarItem(especiais?.id ?? '', calabresa.id, {
      nome: 'Calabresa da casa',
      admiteMeioAMeio: true,
      idsOpcoes: [mT.id],
      foto: '/fotos-da-loja/tenant-forneria/abc.webp',
    });
    expect(movido.id).toBe(calabresa.id);
    expect(movido.disponivel).toBe(false);
    const visao = c.visao();
    expect(visao.categorias.find((k) => k.nome === 'Pizzas tradicionais')?.itens.map((i) => i.id)).not.toContain(calabresa.id);
    expect(visao.categorias.find((k) => k.nome === 'Especiais do chef')?.itens.find((i) => i.id === calabresa.id)).toMatchObject({
      nome: 'Calabresa da casa',
      foto: '/fotos-da-loja/tenant-forneria/abc.webp',
    });
    // A bebida continua onde estava.
    expect(c.item(coca.id).nome).toBe('Coca-Cola 2 L');
  });

  it('dado inválido não move nada', () => {
    const { c, calabresa } = cardapioDaForneria();
    const bebidas = c.visao().categorias.find((k) => k.nome === 'Bebidas');
    expect(() => c.salvarItem(bebidas?.id ?? '', calabresa.id, { nome: '', admiteMeioAMeio: false, idsOpcoes: [] })).toThrow(/nome/);
    expect(c.visao().categorias.find((k) => k.nome === 'Pizzas tradicionais')?.itens.map((i) => i.id)).toContain(calabresa.id);
  });

  it('item que não existe em nenhuma categoria é recusado', () => {
    const { c, tradicionais } = cardapioDaForneria();
    expect(() => c.salvarItem(tradicionais.id, 'nao-existe', { nome: 'X', preco: reais(1), admiteMeioAMeio: false, idsOpcoes: [] })).toThrow(/não encontrado/);
  });
});

describe('Cardápio — etiquetas da loja (RF-83)', () => {
  it('cria, lista em ordem alfabética e marca no item; a visão do item traz os ids', () => {
    const { c, calabresa } = cardapioDaForneria();
    const picante = c.cadastrarEtiqueta('  Picante ');
    const novidade = c.cadastrarEtiqueta('Novidade');
    c.marcarEtiquetas(calabresa.id, [picante.id, novidade.id, picante.id]);

    const v = c.visao();
    expect(v.etiquetas.map((e) => e.nome)).toEqual(['Novidade', 'Picante']);
    const item = v.categorias.flatMap((cat) => cat.itens).find((i) => i.id === calabresa.id);
    expect(item?.etiquetas).toEqual([picante.id, novidade.id]);
  });

  it('não repete nome (sem diferenciar acento nem maiúscula) e limita o tamanho', () => {
    const { c } = cardapioDaForneria();
    const vegana = c.cadastrarEtiqueta('Vegetariana');
    expect(() => c.cadastrarEtiqueta('VEGETARIANA')).toThrow(/Já existe/);
    const novidade = c.cadastrarEtiqueta('Novidade');
    expect(() => c.renomearEtiqueta(novidade.id, 'vegetariána')).toThrow(/Já existe/);
    expect(c.renomearEtiqueta(vegana.id, 'Vegetariana ').nome).toBe('Vegetariana');
    expect(() => c.cadastrarEtiqueta('')).toThrow(/Informe o nome/);
    expect(() => c.cadastrarEtiqueta('x'.repeat(25))).toThrow(/no máximo 24/);
  });

  it('remover a etiqueta tira ela de todos os itens; etiqueta inexistente é recusada', () => {
    const { c, calabresa, guadalupe } = cardapioDaForneria();
    const picante = c.cadastrarEtiqueta('Picante');
    c.marcarEtiquetas(calabresa.id, [picante.id]);
    c.marcarEtiquetas(guadalupe.id, [picante.id]);
    c.removerEtiqueta(picante.id);
    expect(c.visao().etiquetas).toEqual([]);
    expect(calabresa.etiquetas).toEqual([]);
    expect(guadalupe.etiquetas).toEqual([]);
    expect(() => c.marcarEtiquetas(calabresa.id, [picante.id])).toThrow(/Etiqueta não encontrada/);
  });

  it('limita etiquetas por item e por loja, para caberem na tela', () => {
    const { c, coca } = cardapioDaForneria();
    const ids = ['A', 'B', 'C', 'D', 'E'].map((n) => c.cadastrarEtiqueta(n).id);
    expect(() => c.marcarEtiquetas(coca.id, ids)).toThrow(/até 4 etiquetas/);
    for (let i = 5; i < 20; i++) c.cadastrarEtiqueta(`Etiqueta ${i}`);
    expect(() => c.cadastrarEtiqueta('Mais uma')).toThrow(/até 20 etiquetas/);
  });
});

// 02/12/2026: tirar do cardápio sem apagar. O pedido guarda a cópia do nome e do preço; o item
// e a categoria ficam guardados, fora da loja, e podem voltar.
describe('Cardápio — tirar do cardápio sem apagar (02/12/2026)', () => {
  const quando = new Date('2026-12-02T15:00:00.000Z');
  const nomesNaLoja = (c: ReturnType<typeof cardapioDaForneria>['c']) =>
    c.visao().categorias.map((cat) => `${cat.nome}: ${cat.itens.map((i) => i.nome).join(', ')}`);

  it('o item tirado sai da loja e não é mais pedido, nem como 2º sabor; continua guardado e volta como era', () => {
    const { c, calabresa, guadalupe, mT, mE } = cardapioDaForneria();
    calabresa.marcarEsgotado();
    c.tirarItem(calabresa.id, quando);
    expect(nomesNaLoja(c)).toEqual(['Especiais do chef: Guadalupe', 'Pizzas tradicionais: ', 'Bebidas: Coca-Cola 2 L']);
    expect(() => c.cotar(calabresa.id, [mT.id])).toThrow(/Calabresa saiu do cardápio/);
    expect(() => c.cotar(guadalupe.id, [mE.id], calabresa.id)).toThrow(/Calabresa saiu do cardápio/);
    expect(c.item(calabresa.id).nome).toBe('Calabresa');
    expect(c.foraDoCardapio()).toEqual({
      categorias: [],
      itens: [{ id: calabresa.id, nome: 'Calabresa', idCategoria: expect.any(String), categoria: 'Pizzas tradicionais', tiradoEm: quando.toISOString() }],
    });

    c.voltarComItem(calabresa.id);
    expect(nomesNaLoja(c)[1]).toBe('Pizzas tradicionais: Calabresa');
    expect(c.item(calabresa.id).disponivel).toBe(false); // continua esgotado, como estava
    expect(c.foraDoCardapio()).toEqual({ categorias: [], itens: [] });
  });

  it('a categoria tirada leva os itens junto; ao voltar, voltam os que não tinham saído um a um', () => {
    const { c, coca } = cardapioDaForneria();
    const bebidas = c.todasAsCategorias.find((k) => k.nome === 'Bebidas');
    if (!bebidas) throw new Error('Bebidas');
    const guarana = c.salvarItem(bebidas.id, undefined, { nome: 'Guaraná 2 L', preco: reais(11), admiteMeioAMeio: false, idsOpcoes: [] });
    c.tirarItem(coca.id, quando);
    c.tirarCategoria(bebidas.id, quando);
    expect(nomesNaLoja(c)).toEqual(['Especiais do chef: Guadalupe', 'Pizzas tradicionais: Calabresa']);
    expect(() => c.cotar(guarana.id, [])).toThrow(/Guaraná 2 L saiu do cardápio/);
    expect(c.foraDoCardapio().categorias).toEqual([{ id: bebidas.id, nome: 'Bebidas', tiradaEm: quando.toISOString(), itens: 1 }]);
    expect(() => c.voltarComItem(coca.id)).toThrow(/A categoria Bebidas está fora do cardápio/);

    c.voltarComCategoria(bebidas.id);
    expect(nomesNaLoja(c)[2]).toBe('Bebidas: Guaraná 2 L');
    c.voltarComItem(coca.id);
    expect(nomesNaLoja(c)[2]).toBe('Bebidas: Coca-Cola 2 L, Guaraná 2 L');
  });

  it('não põe item em categoria fora do cardápio; o nome dela continua ocupado, com o aviso', () => {
    const { c, calabresa, mT } = cardapioDaForneria();
    const bebidas = c.todasAsCategorias.find((k) => k.nome === 'Bebidas');
    if (!bebidas) throw new Error('Bebidas');
    c.tirarCategoria(bebidas.id, quando);
    const agua = { nome: 'Água', preco: reais(4), admiteMeioAMeio: false, idsOpcoes: [] };
    expect(() => c.salvarItem(bebidas.id, undefined, agua)).toThrow(/A categoria Bebidas está fora do cardápio/);
    expect(() => c.salvarItem(bebidas.id, calabresa.id, { nome: 'Calabresa', admiteMeioAMeio: true, idsOpcoes: [mT.id] })).toThrow(
      /A categoria Bebidas está fora do cardápio/,
    );
    expect(() => c.salvarCategoria(undefined, 'bebidas', 9)).toThrow(/Já existe a categoria bebidas, fora do cardápio/);
  });

  it('tirar duas vezes guarda a primeira data; item ou categoria que não existe é recusado', () => {
    const { c, coca } = cardapioDaForneria();
    c.tirarItem(coca.id, quando);
    c.tirarItem(coca.id, new Date('2026-12-03T15:00:00.000Z'));
    expect(c.foraDoCardapio().itens[0]?.tiradoEm).toBe(quando.toISOString());
    expect(() => c.tirarItem('nao-existe', quando)).toThrow(/não encontrado/);
    expect(() => c.tirarCategoria('nao-existe', quando)).toThrow(/não encontrada/);
  });
});
