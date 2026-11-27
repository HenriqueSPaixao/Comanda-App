import type { ItemCotado } from '@comanda/contratos';
import { describe, expect, it } from 'vitest';
import { Quantia } from '../../../comum/dominio/quantia';
import { Loja } from '../dominio/loja';
import { visaoDoPedido } from './controlador-de-pedidos';

const agora = new Date('2026-11-24T20:00:00-03:00');

describe('Visão do pedido (regressão de 20/11/2026)', () => {
  it('combo: cada item escolhido vai numa linha própria (componentes), separado das opções', () => {
    // A sacola emendava "Calabresa / Guadalupe (Grande) · Catupiry · Coca-Cola 2 L".
    const loja = Loja.criar('tenant', 'Forneria Guadalupe', agora);
    loja.definirRegrasDeEntrega(Quantia.ZERO, 40);
    const pedido = loja.novoPedido(agora);
    const combo: ItemCotado = {
      idItem: 'combo-familia',
      nome: 'Combo Família',
      precoUnitarioCentavos: 8000,
      precoBaseCentavos: 7000,
      opcoesAplicadas: [{ idOpcao: 'catupiry', nome: 'Catupiry', precoCobradoCentavos: 1000 }],
      componentes: [
        { nome: 'Calabresa / Guadalupe (Grande)', detalhes: ['Catupiry'] },
        { nome: 'Coca-Cola 2 L', detalhes: [] },
      ],
    };
    const coca: ItemCotado = { idItem: 'coca', nome: 'Coca-Cola 2 L', precoUnitarioCentavos: 1200, precoBaseCentavos: 1200, opcoesAplicadas: [] };
    pedido.adicionarLinha(combo, 1);
    pedido.adicionarLinha(coca, 1);

    const [doCombo, avulso] = visaoDoPedido(pedido, loja).linhas;
    expect(doCombo).toMatchObject({ nome: 'Combo Família', opcoes: [], componentes: ['Calabresa / Guadalupe (Grande) · Catupiry', 'Coca-Cola 2 L'] });
    expect(avulso?.componentes).toBeUndefined();
  });
});
