import type { DadosDaComanda } from '@comanda/contratos';
import { describe, expect, it } from 'vitest';
import { FilaDeProducao } from './fila-de-producao';

const minutos = (inicio: Date, m: number) => new Date(inicio.getTime() + m * 60_000);
const t0 = new Date('2026-11-20T19:30:00-03:00');

function comanda(idPedido: string, numero: number, canal = 'Site'): DadosDaComanda {
  return {
    idPedido,
    numero,
    tipo: 'Entrega',
    canal,
    tempoEstimadoMin: 40,
    itens: [{ qtd: 1, nome: 'Calabresa', detalhes: ['Grande'] }],
  };
}

/** Fila da Forneria: Preparo (15 min) → Forno (12 min, envia ao entregador). */
function filaDaForneria() {
  const fila = FilaDeProducao.criar('loja-1');
  const [preparo, forno] = fila.fasesDaLoja;
  if (!preparo || !forno) throw new Error('fases padrão');
  return { fila, preparo, forno };
}

describe('Fila de produção (UC16, RF-69 e RF-70)', () => {
  it('pedido novo de qualquer canal entra no fim, na ordem de chegada', () => {
    const { fila } = filaDaForneria();
    fila.incluir(comanda('p-1039', 1039), t0);
    fila.incluir(comanda('p-1041', 1041, 'Balcão'), minutos(t0, 13));
    fila.incluir(comanda('p-1042', 1042, 'WhatsApp'), minutos(t0, 24));
    const naFila = fila.visao(minutos(t0, 25)).naFila;
    expect(naFila.map((c) => [c.numero, c.canal])).toEqual([
      [1039, 'Site'],
      [1041, 'Balcão'],
      [1042, 'WhatsApp'],
    ]);
  });

  it('evento repetido não duplica a comanda (DC-19)', () => {
    const { fila } = filaDaForneria();
    expect(fila.incluir(comanda('p-1', 1), t0)).toBe(true);
    expect(fila.incluir(comanda('p-1', 1), t0)).toBe(false);
    expect(fila.visao(t0).naFila).toHaveLength(1);
  });

  it('a posição continua de onde parou, mesmo depois que os pedidos antigos saíram', () => {
    const fila = FilaDeProducao.reconstituir({ id: 'f', idLoja: 'loja-1', fases: filaDaForneria().fila.fasesDaLoja.slice(), comandas: [], ultimaPosicao: 57 });
    fila.incluir(comanda('p-1', 1), t0);
    expect(fila.visao(t0).naFila[0]?.posicao).toBe(58);
  });
});

