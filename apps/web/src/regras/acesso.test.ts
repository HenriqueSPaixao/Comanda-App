import { describe, expect, it } from 'vitest';
import { destinoDoLogin, secoesDoPapel, voltaSegura } from './acesso';

describe('Login nas telas (rodada 6)', () => {
  it('a API pediu login ou troca de senha numa tela do painel: vai para /entrar e volta depois', () => {
    expect(destinoDoLogin(401, 'LOGIN_NECESSARIO', '/painel/fila')).toBe('/entrar?volta=%2Fpainel%2Ffila');
    expect(destinoDoLogin(403, 'TROCAR_SENHA', '/painel/novo')).toBe('/entrar?volta=%2Fpainel%2Fnovo');
    // Sem permissão não é falta de login: a tela mostra a mensagem.
    expect(destinoDoLogin(403, 'SEM_PERMISSAO', '/painel')).toBeUndefined();
    // A cozinha conecta o tablet pelo código; a loja do cliente não tem login.
    expect(destinoDoLogin(401, 'LOGIN_NECESSARIO', '/cozinha')).toBeUndefined();
    expect(destinoDoLogin(401, 'LOGIN_NECESSARIO', '/sacola')).toBeUndefined();
  });

  it('depois do login, só volta para um caminho do próprio site', () => {
    expect(voltaSegura('/painel/novo')).toBe('/painel/novo');
    expect(voltaSegura(null)).toBe('/painel/fila');
    expect(voltaSegura('https://golpe.example.com')).toBe('/painel/fila');
    expect(voltaSegura('//golpe.example.com')).toBe('/painel/fila');
    expect(voltaSegura('/\\golpe.example.com')).toBe('/painel/fila');
    expect(voltaSegura('/entrar')).toBe('/painel/fila');
  });

  it('a aba Testes só aparece no ambiente local (regressão de 25/11/2026: aparecia na internet e dava 404)', () => {
    expect(secoesDoPapel('Gestor', true)).toContain('testes');
    expect(secoesDoPapel('Gestor', false)).not.toContain('testes');
    expect(secoesDoPapel('Gestor')).not.toContain('testes');
  });

  it('a barra mostra só as seções do papel', () => {
    expect(secoesDoPapel('Gestor', true)).toEqual(['fila', 'novo', 'cardapio', 'promocoes', 'combos', 'cozinha', 'loja', 'fechamento', 'equipe', 'testes']);
    // UC10: o balcão abre a Loja só para pausar e reabrir os pedidos.
    expect(secoesDoPapel('Balcao')).toEqual(['fila', 'novo', 'loja']);
  });
});
