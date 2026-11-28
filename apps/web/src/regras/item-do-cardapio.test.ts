import { describe, expect, it } from 'vitest';
import type { ItemDoCardapio } from '../api';
import { type OpcaoDoCatalogo, faixasDeTamanhos, formDoItem, paraOServidor } from './item-do-cardapio';

const catalogo: OpcaoDoCatalogo[] = [
  { id: 'gT', nome: 'Grande', tipo: 'Tamanho', faixa: 'Tradicionais', precoCentavos: 4900 },
  { id: 'pT', nome: 'Pequena', tipo: 'Tamanho', faixa: 'Tradicionais', precoCentavos: 4300 },
  { id: 'mT', nome: 'Média', tipo: 'Tamanho', faixa: 'Tradicionais', precoCentavos: 4600 },
  { id: 'pE', nome: 'Pequena', tipo: 'Tamanho', faixa: 'Especiais', precoCentavos: 6000 },
  { id: 'mE', nome: 'Média', tipo: 'Tamanho', faixa: 'Especiais', precoCentavos: 6450 },
  { id: 'cat', nome: 'Catupiry', tipo: 'Borda', precoCentavos: 1000 },
  { id: 'bac', nome: 'Bacon', tipo: 'Extra', precoCentavos: 500 },
];

const calabresa: ItemDoCardapio = {
  id: 'i1',
  nome: 'Calabresa',
  descricao: 'Calabresa e cebola',
  precoCentavos: 4300,
  foto: '/fotos/forneria/calabresa.jpg',
  disponivel: true,
  admiteMeioAMeio: true,
  opcoes: [
    { id: 'pT', nome: 'Pequena', tipo: 'Tamanho', precoCentavos: 4300 },
    { id: 'mT', nome: 'Média', tipo: 'Tamanho', precoCentavos: 4600 },
    { id: 'gT', nome: 'Grande', tipo: 'Tamanho', precoCentavos: 4900 },
    { id: 'cat', nome: 'Catupiry', tipo: 'Borda', precoCentavos: 1000 },
  ],
  etiquetas: [],
};

describe('Tela de editar o item, PN-02 (antes do piloto, 27/11/2026)', () => {
  it('as faixas de tamanho do catálogo, em ordem de preço, como a tela mostra', () => {
    expect(faixasDeTamanhos(catalogo)).toEqual([
      { faixa: 'Especiais', rotulo: 'Especiais · P 60 · M 64,50', ids: ['pE', 'mE'] },
      { faixa: 'Tradicionais', rotulo: 'Tradicionais · P 43 · M 46 · G 49', ids: ['pT', 'mT', 'gT'] },
    ]);
  });

  it('o item existente abre no formulário com a faixa, as bordas e a foto dele', () => {
    expect(formDoItem(calabresa, 'cat-trad', catalogo)).toEqual({
      nome: 'Calabresa',
      descricao: 'Calabresa e cebola',
      idCategoria: 'cat-trad',
      faixa: 'Tradicionais',
      preco: '',
      foto: '/fotos/forneria/calabresa.jpg',
      meioAMeio: true,
      idsAdicionais: ['cat'],
    });
    expect(formDoItem(undefined, 'cat-beb', catalogo)).toMatchObject({ nome: '', faixa: '', preco: '', idCategoria: 'cat-beb', idsAdicionais: [] });
  });

  it('item sem tamanho guarda o preço do campo', () => {
    const form = { ...formDoItem(undefined, 'cat-beb', catalogo), nome: ' Coca-Cola 2 L ', preco: '12,00' };
    expect(paraOServidor(form, catalogo)).toEqual({
      ok: true,
      idCategoria: 'cat-beb',
      dados: { nome: 'Coca-Cola 2 L', admiteMeioAMeio: false, idsOpcoes: [], precoCentavos: 1200 },
    });
  });

  it('com faixa, vão os tamanhos dela e os adicionais; a foto e a descrição vão quando há', () => {
    const r = paraOServidor(formDoItem(calabresa, 'cat-trad', catalogo), catalogo);
    expect(r).toEqual({
      ok: true,
      idCategoria: 'cat-trad',
      dados: {
        nome: 'Calabresa',
        descricao: 'Calabresa e cebola',
        foto: '/fotos/forneria/calabresa.jpg',
        admiteMeioAMeio: true,
        idsOpcoes: ['pT', 'mT', 'gT', 'cat'],
      },
    });
  });

  it('sem nome, ou sem faixa e sem preço, diz o que falta e onde', () => {
    const vazio = formDoItem(undefined, 'cat-beb', catalogo);
    expect(paraOServidor(vazio, catalogo)).toEqual({ ok: false, campo: 'nome', erro: 'Informe o nome do item.' });
    expect(paraOServidor({ ...vazio, nome: 'Água' }, catalogo)).toEqual({ ok: false, campo: 'preco', erro: 'Escolha a faixa de tamanhos ou informe o preço.' });
    expect(paraOServidor({ ...vazio, nome: 'Água', preco: '0' }, catalogo)).toMatchObject({ ok: false, campo: 'preco' });
  });
});