describe('Fases e estações (decisão de 20/11/2026)', () => {
  it('cada fase tem dois toques: Começar e concluir; a última deixa pronto (CO-05)', () => {
    const { fila, preparo, forno } = filaDaForneria();
    fila.incluir(comanda('p-1', 1), t0);
    const ver = (m: number) => fila.visao(minutos(t0, m)).naFila[0];

    expect(ver(0)).toMatchObject({ situacao: 'Aguardando', fase: { id: preparo.id, ordem: 1, total: 2 }, acao: { rotulo: 'Começar' } });
    expect(fila.avancar('p-1', minutos(t0, 1))).toBe(false);
    expect(ver(1)).toMatchObject({ situacao: 'EmAndamento', slaMinutos: 15, acao: { tipo: 'concluir', rotulo: 'Enviar para Forno' } });

    expect(fila.avancar('p-1', minutos(t0, 10))).toBe(false);
    expect(ver(10)).toMatchObject({ situacao: 'Aguardando', fase: { id: forno.id, nome: 'Forno' }, acao: { rotulo: 'Começar' } });
    expect(ver(10)?.desde).toBe(minutos(t0, 10).toISOString());

    fila.avancar('p-1', minutos(t0, 11));
    expect(ver(11)?.acao?.rotulo).toBe('Pronto');
    expect(fila.avancar('p-1', minutos(t0, 20))).toBe(true);
    const visao = fila.visao(minutos(t0, 21));
    expect(visao.naFila).toHaveLength(0);
    expect(visao.prontos[0]).toMatchObject({ numero: 1, situacao: 'Pronta', prontaEm: minutos(t0, 20).toISOString() });
  });

  it('fila única: o segundo tablet que toca no mesmo pedido recebe um aviso', () => {
    const { fila, preparo } = filaDaForneria();
    fila.incluir(comanda('p-1', 7), t0);
    fila.avancar('p-1', t0, { idFase: preparo.id, acao: 'comecar' });
    expect(() => fila.avancar('p-1', t0, { idFase: preparo.id, acao: 'comecar' })).toThrow('já foi atualizado em outro tablet');
  });

  it('registra o tempo real de cada fase e o alerta de atraso (RF-21, RF-23)', () => {
    const { fila } = filaDaForneria();
    fila.incluir(comanda('p-1', 1), t0);
    fila.avancar('p-1', t0); // começa o Preparo, previsto 15 min
    expect(fila.visao(minutos(t0, 14)).naFila[0]?.atrasada).toBe(false);
    expect(fila.visao(minutos(t0, 16)).naFila[0]?.atrasada).toBe(true);
    fila.avancar('p-1', minutos(t0, 16));
    const etapas = fila.todasAsComandas[0]?.etapas ?? [];
    expect(etapas.map((e) => [e.nomeFase, e.concluidaEm])).toEqual([['Preparo', minutos(t0, 16)]]);
  });

  it('a loja muda as fases; quem já estava na fila segue o roteiro antigo', () => {
    const { fila, preparo, forno } = filaDaForneria();
    fila.incluir(comanda('p-1', 1), t0);
    fila.configurarFases([
      { ...preparo, tempoPrevistoMin: 10 },
      forno,
      { nome: 'Embalagem', tempoPrevistoMin: 3, enviaAoEntregador: true },
    ]);
    fila.incluir(comanda('p-2', 2), t0);
    const [antigo, novo] = fila.visao(t0).naFila;
    expect(antigo?.fase?.total).toBe(2);
    expect(novo?.fase?.total).toBe(3);
    expect(fila.fasesDaLoja.map((f) => f.nome)).toEqual(['Preparo', 'Forno', 'Embalagem']);
  });

  it('confere a configuração das fases', () => {
    const { fila } = filaDaForneria();
    expect(() => fila.configurarFases([])).toThrow('pelo menos uma fase');
    expect(() => fila.configurarFases([{ nome: ' ', tempoPrevistoMin: 5, enviaAoEntregador: false }])).toThrow('nome a cada fase');
    expect(() => fila.configurarFases([{ nome: 'Forno', tempoPrevistoMin: 0, enviaAoEntregador: false }])).toThrow('1 a 180');
    expect(() =>
      fila.configurarFases([
        { nome: 'Forno', tempoPrevistoMin: 5, enviaAoEntregador: false },
        { nome: 'forno', tempoPrevistoMin: 5, enviaAoEntregador: false },
      ]),
    ).toThrow('duas vezes');
  });

  it('pronto sai da faixa quando o pedido sai para entrega ou é retirado (DC-29)', () => {
    const { fila } = filaDaForneria();
    fila.incluir(comanda('p-1', 1), t0);
    fila.incluir(comanda('p-2', 2), t0);
    for (const id of ['p-1', 'p-2']) for (let i = 0; i < 4; i++) fila.avancar(id, t0);
    expect(fila.visao(t0).prontos).toHaveLength(2);
    expect(fila.despachar('p-1', minutos(t0, 30))).toBe(true);
    expect(fila.despachar('p-1', minutos(t0, 31))).toBe(false);
    expect(fila.despachar('p-desconhecido', t0)).toBe(false);
    expect(fila.visao(t0).prontos.map((c) => c.numero)).toEqual([2]);
  });
});

