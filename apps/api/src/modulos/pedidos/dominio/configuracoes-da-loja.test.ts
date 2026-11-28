import { describe, expect, it } from 'vitest';
import { Quantia } from '../../../comum/dominio/quantia';
import { HorarioDeFuncionamento } from './horario-de-funcionamento';
import { Loja } from './loja';

const reais = Quantia.deReais;
/** Terça, 24/11/2026, 20h: a loja de teste abre ter e qua, das 18:00 às 23:30. */
const ter20h = new Date('2026-11-24T20:00:00-03:00');
const minutos = (m: number) => new Date(ter20h.getTime() + m * 60_000);
const pizza = { idItem: 'calabresa', nome: 'Calabresa', precoUnitarioCentavos: 4900, precoBaseCentavos: 4900, opcoesAplicadas: [] };
const contato = { nome: 'Dona Maria', telefone: '(31) 98888-7777' };

function lojaDeTeste(): Loja {
  const loja = Loja.criar('tenant', 'Forneria Guadalupe', ter20h);
  loja.definirRegrasDeEntrega(reais(0), 40);
  loja.definirHorario(HorarioDeFuncionamento.deTexto('ter=18:00-23:30;qua=18:00-23:30'));
  return loja;
}

describe('Pausar pedidos (UC10, decisão de 26/11/2026)', () => {
  it('pausa por 30 minutos: fecha com "volta às" e reabre sozinha', () => {
    const loja = lojaDeTeste();
    loja.pausar(30, ter20h);
    expect(loja.situacao(minutos(10))).toEqual({ aberta: false, texto: 'Pausada · volta às 20:30' });
    expect(loja.situacao(minutos(31)).aberta).toBe(true);
  });

  it('até o próximo turno: volta na próxima abertura do horário', () => {
    const loja = lojaDeTeste();
    loja.pausarAteOProximoTurno(ter20h);
    expect(loja.situacao(new Date('2026-11-24T23:00:00-03:00'))).toEqual({ aberta: false, texto: 'Pausada · volta amanhã às 18:00' });
    // Fora do horário, a pausa que acaba na abertura não muda nada: vale o texto de sempre.
    expect(loja.situacao(new Date('2026-11-25T17:00:00-03:00'))).toEqual({ aberta: false, texto: 'Fechada · abre hoje às 18:00' });
    expect(loja.situacao(new Date('2026-11-25T18:01:00-03:00')).aberta).toBe(true);
  });

  it('pausa que passa do fecho: volta na abertura seguinte; pausa que passa da abertura: avisa a volta', () => {
    const loja = lojaDeTeste();
    loja.pausar(240, new Date('2026-11-24T22:00:00-03:00')); // até 02:00, mas a loja fecha às 23:30
    expect(loja.situacao(new Date('2026-11-24T22:30:00-03:00')).texto).toBe('Pausada · volta amanhã às 18:00');
    expect(loja.situacao(new Date('2026-11-24T23:45:00-03:00')).texto).toBe('Fechada · abre amanhã às 18:00');

    const almoco = lojaDeTeste();
    almoco.definirHorario(HorarioDeFuncionamento.deTexto('ter=11:00-14:00,18:00-23:30'));
    almoco.pausar(360, new Date('2026-11-24T13:30:00-03:00')); // até 19:30, depois da abertura das 18:00
    expect(almoco.situacao(new Date('2026-11-24T15:00:00-03:00')).texto).toBe('Pausada · volta às 19:30');
    expect(almoco.situacao(new Date('2026-11-24T19:31:00-03:00')).aberta).toBe(true);
  });

  it('reabrir antes da hora', () => {
    const loja = lojaDeTeste();
    loja.pausar(60, ter20h);
    loja.retomar();
    expect(loja.situacao(minutos(5)).aberta).toBe(true);
    expect(loja.pausadaAte).toBeUndefined();
  });

  it('pausa de 0 minutos ou de mais de 12 horas é recusada; sem horário, não há próximo turno', () => {
    const loja = lojaDeTeste();
    expect(() => loja.pausar(0, ter20h)).toThrow(/minutos/);
    expect(() => loja.pausar(13 * 60, ter20h)).toThrow(/minutos/);
    const semHorario = lojaDeTeste();
    semHorario.definirHorario(HorarioDeFuncionamento.deTexto(''));
    expect(() => semHorario.pausarAteOProximoTurno(ter20h)).toThrow(/próximo turno/);
  });

  it('pausada, o site é recusado e o balcão confirma o aviso, com a hora da volta', () => {
    const loja = lojaDeTeste();
    loja.pausar(30, ter20h);
    const doSite = loja.novoPedido(ter20h);
    doSite.adicionarLinha(pizza, 1);
    doSite.definirEntrega('Retirada', contato);
    doSite.definirPagamento('Dinheiro');
    expect(() => loja.confirmar(doSite, minutos(5))).toThrow(/não está recebendo pedidos/);
    const porTelefone = loja.novoPedido(ter20h);
    porTelefone.adicionarLinha(pizza, 1);
    porTelefone.definirCanal('Telefone');
    porTelefone.definirEntrega('Retirada', contato);
    porTelefone.definirPagamento('Dinheiro');
    expect(() => loja.confirmar(porTelefone, minutos(5))).toThrow('A loja está fechada agora (volta às 20:30). Lançar mesmo assim?');
  });
});

