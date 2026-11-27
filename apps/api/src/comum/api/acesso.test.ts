import { describe, expect, it } from 'vitest';
import { type SessaoVerificada, decidirAcesso, lerCookie } from './acesso';

const balcao: SessaoVerificada = { quem: { tipo: 'Pessoa', id: 'c1', nome: 'Ana', papel: 'Balcao' }, trocarSenha: false };
const gestor: SessaoVerificada = { quem: { tipo: 'Pessoa', id: 'c2', nome: 'Carla', papel: 'Gestor' }, trocarSenha: false };
const base = { metodo: 'GET', host: 'forneria.comanda.app', ambienteLocal: false } as const;

describe('Quem pode chamar cada rota do painel (rodada 6)', () => {
  it('sem sessão: 401, para a tela pedir o login', () => {
    expect(decidirAcesso({ ...base, sessao: undefined, acao: 'fila' })).toMatchObject({ status: 401, codigo: 'LOGIN_NECESSARIO' });
  });

  it('com a senha temporária: só depois de trocar', () => {
    expect(decidirAcesso({ ...base, sessao: { ...balcao, trocarSenha: true }, acao: 'fila' })).toMatchObject({ status: 403, codigo: 'TROCAR_SENHA' });
  });

  it('o balcão abre a fila, mas não mexe no cardápio', () => {
    expect(decidirAcesso({ ...base, sessao: balcao, acao: 'fila' })).toBe('ok');
    expect(decidirAcesso({ ...base, sessao: balcao, acao: 'cardapio' })).toMatchObject({ status: 403, codigo: 'SEM_PERMISSAO' });
    expect(decidirAcesso({ ...base, sessao: gestor, acao: 'cardapio' })).toBe('ok');
  });

  it('mudança vinda de outro site é recusada (o cookie iria junto)', () => {
    const post = { ...base, metodo: 'POST', sessao: gestor, acao: 'cardapio' } as const;
    expect(decidirAcesso({ ...post, origem: 'https://golpe.example.com' })).toMatchObject({ status: 403, codigo: 'ORIGEM_INVALIDA' });
    expect(decidirAcesso({ ...post, origem: 'https://forneria.comanda.app' })).toBe('ok');
    // Sem cabeçalho Origin (alguns navegadores antigos, chamadas da própria máquina): o SameSite do cookie já barra.
    expect(decidirAcesso(post)).toBe('ok');
    // Leitura não muda nada: não confere a origem.
    expect(decidirAcesso({ ...base, sessao: gestor, acao: 'cardapio', origem: 'https://golpe.example.com' })).toBe('ok');
  });

  it('a aba Testes só existe no ambiente local, mesmo para o gestor', () => {
    expect(decidirAcesso({ ...base, sessao: gestor, acao: 'testes' })).toMatchObject({ status: 404 });
    expect(decidirAcesso({ ...base, ambienteLocal: true, sessao: gestor, acao: 'testes' })).toBe('ok');
  });
});

describe('Cookie da sessão', () => {
  it('lê o cookie pelo nome, entre outros', () => {
    expect(lerCookie('tema=claro; comanda_sessao=abc_DEF-123; outro=1', 'comanda_sessao')).toBe('abc_DEF-123');
    expect(lerCookie('tema=claro', 'comanda_sessao')).toBeUndefined();
    expect(lerCookie(undefined, 'comanda_sessao')).toBeUndefined();
  });
});
