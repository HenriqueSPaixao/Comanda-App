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

/** Compara textos ignorando maiúsculas, acentos e espaços nas pontas ("Funcionários" = "funcionarios"). */
export function mesmoTexto(a: string, b: string): boolean {
  const normalizar = (t: string) =>
    t.normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().toLowerCase();
  return normalizar(a) === normalizar(b);
}
