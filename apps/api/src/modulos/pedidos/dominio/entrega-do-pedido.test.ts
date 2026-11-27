import type { Cobranca } from '@comanda/contratos';
import { describe, expect, it } from 'vitest';
import { PontoDeEntrega } from '../../../comum/dominio/ponto-de-entrega';
import { Quantia } from '../../../comum/dominio/quantia';
import { HorarioDeFuncionamento } from './horario-de-funcionamento';
import { Loja } from './loja';
import type { Pedido } from './pedido';

const reais = Quantia.deReais;
const noite = new Date('2026-11-24T20:00:00-03:00');
const depois = new Date('2026-11-24T20:40:00-03:00');
const pizza = { idItem: 'calabresa', nome: 'Calabresa', precoUnitarioCentavos: 4900, precoBaseCentavos: 4900, opcoesAplicadas: [] };
const cobranca: Cobranca = { idPagamento: 'pag-1', status: 'PendenteRecebimento' };

/** Pedido de entrega em dinheiro, já pronto na cozinha. */
function prontoParaEntregar(ponto?: PontoDeEntrega): Pedido {
  const loja = Loja.criar('tenant', 'Forneria Guadalupe', noite);
  loja.definirRegrasDeEntrega(reais(0), 40);
  loja.definirHorario(HorarioDeFuncionamento.deTexto('ter=18:00-23:30'));
  loja.cadastrarZona('Centro', reais(6));
  const p = loja.novoPedido(noite);
  p.adicionarLinha(pizza, 1);
  p.definirEntrega('Entrega', { nome: 'Dona Maria', telefone: '(31) 98888-7777' }, { logradouro: 'Rua das Flores', numero: '120', bairro: 'Centro' }, loja.zonaQueAtende('Centro'), ponto);
  p.definirPagamento('Dinheiro');
  loja.confirmar(p, noite);
  p.registrarCobranca(cobranca);
  p.registrarPronto();
  return p;
}

describe('Pedido na entrega (UC17, rodada 5)', () => {
  it('sai para entrega e é entregue', () => {
    const p = prontoParaEntregar();
    expect(p.registrarSaida('e1')).toBe(true);
    expect(p.status).toBe('SaiuParaEntrega');
    expect(p.registrarEntrega()).toBe(true);
    expect(p.status).toBe('Entregue');
  });

  it('"não consegui entregar": volta a Pronto com o motivo e pode ser reenviado (decisão de 25/11/2026)', () => {
    const p = prontoParaEntregar();
    p.registrarSaida('e1');
    expect(p.registrarEntregaNaoFeita('e1', 'Cliente ausente', depois)).toBe(true);
    expect(p.status).toBe('Pronto');
    expect(p.entregaNaoFeita).toEqual({ idEntrega: 'e1', motivo: 'Cliente ausente', em: depois });
    expect(p.resumoParaEntrega().numero).toBe(1);

    // Reenvio: a nova saída apaga o aviso.
    expect(p.registrarSaida('e2')).toBe(true);
    expect(p.status).toBe('SaiuParaEntrega');
    expect(p.entregaNaoFeita).toBeUndefined();
  });

  it('insucesso antes da saída: o pedido continua Pronto, com o aviso', () => {
    const p = prontoParaEntregar();
    expect(p.registrarEntregaNaoFeita('e1', 'Moto quebrou', depois)).toBe(true);
    expect(p.status).toBe('Pronto');
    expect(p.entregaNaoFeita?.motivo).toBe('Moto quebrou');
  });

  it('evento repetido ou atrasado não muda o pedido', () => {
    const p = prontoParaEntregar();
    p.registrarSaida('e1');
    p.registrarEntregaNaoFeita('e1', 'Cliente ausente', depois);
    expect(p.registrarEntregaNaoFeita('e1', 'Cliente ausente', depois)).toBe(false);
    // A saída da entrega que já falhou chegou de novo: o pedido fica na fila.
    expect(p.registrarSaida('e1')).toBe(false);
    expect(p.status).toBe('Pronto');
  });

  it('pedido entregue não volta para a fila', () => {
    const p = prontoParaEntregar();
    p.registrarSaida('e1');
    p.registrarEntrega();
    expect(p.registrarEntregaNaoFeita('e1', 'Cliente ausente', depois)).toBe(false);
    expect(p.status).toBe('Entregue');
  });
});

describe('Ponto de entrega no pedido (RF-78 a RF-80)', () => {
  const ponto = PontoDeEntrega.de({ latitude: -19.9321, longitude: -43.9378, precisaoM: 12 });

  it('o ponto vai com o endereço e chega ao entregador no resumo', () => {
    const p = prontoParaEntregar(ponto);
    expect(p.endereco?.ponto?.dados()).toEqual({ latitude: -19.9321, longitude: -43.9378, precisaoM: 12 });
    expect(p.resumoParaEntrega().ponto).toEqual({ latitude: -19.9321, longitude: -43.9378, precisaoM: 12 });
  });

  it('sem ponto, o pedido segue só com o endereço digitado (regra 1)', () => {
    expect(prontoParaEntregar().resumoParaEntrega().ponto).toBeUndefined();
  });
});
