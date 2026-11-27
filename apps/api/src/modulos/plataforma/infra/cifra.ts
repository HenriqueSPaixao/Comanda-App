import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

/**
 * Cifra AES-256-GCM para o segredo do app autenticador do console (rodada 6, parte 2). A
 * chave vem do ambiente (CHAVE_DO_CONSOLE, 32 bytes em base64), nunca do banco: quem copiar
 * o banco não gera os códigos. O GCM confere a integridade: texto alterado não decifra.
 */
export class Cifra {
  private readonly chave: Buffer;

  constructor(chaveBase64: string) {
    this.chave = Buffer.from(chaveBase64, 'base64');
    if (this.chave.length !== 32) throw new Error('CHAVE_DO_CONSOLE precisa ter 32 bytes (em base64).');
  }

  /** "v1.<iv>.<etiqueta>.<texto>", tudo em base64url. */
  cifrar(dados: Buffer): string {
    const iv = randomBytes(12);
    const cifra = createCipheriv('aes-256-gcm', this.chave, iv);
    const texto = Buffer.concat([cifra.update(dados), cifra.final()]);
    return ['v1', iv, cifra.getAuthTag(), texto].map((p) => (typeof p === 'string' ? p : p.toString('base64url'))).join('.');
  }

  decifrar(guardado: string): Buffer {
    const [versao, iv, etiqueta, texto] = guardado.split('.');
    if (versao !== 'v1' || !iv || !etiqueta || !texto) throw new Error('Segredo cifrado em formato desconhecido.');
    const decifra = createDecipheriv('aes-256-gcm', this.chave, Buffer.from(iv, 'base64url'));
    decifra.setAuthTag(Buffer.from(etiqueta, 'base64url'));
    return Buffer.concat([decifra.update(Buffer.from(texto, 'base64url')), decifra.final()]);
  }
}
