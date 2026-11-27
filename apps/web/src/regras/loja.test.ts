import { describe, expect, it } from 'vitest';
import { type DiaComTurnos, OPCOES_DE_PAUSA, faixaDoTempo, horarioParaOServidor, horarioParaATela, reaisNoCampo, repetirEmTodos, semanaDaTela, textoDoTempo, tomDaSituacao } from './loja';

const horario: DiaComTurnos[] = [
  { dia: 'dom', turnos: [] },
  { dia: 'seg', turnos: [] },
  { dia: 'ter', turnos: [{ abre: '18:00', fecha: '23:30' }] },
  { dia: 'qua', turnos: [] },
  { dia: 'qui', turnos: [] },
  { dia: 'sex', turnos: [] },
  { dia: 'sab', turnos: [{ abre: '11:00', fecha: '14:00' }, { abre: '18:00', fecha: '00:30' }] },
];

describe('Tempo prometido ao cliente (UC10, decisão de 26/11/2026)', () => {
  it('na entrega com o tempo do bairro, o total; sem ele, o preparo mais o caminho; na retirada, o preparo', () => {
    expect(textoDoTempo('Entrega', 55, true)).toBe('Chega em cerca de 55 min.');
    expect(textoDoTempo('Entrega', 40, false)).toBe('Fica pronto em cerca de 40 min, mais o caminho até você.');
    expect(textoDoTempo('Retirada', 40, false)).toBe('Fica pronto para retirar em cerca de 40 min.');
    expect(textoDoTempo(undefined, 40, false)).toBe('Fica pronto em cerca de 40 min.');
  });
});

describe('Tempo no cabeçalho da loja (LJ-01)', () => {
  it('do bairro mais perto ao mais longe; sem tempo de bairro, só o preparo', () => {
    expect(faixaDoTempo(40, [{ tempoMin: 25 }, { tempoMin: 10 }])).toBe('50–65 min');
    expect(faixaDoTempo(40, [{ tempoMin: 15 }, { tempoMin: 15 }])).toBe('55 min');
    expect(faixaDoTempo(40, [{ tempoMin: 0 }])).toBe('40 min');
    expect(faixaDoTempo(40, [])).toBe('40 min');
  });
});

describe('Tela de configurações da loja (PN-09)', () => {
  it('a semana começa na segunda, com o nome de cada dia', () => {
    expect(semanaDaTela(horario).map((d) => d.nome)).toEqual(['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo']);
    expect(semanaDaTela(horario)[1]).toMatchObject({ dia: 'ter', turnos: [{ abre: '18:00', fecha: '23:30' }] });
  });

  it('repetir os turnos de um dia em todos os outros', () => {
    const todos = repetirEmTodos(horario, 'ter');
    expect(todos.every((d) => d.turnos.length === 1 && d.turnos[0]?.abre === '18:00')).toBe(true);
    // Cópia: mexer num dia não muda o outro.
    expect(todos[0]?.turnos).not.toBe(todos[1]?.turnos);
    expect(horario[0]?.turnos).toEqual([]);
  });

  it('as pausas: 30 min, 1 hora, 2 horas e até o próximo turno', () => {
    expect(OPCOES_DE_PAUSA.map((o) => o.rotulo)).toEqual(['30 min', '1 hora', '2 horas', 'Até o próximo turno']);
    expect(OPCOES_DE_PAUSA.map((o) => o.pedido)).toEqual([{ minutos: 30 }, { minutos: 60 }, { minutos: 120 }, { ateOProximoTurno: true }]);
  });

  it('o valor em reais no campo, com vírgula', () => {
    expect(reaisNoCampo(500)).toBe('5,00');
    expect(reaisNoCampo(0)).toBe('0,00');
    expect(reaisNoCampo(12345)).toBe('123,45');
  });
});

describe('Meia-noite no campo de hora e a cor da situação (PN-09)', () => {
  it('o campo de hora não tem 24:00: a tela mostra 00:00 e devolve 24:00', () => {
    const doServidor: DiaComTurnos[] = [{ dia: 'dom', turnos: [{ abre: '00:00', fecha: '24:00' }, { abre: '18:00', fecha: '00:30' }] }];
    const naTela = horarioParaATela(doServidor);
    expect(naTela[0]?.turnos).toEqual([{ abre: '00:00', fecha: '00:00' }, { abre: '18:00', fecha: '00:30' }]);
    expect(horarioParaOServidor(naTela)[0]?.turnos).toEqual([{ abre: '00:00', fecha: '24:00' }, { abre: '18:00', fecha: '00:30' }]);
  });

  it('aberta em verde, pausada em atenção, fechada em vermelho', () => {
    expect(tomDaSituacao({ aberta: true, texto: 'Aberta até 23:30' })).toBe('pronto');
    expect(tomDaSituacao({ aberta: false, texto: 'Pausada · volta às 20:30' })).toBe('conferir');
    expect(tomDaSituacao({ aberta: false, texto: 'Fechada · abre amanhã às 18:00' })).toBe('atrasado');
  });
});
