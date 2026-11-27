import type { MomentoNaLoja } from '../../../comum/dominio/data';
import { exigir } from '../../../comum/dominio/erro-de-dominio';

/** Quando uma promoção ou um combo vale, no relógio da loja (RF-81, RF-82). */
export interface Vigencia {
  /** Primeiro e último dia (AAAA-MM-DD), inclusive. Ausentes = sem data marcada. */
  inicio?: string;
  fim?: string;
  /** Dias da semana (0 = domingo). Os 7 = todo dia. */
  dias: number[];
  /** Faixa de horário "HH:MM"; ausente = o dia todo. `ate` antes de `das` passa da meia-noite. */
  das?: string;
  ate?: string;
}

export const TODO_DIA = [0, 1, 2, 3, 4, 5, 6];

const DATA = /^\d{4}-\d{2}-\d{2}$/;
const HORA = /^([01]\d|2[0-3]):([0-5]\d)$/;

function minutos(hora: string): number {
  return Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5));
}

function diaAnterior(data: string): string {
  const [ano, mes, dia] = data.split('-').map(Number);
  return new Date(Date.UTC(ano ?? 0, (mes ?? 1) - 1, (dia ?? 1) - 1)).toISOString().slice(0, 10);
}

function dataValida(data: string): boolean {
  return DATA.test(data) && new Date(`${data}T00:00:00Z`).toISOString().startsWith(data);
}

/** Vale neste momento? Dentro das datas, no dia da semana e no horário. */
export function valeNaVigencia(vigencia: Vigencia, momento: MomentoNaLoja): boolean {
  const { inicio, fim, dias, das, ate } = vigencia;
  const noDia = (data: string, dia: number) => (!inicio || data >= inicio) && (!fim || data <= fim) && dias.includes(dia);
  if (das === undefined || ate === undefined) return noDia(momento.data, momento.dia);
  const [de, a] = [minutos(das), minutos(ate)];
  if (de < a) return noDia(momento.data, momento.dia) && momento.minuto >= de && momento.minuto < a;
  // A faixa passa da meia-noite: vale depois de `das` e, no dia seguinte, antes de `ate`.
  if (momento.minuto >= de) return noDia(momento.data, momento.dia);
  return momento.minuto < a && noDia(diaAnterior(momento.data), (momento.dia + 6) % 7);
}

/** Confere e limpa a vigência que veio do painel. */
export function validarVigencia(v: Vigencia): Vigencia {
  const dias = [...new Set(v.dias)].sort((a, b) => a - b);
  exigir(dias.length > 0, 'DIAS_OBRIGATORIOS', 'Escolha pelo menos um dia da semana.');
  exigir(
    dias.every((d) => Number.isInteger(d) && d >= 0 && d <= 6),
    'DIA_INVALIDO',
    'Dia da semana inválido.',
  );
  const limpa: Vigencia = { dias };
  for (const campo of ['inicio', 'fim'] as const) {
    const data = v[campo]?.trim();
    if (!data) continue;
    exigir(dataValida(data), 'DATA_INVALIDA', `Data inválida: ${data}.`);
    limpa[campo] = data;
  }
  exigir(!limpa.inicio || !limpa.fim || limpa.inicio <= limpa.fim, 'PERIODO_INVALIDO', 'A data final vem depois da inicial.');

  const das = v.das?.trim();
  const ate = v.ate?.trim();
  if (das || ate) {
    exigir(das && ate, 'HORARIO_INCOMPLETO', 'Informe o horário de início e de fim, ou deixe os dois vazios.');
    exigir(HORA.test(das) && HORA.test(ate), 'HORARIO_INVALIDO', 'Use o horário no formato 18:00.');
    exigir(das !== ate, 'HORARIO_INVALIDO', 'O horário de início e o de fim não podem ser iguais.');
    limpa.das = das;
    limpa.ate = ate;
  }
  return limpa;
}
