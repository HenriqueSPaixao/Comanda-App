import type { ItemCotado } from '@comanda/contratos';
import { describe, expect, it } from 'vitest';
import { HorarioDeFuncionamento } from './horario-de-funcionamento';
import { Loja } from './loja';

// Novembro de 2026: segunda 16, terça 17, sexta 20, sábado 21. São Paulo = UTC−3.
const em = (iso: string) => new Date(`${iso}-03:00`);
const horario = HorarioDeFuncionamento.deTexto('seg=fechado;ter=18:00-23:30;sex=18:00-00:30;sab=11:00-14:00,18:00-23:30');

describe('HorarioDeFuncionamento (RF-29)', () => {
  it('guarda e lê o mesmo texto, com os dias que faltam fechados', () => {
    expect(horario.emTexto()).toBe(
      'dom=fechado;seg=fechado;ter=18:00-23:30;qua=fechado;qui=fechado;sex=18:00-00:30;sab=11:00-14:00,18:00-23:30',
    );
    expect(HorarioDeFuncionamento.deTexto(horario.emTexto()).emTexto()).toBe(horario.emTexto());
  });

  it('recusa dia ou hora inválidos', () => {
    expect(() => HorarioDeFuncionamento.deTexto('terca=18:00-23:00')).toThrow(/Dia inválido/);
    expect(() => HorarioDeFuncionamento.deTexto('ter=18h-23h')).toThrow(/inválid/);
    expect(() => HorarioDeFuncionamento.deTexto('ter=25:00-23:00')).toThrow(/inválid/);
    expect(() => HorarioDeFuncionamento.deTexto('ter=18:00-18:00')).toThrow(/Turno inválido/);
  });

  it('está aberta dentro do turno e fechada fora dele', () => {
    expect(horario.situacao(em('2026-11-17T19:00:00'))).toEqual({ aberta: true, texto: 'Aberta até 23:30' });
    expect(horario.situacao(em('2026-11-17T23:30:00')).aberta).toBe(false);
    expect(horario.situacao(em('2026-11-17T17:00:00'))).toEqual({ aberta: false, texto: 'Fechada · abre hoje às 18:00' });
  });

  it('turno que passa da meia-noite continua aberto no dia seguinte', () => {
    expect(horario.situacao(em('2026-11-20T23:50:00'))).toEqual({ aberta: true, texto: 'Aberta até 00:30' });
    expect(horario.situacao(em('2026-11-21T00:15:00'))).toEqual({ aberta: true, texto: 'Aberta até 00:30' });
    expect(horario.situacao(em('2026-11-21T00:45:00'))).toEqual({ aberta: false, texto: 'Fechada · abre hoje às 11:00' });
  });

  it('entre dois turnos do mesmo dia, avisa o próximo', () => {
    expect(horario.situacao(em('2026-11-21T15:00:00'))).toEqual({ aberta: false, texto: 'Fechada · abre hoje às 18:00' });
  });

  it('dia fechado avisa o próximo dia aberto', () => {
    expect(horario.situacao(em('2026-11-16T15:00:00'))).toEqual({ aberta: false, texto: 'Fechada · abre amanhã às 18:00' });
    expect(horario.situacao(em('2026-11-18T12:00:00'))).toEqual({ aberta: false, texto: 'Fechada · abre sexta às 18:00' });
    expect(HorarioDeFuncionamento.deTexto('').situacao(em('2026-11-18T12:00:00'))).toEqual({ aberta: false, texto: 'Fechada' });
  });
});

describe('Loja — horário na confirmação (R9.1)', () => {
  const coca: ItemCotado = { idItem: 'item-coca', nome: 'Coca-Cola 2 L', precoUnitarioCentavos: 1200, precoBaseCentavos: 1200, opcoesAplicadas: [] };

  function pedidoDeRetirada(loja: Loja, agora: Date) {
    const pedido = loja.novoPedido(agora);
    pedido.adicionarLinha(coca, 1);
    pedido.definirEntrega('Retirada', { nome: 'Carla M.', telefone: '(31) 99999-0000' });
    pedido.definirPagamento('Dinheiro');
    return pedido;
  }

  it('não confirma pedido com a loja fechada', () => {
    const loja = Loja.criar('tenant', 'Forneria Guadalupe', em('2026-11-17T12:00:00'));
    loja.definirHorario(horario);
    const pedido = pedidoDeRetirada(loja, em('2026-11-17T12:00:00'));
    expect(() => loja.confirmar(pedido, em('2026-11-17T12:00:00'))).toThrow(/não está recebendo pedidos agora \(fechada · abre hoje às 18:00\)/);
    expect(pedido.numero).toBeUndefined();
  });

  it('confirma dentro do horário; sem horário cadastrado, não bloqueia', () => {
    const aberta = Loja.criar('tenant', 'Forneria Guadalupe', em('2026-11-17T19:00:00'));
    aberta.definirHorario(horario);
    const pedido = pedidoDeRetirada(aberta, em('2026-11-17T19:00:00'));
    aberta.confirmar(pedido, em('2026-11-17T19:00:00'));
    expect(pedido.numero).toBe(1);

    const semHorario = Loja.criar('tenant', 'Outra', em('2026-11-16T03:00:00'));
    expect(semHorario.situacao(em('2026-11-16T03:00:00')).aberta).toBe(true);
    expect(semHorario.horario).toBeUndefined();
  });
});
