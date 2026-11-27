import { momentoNaLoja } from '../../../comum/dominio/data';
import { exigir } from '../../../comum/dominio/erro-de-dominio';

export type DiaDaSemana = 'dom' | 'seg' | 'ter' | 'qua' | 'qui' | 'sex' | 'sab';
export const DIAS_DA_SEMANA: readonly DiaDaSemana[] = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'];
const NOME_DO_DIA: Record<DiaDaSemana, string> = {
  dom: 'domingo',
  seg: 'segunda',
  ter: 'terça',
  qua: 'quarta',
  qui: 'quinta',
  sex: 'sexta',
  sab: 'sábado',
};

/** Minutos desde a meia-noite. `fecha` menor ou igual a `abre` = o turno passa da meia-noite. */
interface Turno {
  abre: number;
  fecha: number;
}

/** Turno como a tela do gestor mostra e envia (PN-09): { abre: '18:00', fecha: '00:30' }. */
export interface TurnoEmTexto {
  abre: string;
  fecha: string;
}

export interface DiaComTurnos {
  dia: DiaDaSemana;
  turnos: TurnoEmTexto[];
}

/** O que a loja mostra no cabeçalho (LJ-01): "Aberta até 23:30", "Fechada · abre amanhã às 18:00". */
export interface SituacaoDaLoja {
  aberta: boolean;
  texto: string;
}

