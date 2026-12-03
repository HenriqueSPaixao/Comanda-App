import { describe, expect, it } from 'vitest';
import type { VisaoDoPedido } from '../api';
import { IMPRESSORA_PADRAO, gravarImpressos, jaNaCozinha, lerImpressora, lerImpressos, pedidosParaImprimir } from './impressora';

const AGORA = new Date('2026-12-02T00:30:00.000Z');
const pedido = (id: string, numero: number, status: VisaoDoPedido['status'], confirmadoEm = '2026-12-01T23:00:00.000Z') =>
  ({ id, numero, status, confirmadoEm }) as VisaoDoPedido;

describe('Impressora do balcão (RF-46, 01/12/2026)', () => {
  it('sai na impressora cada pedido que entrou na cozinha e ainda não saiu, do mais antigo para o mais novo', () => {
    const pedidos = [
      pedido('c', 14, 'EmProducao', '2026-12-01T23:10:00.000Z'),
      pedido('a', 12, 'EmProducao', '2026-12-01T23:00:00.000Z'),
      pedido('b', 13, 'AguardandoPagamento'),
      pedido('d', 11, 'Pronto'),
      pedido('e', 10, 'Cancelado'),
      pedido('f', 15, 'EmProducao', '2026-12-01T23:20:00.000Z'),
    ];
    expect(pedidosParaImprimir(pedidos, new Map([['f', '2026-12-01T23:21:00.000Z']]), AGORA).map((p) => p.numero)).toEqual([12, 14]);
  });

  // Erro de 01/12/2026: pedidos de outros dias parados "na cozinha" saíram todos de uma vez.
  it('só sai sozinho o pedido confirmado há menos de 2 horas; o mais antigo, só à mão', () => {
    const pedidos = [pedido('velho', 4, 'EmProducao', '2026-11-30T20:00:00.000Z'), pedido('hoje', 30, 'EmProducao', '2026-12-01T22:31:00.000Z')];
    expect(pedidosParaImprimir(pedidos, new Map(), AGORA).map((p) => p.id)).toEqual(['hoje']);
  });

  it('ao ligar, os pedidos que já estão na cozinha contam como impressos (não sai a fila inteira de uma vez)', () => {
    expect(jaNaCozinha([pedido('a', 1, 'EmProducao'), pedido('b', 2, 'Pronto'), pedido('c', 3, 'EmProducao')])).toEqual(['a', 'c']);
  });

  it('a configuração deste computador: desligada, 80 mm e completa por padrão; o que estiver estranho volta ao padrão', () => {
    expect(lerImpressora(null)).toEqual({ ligada: false, largura: 80, formato: 'completa' });
    expect(lerImpressora('{"ligada":true,"largura":58,"formato":"reduzida"}')).toEqual({ ligada: true, largura: 58, formato: 'reduzida' });
    expect(lerImpressora('{"ligada":"sim","largura":76,"formato":"grande"}')).toEqual(IMPRESSORA_PADRAO);
    expect(lerImpressora('não é json')).toEqual(IMPRESSORA_PADRAO);
  });

  it('os impressos ficam guardados só dois dias', () => {
    const agora = new Date('2026-12-03T12:00:00.000Z');
    const texto = gravarImpressos(
      new Map([
        ['velho', '2026-11-30T23:00:00.000Z'],
        ['ontem', '2026-12-02T23:00:00.000Z'],
      ]),
    );
    expect([...lerImpressos(texto, agora).keys()]).toEqual(['ontem']);
    expect(lerImpressos('{"x":5}', agora).size).toBe(0);
    expect(lerImpressos(null, agora).size).toBe(0);
  });
});
