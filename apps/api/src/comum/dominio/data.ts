/** Fuso das lojas no Ciclo 1 (DF-10 do artefato 19). */
export const FUSO_DA_LOJA = 'America/Sao_Paulo';

const formatoDoDia = new Intl.DateTimeFormat('en-CA', {
  timeZone: FUSO_DA_LOJA,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Dia do calendário na loja, no formato AAAA-MM-DD. Um pedido às 23h50 não cai no dia seguinte. */
export function diaNaLoja(instante: Date): string {
  return formatoDoDia.format(instante);
}

const formatoDoMomento = new Intl.DateTimeFormat('en-US', {
  timeZone: FUSO_DA_LOJA,
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
const DIA_EM_INGLES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** O relógio da loja: dia (AAAA-MM-DD), dia da semana (0 = domingo) e minuto do dia. */
export interface MomentoNaLoja {
  data: string;
  dia: number;
  minuto: number;
}

/** Converte um instante para o relógio da loja (horário de funcionamento e promoções). */
export function momentoNaLoja(instante: Date): MomentoNaLoja {
  const partes = formatoDoMomento.formatToParts(instante);
  const valor = (tipo: string) => partes.find((p) => p.type === tipo)?.value ?? '';
  return {
    data: diaNaLoja(instante),
    dia: DIA_EM_INGLES.indexOf(valor('weekday')),
    minuto: Number(valor('hour')) * 60 + Number(valor('minute')),
  };
}

/** Compara textos ignorando maiúsculas, acentos e espaços nas pontas ("Funcionários" = "funcionarios"). */
export function mesmoTexto(a: string, b: string): boolean {
  const normalizar = (t: string) =>
    t.normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().toLowerCase();
  return normalizar(a) === normalizar(b);
}