function hora(minutos: number): string {
  const m = minutos % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

function horaDoFim(t: Turno): string {
  return t.fecha === 1440 ? '24:00' : hora(t.fecha);
}

function lerHora(texto: string): number {
  const m = /^(\d{2}):(\d{2})$/.exec(texto);
  const h = Number(m?.[1]);
  const min = Number(m?.[2]);
  exigir(m && h <= 24 && min < 60 && h * 60 + min <= 1440, 'HORARIO_INVALIDO', `Hora inválida: ${texto}. Use 18:00.`);
  return h * 60 + min;
}

function lerTurno(abre: string, fecha: string): Turno {
  const turno = { abre: lerHora(abre), fecha: lerHora(fecha) };
  exigir(turno.abre < 1440 && turno.abre !== turno.fecha, 'HORARIO_INVALIDO', `Turno inválido: ${abre} às ${fecha}.`);
  return turno;
}

/** Fim do turno em minutos contados da meia-noite do dia em que abre (passa de 1440 se vira a noite). */
function fimDo(t: Turno): number {
  return t.fecha <= t.abre ? t.fecha + 1440 : t.fecha;
}

/** "às 20:30" (hoje), "amanhã às 18:00" ou "quarta às 18:00", no relógio da loja. */
export function quandoNaLoja(agora: Date, momento: Date): string {
  const a = momentoNaLoja(agora);
  const m = momentoNaLoja(momento);
  const dias = Math.round((Date.parse(m.data) - Date.parse(a.data)) / 86_400_000);
  if (dias <= 0) return `às ${hora(m.minuto)}`;
  if (dias === 1) return `amanhã às ${hora(m.minuto)}`;
  return `${NOME_DO_DIA[DIAS_DA_SEMANA[m.dia] ?? 'dom']} às ${hora(m.minuto)}`;
}

/**
 * Horário de funcionamento da loja (RF-29, R9.1), no fuso da loja.
 * Texto guardado no banco: "seg=fechado;ter=18:00-23:30;sab=11:00-14:00,18:00-00:30".
 * Dia que não aparece está fechado. Turnos que se sobrepõem são recusados.
 */
export class HorarioDeFuncionamento {
  private constructor(private readonly turnos: ReadonlyMap<DiaDaSemana, readonly Turno[]>) {}

  static deTexto(texto: string): HorarioDeFuncionamento {
    const turnos = new Map<DiaDaSemana, Turno[]>(DIAS_DA_SEMANA.map((d) => [d, []]));
    for (const parte of texto.split(';').map((p) => p.trim()).filter(Boolean)) {
      const [dia = '', valor = ''] = parte.split('=').map((s) => s.trim());
      const doDia = turnos.get(dia as DiaDaSemana);
      exigir(doDia, 'HORARIO_INVALIDO', `Dia inválido no horário: ${dia}. Use dom, seg, ter, qua, qui, sex ou sab.`);
      if (valor === 'fechado') continue;
      for (const faixa of valor.split(',').map((f) => f.trim())) {
        const [inicio = '', fim = ''] = faixa.split('-');
        doDia.push(lerTurno(inicio, fim));
      }
    }
    return HorarioDeFuncionamento.montar(turnos);
  }

  /** UC10 (PN-09): o horário montado pela tela, dia por dia. Dia que não vier está fechado. */
  static dosDias(dias: readonly DiaComTurnos[]): HorarioDeFuncionamento {
    const turnos = new Map<DiaDaSemana, Turno[]>(DIAS_DA_SEMANA.map((d) => [d, []]));
    const vistos = new Set<DiaDaSemana>();
    for (const { dia, turnos: doDia } of dias) {
      const lista = turnos.get(dia);
      exigir(lista, 'HORARIO_INVALIDO', `Dia inválido no horário: ${dia}.`);
      exigir(!vistos.has(dia), 'HORARIO_INVALIDO', `O dia ${NOME_DO_DIA[dia]} veio repetido.`);
      vistos.add(dia);
      for (const t of doDia) lista.push(lerTurno(t.abre, t.fecha));
    }
    return HorarioDeFuncionamento.montar(turnos);
  }

  private static montar(turnos: Map<DiaDaSemana, Turno[]>): HorarioDeFuncionamento {
    DIAS_DA_SEMANA.forEach((dia, i) => {
      const doDia = turnos.get(dia) ?? [];
      doDia.sort((a, b) => a.abre - b.abre);
      doDia.forEach((t, j) => {
        const anterior = doDia[j - 1];
        exigir(!anterior || t.abre >= fimDo(anterior), 'HORARIO_SOBREPOSTO', `Os turnos de ${NOME_DO_DIA[dia]} se sobrepõem.`);
      });
      // O último turno pode virar a noite e invadir o primeiro do dia seguinte.
      const ultimo = doDia[doDia.length - 1];
      const seguinte = DIAS_DA_SEMANA[(i + 1) % 7] ?? 'dom';
      const primeiroDoSeguinte = turnos.get(seguinte)?.slice().sort((a, b) => a.abre - b.abre)[0];
      exigir(
        !ultimo || !primeiroDoSeguinte || fimDo(ultimo) <= 1440 + primeiroDoSeguinte.abre,
        'HORARIO_SOBREPOSTO',
        `Os turnos de ${NOME_DO_DIA[dia]} e ${NOME_DO_DIA[seguinte]} se sobrepõem.`,
      );
    });
    const horario = new HorarioDeFuncionamento(turnos);
    exigir(horario.emTexto().length <= 200, 'HORARIO_LONGO', 'O horário tem turnos demais para guardar.');
    return horario;
  }

  emTexto(): string {
    return DIAS_DA_SEMANA.map((d) => {
      const turnos = this.turnosDo(d);
      return `${d}=${turnos.length ? turnos.map((t) => `${hora(t.abre)}-${horaDoFim(t)}`).join(',') : 'fechado'}`;
    }).join(';');
  }

  /** Para a tela do gestor (PN-09): os sete dias, com os turnos em ordem. */
  porDia(): DiaComTurnos[] {
    return DIAS_DA_SEMANA.map((dia) => ({ dia, turnos: this.turnosDo(dia).map((t) => ({ abre: hora(t.abre), fecha: horaDoFim(t) })) }));
  }

  situacao(agora: Date): SituacaoDaLoja {
    const { dia, minuto } = momentoNaLoja(agora);
    const hoje = DIAS_DA_SEMANA[dia] ?? 'dom';
    const ontem = DIAS_DA_SEMANA[(dia + 6) % 7] ?? 'sab';

    const deOntem = this.turnosDo(ontem).find((t) => t.fecha <= t.abre && minuto < t.fecha);
    if (deOntem) return { aberta: true, texto: `Aberta até ${hora(deOntem.fecha)}` };
    const deHoje = this.turnosDo(hoje).find((t) =>
      t.fecha > t.abre ? minuto >= t.abre && minuto < t.fecha : minuto >= t.abre,
    );
    if (deHoje) return { aberta: true, texto: `Aberta até ${hora(deHoje.fecha)}` };

    const maisTardeHoje = this.turnosDo(hoje).find((t) => t.abre > minuto);
    if (maisTardeHoje) return { aberta: false, texto: `Fechada · abre hoje às ${hora(maisTardeHoje.abre)}` };
    for (let adiante = 1; adiante <= 7; adiante++) {
      const outro = DIAS_DA_SEMANA[(dia + adiante) % 7] ?? 'dom';
      const primeiro = this.turnosDo(outro)[0];
      if (primeiro) {
        const quando = adiante === 1 ? 'amanhã' : NOME_DO_DIA[outro];
        return { aberta: false, texto: `Fechada · abre ${quando} às ${hora(primeiro.abre)}` };
      }
    }
    return { aberta: false, texto: 'Fechada' };
  }

  /** O próximo início de turno depois de agora (pausa "até o próximo turno", UC10). Sem turno, nada. */
  proximaAbertura(agora: Date): Date | undefined {
    const { dia, minuto } = momentoNaLoja(agora);
    const inicioDoMinuto = Math.floor(agora.getTime() / 60_000) * 60_000;
    for (let adiante = 0; adiante <= 7; adiante++) {
      const outro = DIAS_DA_SEMANA[(dia + adiante) % 7] ?? 'dom';
      const turno = this.turnosDo(outro).find((t) => adiante > 0 || t.abre > minuto);
      if (turno) return new Date(inicioDoMinuto + (adiante * 1440 + turno.abre - minuto) * 60_000);
    }
    return undefined;
  }

  private turnosDo(dia: DiaDaSemana): readonly Turno[] {
    return this.turnos.get(dia) ?? [];
  }
}
