import { randomBytes, randomInt, scryptSync, timingSafeEqual } from 'node:crypto';
import { exigir } from '../../../comum/dominio/erro-de-dominio';

/**
 * Senhas da plataforma (equipe da loja e provedor, rodada 6): hash scrypt com sal, senha
 * temporária fácil de ditar e as regras para a senha nova.
 */

/** Sem letras e números que se confundem (O/0, I/1/L). */
const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const MINIMO = 8;
/** As mais usadas no Brasil e as óbvias de uma pizzaria. */
const FACEIS = new Set([
  '12345678',
  '123456789',
  '1234567890',
  '12341234',
  '87654321',
  'senha123',
  'senha1234',
  'senha12345',
  'password',
  'password1',
  'qwerty123',
  'abc12345',
  'abcd1234',
  'mudar123',
  'admin123',
  'pizza123',
  'pizzaria',
]);

export function hashDaSenha(senha: string): string {
  const sal = randomBytes(16);
  return `scrypt$${sal.toString('base64')}$${scryptSync(senha, sal, 64).toString('base64')}`;
}

export function senhaConfere(senha: string, hash: string): boolean {
  const [algoritmo, sal, esperado] = hash.split('$');
  if (algoritmo !== 'scrypt' || !sal || !esperado) return false;
  const calculado = scryptSync(senha, Buffer.from(sal, 'base64'), 64);
  const guardado = Buffer.from(esperado, 'base64');
  return guardado.length === calculado.length && timingSafeEqual(guardado, calculado);
}

/** "K7Q2-M9XA": 8 caracteres sorteados, fáceis de ditar. */
export function senhaTemporaria(): string {
  let s = '';
  for (let i = 0; i < 8; i++) s += ALFABETO[randomInt(ALFABETO.length)];
  return `${s.slice(0, 4)}-${s.slice(4)}`;
}

/** Pelo menos 8 caracteres e nada fácil de adivinhar (nem o próprio e-mail). */
export function conferirSenhaNova(nova: string, email: string): void {
  exigir(nova.length >= MINIMO, 'SENHA_CURTA', `A senha precisa de pelo menos ${MINIMO} caracteres.`);
  exigir(nova.length <= 128, 'SENHA_LONGA', 'A senha tem no máximo 128 caracteres.');
  const minuscula = nova.trim().toLowerCase();
  const facil = FACEIS.has(minuscula) || /^(.)\1+$/.test(minuscula) || minuscula === email || minuscula === email.split('@')[0];
  exigir(!facil, 'SENHA_FACIL', 'Essa senha é fácil de adivinhar. Use uma frase ou misture palavras e números.');
}