describe('Gerador de testes (ambiente local)', () => {
  it('esvazia as telas da cozinha, pronto ou não', () => {
    const { fila } = filaDaForneria();
    fila.incluir(comanda('p-1', 1), t0);
    fila.incluir(comanda('p-2', 2), t0);
    fila.avancar('p-1', t0);
    expect(fila.esvaziarParaTeste(minutos(t0, 5))).toBe(2);
    expect(fila.visao(minutos(t0, 5))).toMatchObject({ naFila: [], prontos: [] });
    expect(fila.esvaziarParaTeste(minutos(t0, 6))).toBe(0);
  });
});

describe('Pedido cancelado pela loja (UC08, 27/11/2026)', () => {
  it('sai das telas da cozinha, na fila, em andamento ou pronto; o aviso repetido não muda nada', () => {
    const { fila, preparo } = filaDaForneria();
    fila.incluir(comanda('p-1', 1), t0);
    fila.incluir(comanda('p-2', 2), t0);
    fila.avancar('p-2', minutos(t0, 1), { idFase: preparo.id, acao: 'comecar' });
    expect(fila.cancelar('p-1', minutos(t0, 2))).toBe(true);
    expect(fila.cancelar('p-2', minutos(t0, 2))).toBe(true);
    expect(fila.cancelar('p-2', minutos(t0, 3))).toBe(false);
    expect(fila.cancelar('nao-esta-na-fila', minutos(t0, 3))).toBe(false);
    const visao = fila.visao(minutos(t0, 4));
    expect(visao.naFila).toHaveLength(0);
    expect(visao.prontos).toHaveLength(0);
  });
});

describe('Mudar a posição do pedido na fila (RF-71, 01/12/2026)', () => {
  function tres() {
    const { fila, preparo } = filaDaForneria();
    fila.incluir(comanda('p-1', 1), t0);
    fila.incluir(comanda('p-2', 2), t0);
    fila.incluir(comanda('p-3', 3), t0);
    return { fila, preparo };
  }
  const ordem = (fila: FilaDeProducao) => fila.visao(t0).naFila.map((c) => c.numero);

  it('passar para o primeiro, subir e descer; nas pontas não muda nada', () => {
    const { fila } = tres();
    expect(fila.mover('p-3', 'primeiro')).toBe(true);
    expect(ordem(fila)).toEqual([3, 1, 2]);
    expect(fila.mover('p-2', 'subir')).toBe(true);
    expect(ordem(fila)).toEqual([3, 2, 1]);
    expect(fila.mover('p-3', 'descer')).toBe(true);
    expect(ordem(fila)).toEqual([2, 3, 1]);
    expect(fila.mover('p-2', 'primeiro')).toBe(false);
    expect(fila.mover('p-2', 'subir')).toBe(false);
    expect(fila.mover('p-1', 'descer')).toBe(false);
  });

  it('o pedido novo entra no fim sem desfazer a mudança (RF-70)', () => {
    const { fila } = tres();
    fila.mover('p-3', 'primeiro');
    fila.incluir(comanda('p-4', 4), minutos(t0, 1));
    expect(ordem(fila)).toEqual([3, 1, 2, 4]);
  });

  it('só o pedido que ainda espera ou está em preparo muda de posição; o pronto e o cancelado não contam', () => {
    const { fila, preparo } = tres();
    const [, forno] = fila.fasesDaLoja;
    fila.avancar('p-1', t0, { idFase: preparo.id, acao: 'comecar' });
    fila.avancar('p-1', t0, { idFase: preparo.id, acao: 'concluir' });
    fila.avancar('p-1', t0, { idFase: forno?.id ?? '', acao: 'comecar' });
    fila.avancar('p-1', t0, { idFase: forno?.id ?? '', acao: 'concluir' });
    expect(() => fila.mover('p-1', 'primeiro')).toThrow(/ainda está na fila/);
    fila.cancelar('p-2', t0);
    expect(fila.mover('p-3', 'subir')).toBe(false);
  });
});
