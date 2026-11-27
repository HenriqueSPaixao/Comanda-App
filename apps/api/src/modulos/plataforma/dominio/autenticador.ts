import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

/**
 * App autenticador (TOTP, RFC 6238), para o login do console do provedor (decisão de
 * 25/11/2026). HMAC-SHA1, passo de 30 segundos, 6 dígitos: o que o Google Authenticator e o
 * Microsoft Authenticator usam. Custo zero; não depende de nenhum serviço.
 */
const PASSO_S = 30;
const ALFABETO = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
/** Aceita o passo vizinho: o relógio do celular pode estar um pouco adiantado ou atrasado. */
const TOLERANCIA = 1;

export const passoDe = (agora: Date): number => Math.floor(agora.getTime() / 1000 / PASSO_S);

export function novoSegredo(): Buffer {
  return randomBytes(20);
}

export function paraBase32(bytes: Buffer): string {
  let bits = 0;
  let valor = 0;
  let saida = '';
  for (const byte of bytes) {
    valor = (valor << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      saida += ALFABETO[(valor >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) saida += ALFABETO[(valor << (5 - bits)) & 31];
  return saida;
}

export function deBase32(texto: string): Buffer {
  const limpo = texto.toUpperCase().replace(/[\s=-]/g, '');
  let bits = 0;
  let valor = 0;
  const bytes: number[] = [];
  for (const letra of limpo) {
    const indice = ALFABETO.indexOf(letra);
    if (indice < 0) throw new Error('Chave do autenticador inválida.');
    valor = (valor << 5) | indice;
    bits += 5;
    if (bits >= 8) {
      bytes.push((valor >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

/** HOTP (RFC 4226) no passo de tempo: o código que o app mostra. */
export function codigoDoAutenticador(segredo: Buffer, passo: number, digitos = 6): string {
  const contador = Buffer.alloc(8);
  contador.writeBigUInt64BE(BigInt(passo));
  const hmac = createHmac('sha1', segredo).update(contador).digest();
  const deslocamento = (hmac[hmac.length - 1] ?? 0) & 0x0f;
  const binario = (hmac.readUInt32BE(deslocamento) & 0x7fffffff) % 10 ** digitos;
  return String(binario).padStart(digitos, '0');
}

/**
 * Confere o código digitado no passo atual e nos vizinhos. Devolve o passo que bateu, ou
 * indefinido. Passo igual ou anterior ao último usado não vale: o mesmo código não entra duas vezes.
 */
export function conferirCodigo(segredo: Buffer, codigo: string, agora: Date, ultimoPassoUsado?: number): number | undefined {
  const digitado = codigo.replace(/\s/g, '');
  if (!/^\d{6}$/.test(digitado)) return undefined;
  const atual = passoDe(agora);
  for (let passo = atual - TOLERANCIA; passo <= atual + TOLERANCIA; passo++) {
    if (ultimoPassoUsado !== undefined && passo <= ultimoPassoUsado) continue;
    const esperado = codigoDoAutenticador(segredo, passo);
    if (timingSafeEqual(Buffer.from(esperado), Buffer.from(digitado))) return passo;
  }
  return undefined;
}

/** O endereço que o app lê pelo QR (formato "Key Uri" do Google Authenticator). */
export function uriDoAutenticador(segredoBase32: string, conta: string, emissor = 'Comanda Console'): string {
  const e = encodeURIComponent(emissor);
  return `otpauth://totp/${e}:${encodeURIComponent(conta)}?secret=${segredoBase32}&issuer=${e}&algorithm=SHA1&digits=6&period=30`;
}