describe('Bairros e tempo de entrega (UC10, decisão de 26/11/2026)', () => {
  it('o tempo prometido é o preparo mais o tempo do bairro; na retirada, só o preparo', () => {
    const loja = lojaDeTeste();
    const centro = loja.cadastrarZona('Centro', reais(5), 15);
    const entrega = loja.novoPedido(ter20h);
    entrega.adicionarLinha(pizza, 1);
    entrega.definirEntrega('Entrega', contato, { logradouro: 'Rua A', numero: '1', bairro: 'Centro' }, centro);
    entrega.definirPagamento('Dinheiro');
    loja.confirmar(entrega, ter20h);
    expect(entrega.tempoEstimadoMin).toBe(55);

    const retirada = loja.novoPedido(ter20h);
    retirada.adicionarLinha(pizza, 1);
    retirada.definirEntrega('Retirada', contato);
    retirada.definirPagamento('Dinheiro');
    loja.confirmar(retirada, ter20h);
    expect(retirada.tempoEstimadoMin).toBe(40);
  });

  it('altera nome, taxa e tempo do bairro; nome repetido é recusado', () => {
    const loja = lojaDeTeste();
    const centro = loja.cadastrarZona('Centro', reais(5), 10);
    const norte = loja.cadastrarZona('Setor Norte', reais(7), 20);
    loja.alterarZona(centro.id, { nome: 'Centro Histórico', taxa: reais(6), tempoMin: 12 });
    expect(loja.zonaQueAtende('centro histórico')).toMatchObject({ nome: 'Centro Histórico', tempoMin: 12 });
    expect(loja.zonaQueAtende('centro histórico')?.taxa.centavos).toBe(600);
    expect(() => loja.alterarZona(norte.id, { nome: 'Centro histórico', taxa: reais(7), tempoMin: 20 })).toThrow(/já está cadastrado/);
  });

  it('parar de atender um bairro: some da sacola, e pode voltar', () => {
    const loja = lojaDeTeste();
    const centro = loja.cadastrarZona('Centro', reais(5), 10);
    loja.pararDeAtender(centro.id);
    expect(loja.zonaQueAtende('Centro')).toBeUndefined();
    expect(loja.zonas.find((z) => z.id === centro.id)?.ativa).toBe(false);
    // O nome continua reservado: em vez de cadastrar de novo, volta a atender.
    expect(() => loja.cadastrarZona('Centro', reais(5), 10)).toThrow(/já está cadastrado/);
    loja.voltarAAtender(centro.id);
    expect(loja.zonaQueAtende('Centro')).toBeDefined();
  });

  it('taxa negativa e tempo de bairro fora de 0 a 180 minutos são recusados', () => {
    const loja = lojaDeTeste();
    expect(() => loja.cadastrarZona('Centro', Quantia.deCentavos(-100), 10)).toThrow();
    expect(() => loja.cadastrarZona('Centro', reais(5), 181)).toThrow(/minutos/);
    expect(() => loja.cadastrarZona('Centro', reais(5), -1)).toThrow(/minutos/);
  });

  it('tempo de preparo de 5 a 180 minutos', () => {
    const loja = lojaDeTeste();
    expect(() => loja.definirRegrasDeEntrega(reais(0), 4)).toThrow(/minutos/);
    expect(() => loja.definirRegrasDeEntrega(reais(0), 181)).toThrow(/minutos/);
    loja.definirRegrasDeEntrega(reais(30), 35);
    expect(loja.tempoPreparoPadraoMin).toBe(35);
  });
});

describe('Horário montado pela tela (UC10)', () => {
  it('monta pelos dias e devolve por dia, com mais de um turno', () => {
    const h = HorarioDeFuncionamento.dosDias([
      { dia: 'sab', turnos: [{ abre: '18:00', fecha: '00:30' }, { abre: '11:00', fecha: '14:00' }] },
      { dia: 'ter', turnos: [{ abre: '18:00', fecha: '23:30' }] },
    ]);
    expect(h.emTexto()).toBe('dom=fechado;seg=fechado;ter=18:00-23:30;qua=fechado;qui=fechado;sex=fechado;sab=11:00-14:00,18:00-00:30');
    expect(h.porDia().find((d) => d.dia === 'sab')?.turnos).toEqual([
      { abre: '11:00', fecha: '14:00' },
      { abre: '18:00', fecha: '00:30' },
    ]);
  });

  it('turnos do mesmo dia que se sobrepõem são recusados', () => {
    expect(() => HorarioDeFuncionamento.dosDias([{ dia: 'ter', turnos: [{ abre: '18:00', fecha: '23:00' }, { abre: '22:00', fecha: '23:30' }] }])).toThrow(
      /sobrepõem/,
    );
  });

  it('a próxima abertura depois de agora', () => {
    const h = HorarioDeFuncionamento.deTexto('ter=18:00-23:30;qua=18:00-23:30');
    expect(h.proximaAbertura(ter20h)).toEqual(new Date('2026-11-25T18:00:00-03:00'));
    expect(h.proximaAbertura(new Date('2026-11-24T10:00:00-03:00'))).toEqual(new Date('2026-11-24T18:00:00-03:00'));
    expect(HorarioDeFuncionamento.deTexto('').proximaAbertura(ter20h)).toBeUndefined();
  });
});

describe('Telefone da loja para o cliente (UC08, 27/11/2026)', () => {
  it('guarda só os dígitos, com DDI; vazio tira; número sem DDD é recusado', () => {
    const loja = lojaDeTeste();
    loja.definirTelefone(' (31) 3333-4444 ');
    expect(loja.telefone).toBe('553133334444');
    loja.definirTelefone('(31) 99999-0000');
    expect(loja.telefone).toBe('5531999990000');
    loja.definirTelefone('');
    expect(loja.telefone).toBeUndefined();
    expect(() => loja.definirTelefone('9999-0000')).toThrow(/DDD/);
  });
});
