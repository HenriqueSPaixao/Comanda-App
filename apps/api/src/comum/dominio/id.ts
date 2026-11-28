import { randomBytes } from 'node:crypto';

let ultimoInstante = -1;
let sequencia = 0;

/**
 * Identificador de objeto (OID, Larman §38.9): UUID versão 7 (DF-02 do artefato 19).
 * Os 48 primeiros bits são o instante em milissegundos. Dentro do mesmo milissegundo,
 * os 12 bits seguintes são um contador (método 1 da RFC 9562), então a ordem dos ids
 * é a ordem de criação: o cardápio volta do banco na ordem em que foi cadastrado.
 */
/** O instante (ms) gravado num UUID v7; outro formato devolve indefinido. */
export function instanteDoId(id: string): number | undefined {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) return undefined;
  return Number.parseInt(id.replace('-', '').slice(0, 12), 16);
}

export function novoId(agora: number = Date.now()): string {
  let instante = agora;
  if (instante <= ultimoInstante) {
    instante = ultimoInstante;
    sequencia += 1;
    if (sequencia > 0xfff) {
      instante += 1;
      sequencia = 0;
    }
  } else {
    sequencia = 0;
  }
  ultimoInstante = instante;

  const bytes = randomBytes(16);
  let resto = instante;
  for (let i = 5; i >= 0; i--) {
    bytes[i] = resto % 256;
    resto = Math.floor(resto / 256);
  }
  bytes[6] = 0x70 | ((sequencia >> 8) & 0x0f); // versão 7 + 4 bits altos do contador
  bytes[7] = sequencia & 0xff; // 8 bits baixos do contador
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80; // variante RFC 9562
  const h = bytes.toString('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
