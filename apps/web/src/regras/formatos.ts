// Formatos usados nas telas internas. Funções puras, com teste (formatos.test.ts).

/** "5531934662472" ou "31934662472" → "(31) 93466-2472"; o que não for telefone volta igual. */
/** "39,90", "R$ 39" ou "39.90" em centavos; vazio ou inválido = indefinido. */
export function centavosDe(texto: string): number | undefined {
  const limpo = texto.replace(/[R$\s]/g, '').replace(/\.(?=\d{3}\b)/g, '').replace(',', '.');
  const valor = Number(limpo);
  return limpo && Number.isFinite(valor) ? Math.round(valor * 100) : undefined;
}

export function telefone(digitos: string): string {
  const local = digitos.startsWith('55') && digitos.length >= 12 ? digitos.slice(2) : digitos;
  const m = /^(\d{2})(\d{4,5})(\d{4})$/.exec(local);
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : digitos;
}

/** "8 min", "2 h 15 min", "1 dia", "4 dias". */
export function tempoDesde(iso: string | undefined, agora: number): string {
  const minutos = iso ? Math.max(0, Math.floor((agora - Date.parse(iso)) / 60_000)) : 0;
  if (minutos < 60) return `${minutos} min`;
  if (minutos < 24 * 60) return `${Math.floor(minutos / 60)} h ${minutos % 60} min`;
  const dias = Math.floor(minutos / (24 * 60));
  return dias === 1 ? '1 dia' : `${dias} dias`;
}

/** "19:42", ou "20/11 19:42" quando não é do mesmo dia de `hoje`. */
export function horaComData(iso: string | undefined, hoje: Date = new Date()): string {
  if (!iso) return '';
  const quando = new Date(iso);
  const horario = quando.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return quando.toDateString() === hoje.toDateString()
    ? horario
    : `${quando.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} ${horario}`;
}
