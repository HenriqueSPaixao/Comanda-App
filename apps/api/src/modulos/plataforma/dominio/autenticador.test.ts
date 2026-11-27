import { describe, expect, it } from 'vitest';
import { codigoDoAutenticador, conferirCodigo, deBase32, paraBase32, passoDe, uriDoAutenticador } from './autenticador';

// RFC 6238, apêndice B: segredo "12345678901234567890" (ASCII), HMAC-SHA1, passo de 30 s.
const SEGREDO_DA_RFC = Buffer.from('12345678901234567890', 'ascii');
const em = (segundos: number) => new Date(segundos * 1000);

describe('App autenticador (TOTP, RFC 6238)', () => {
  it('bate com os vetores de teste da RFC (8 dígitos)', () => {
    const casos: [number, string][] = [
      [59, '94287082'],
      [1111111109, '07081804'],
      [1111111111, '14050471'],
      [1234567890, '89005924'],
      [2000000000, '69279037'],
      [20000000000, '65353130'],
    ];
    for (const [segundos, esperado] of casos) expect(codigoDoAutenticador(SEGREDO_DA_RFC, passoDe(em(segundos)), 8), String(segundos)).toBe(esperado);
  });

  it('com 6 dígitos, são os 6 últimos (o que o app do celular mostra)', () => {
    expect(codigoDoAutenticador(SEGREDO_DA_RFC, passoDe(em(1111111109)))).toBe('081804');
  });

  it('base32 de ida e volta, aceitando espaços e minúsculas (como a pessoa digita no app)', () => {
    expect(paraBase32(SEGREDO_DA_RFC)).toBe('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
    expect(deBase32('gezd gnbv gy3t qojq gezd gnbv gy3t qojq').equals(SEGREDO_DA_RFC)).toBe(true);
  });

  it('aceita o código do passo atual e do vizinho (relógio do celular um pouco fora)', () => {
    const agora = em(1111111111);
    const passo = passoDe(agora);
    expect(conferirCodigo(SEGREDO_DA_RFC, codigoDoAutenticador(SEGREDO_DA_RFC, passo), agora)).toBe(passo);
    expect(conferirCodigo(SEGREDO_DA_RFC, codigoDoAutenticador(SEGREDO_DA_RFC, passo - 1), agora)).toBe(passo - 1);
    expect(conferirCodigo(SEGREDO_DA_RFC, codigoDoAutenticador(SEGREDO_DA_RFC, passo + 1), agora)).toBe(passo + 1);
    expect(conferirCodigo(SEGREDO_DA_RFC, codigoDoAutenticador(SEGREDO_DA_RFC, passo - 3), agora)).toBeUndefined();
    expect(conferirCodigo(SEGREDO_DA_RFC, '12345', agora)).toBeUndefined();
  });

  it('o mesmo código não serve duas vezes (quem viu por cima do ombro não reaproveita)', () => {
    const agora = em(1111111111);
    const passo = passoDe(agora);
    const codigo = codigoDoAutenticador(SEGREDO_DA_RFC, passo);
    expect(conferirCodigo(SEGREDO_DA_RFC, codigo, agora, passo)).toBeUndefined();
    expect(conferirCodigo(SEGREDO_DA_RFC, codigo, agora, passo - 1)).toBe(passo);
  });

  it('o endereço otpauth que o app lê pelo QR', () => {
    expect(uriDoAutenticador('GEZDGNBVGY3TQOJQ', 'henrique@comanda.app')).toBe(
      'otpauth://totp/Comanda%20Console:henrique%40comanda.app?secret=GEZDGNBVGY3TQOJQ&issuer=Comanda%20Console&algorithm=SHA1&digits=6&period=30',
    );
  });
});
