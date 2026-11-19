import { FUSO_DA_LOJA } from '../../../comum/dominio/data';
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
const DIA_EM_INGLES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Minutos desde a meia-noite. `fecha` menor ou igual a `abre` = o turno passa da meia-noite. */
interface Turno {
  abre: number;
  fecha: number;
}

/** O que a loja mostra no cabeçalho (LJ-01): "Aberta até 23:30", "Fechada · abre amanhã às 18:00". */
export interface SituacaoDaLoja {
  aberta: boolean;
  texto: string;
}

const formatoNaLoja = new Intl.DateTimeFormat('en-US', {
  timeZone: FUSO_DA_LOJA,
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** Dia da semana (0 = domingo) e minuto do dia no fuso da loja. */
function momentoNaLoja(instante: Date): { dia: number; minuto: number } {
  const partes = formatoNaLoja.formatToParts(instante);
  const valor = (tipo: string) => partes.find((p) => p.type === tipo)?.value ?? '';
  return {
    dia: DIA_EM_INGLES.indexOf(valor('weekday')),
    minuto: Number(valor('hour')) * 60 + Number(valor('minute')),
  };
}

function hora(minutos: number): string {
  const m = minutos % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

function lerHora(texto: string): number {
  const m = /^(\d{2}):(\d{2})$/.exec(texto);
  const h = Number(m?.[1]);
  const min = Number(m?.[2]);
  exigir(m && h <= 24 && min < 60 && h * 60 + min <= 1440, 'HORARIO_INVALIDO', `Hora inválida: ${texto}. Use 18:00.`);
  return h * 60 + min;
}

/**
 * Horário de funcionamento da loja (RF-29, R9.1), no fuso da loja.
 * Texto guardado no banco: "seg=fechado;ter=18:00-23:30;sab=11:00-14:00,18:00-00:30".
 * Dia que não aparece está fechado.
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
        const turno = { abre: lerHora(inicio), fecha: lerHora(fim) };
        exigir(turno.abre < 1440 && turno.abre !== turno.fecha, 'HORARIO_INVALIDO', `Turno inválido: ${faixa}.`);
        doDia.push(turno);
      }
      doDia.sort((a, b) => a.abre - b.abre);
    }
    const horario = new HorarioDeFuncionamento(turnos);
    exigir(horario.emTexto().length <= 200, 'HORARIO_LONGO', 'O horário tem turnos demais para guardar.');
    return horario;
  }

  emTexto(): string {
    return DIAS_DA_SEMANA.map((d) => {
      const turnos = this.turnosDo(d);
      return `${d}=${turnos.length ? turnos.map((t) => `${hora(t.abre)}-${t.fecha === 1440 ? '24:00' : hora(t.fecha)}`).join(',') : 'fechado'}`;
    }).join(';');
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

  private turnosDo(dia: DiaDaSemana): readonly Turno[] {
    return this.turnos.get(dia) ?? [];
  }
}
