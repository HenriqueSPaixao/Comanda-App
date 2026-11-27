import { describe, expect, it } from 'vitest';
import { ContaDeAcesso } from './conta-de-acesso';

const agora = new Date('2026-11-25T19:00:00-03:00');
const depois = (minutos: number) => new Date(agora.getTime() + minutos * 60_000);

function nova(papel: 'Gestor' | 'Balcao' = 'Balcao') {
  const { conta, senhaTemporaria } = ContaDeAcesso.criar('Ana Paula', 'Ana@Forneria.com.br', papel);
  return { conta, temporaria: senhaTemporaria };
}

describe('Conta de acesso da equipe (rodada 6)', () => {
  it('nasce com nome, e-mail em minúsculas, papel e a senha temporária guardada só como hash', () => {
    const { conta, temporaria } = nova();
    expect(conta).toMatchObject({ nome: 'Ana Paula', email: 'ana@forneria.com.br', papel: 'Balcao', ativa: true, trocarNoProximoAcesso: true });
    expect(conta.hashGuardado).not.toContain(temporaria);
    expect(() => ContaDeAcesso.criar(' ', 'b@x.com', 'Balcao')).toThrow(/nome/);
  });

  it('entra com a senha certa; com a errada, não', () => {
    const { conta, temporaria } = nova();
    expect(conta.entrar('ERRADA-0000', agora)).toBe('SenhaErrada');
    expect(conta.entrar(temporaria, agora)).toBe('Ok');
  });

  it('5 senhas erradas seguidas bloqueiam por 15 minutos, mesmo com a senha certa', () => {
    const { conta, temporaria } = nova();
    for (let i = 0; i < 4; i++) expect(conta.entrar('ERRADA-0000', agora)).toBe('SenhaErrada');
    expect(conta.entrar('ERRADA-0000', agora)).toBe('Bloqueada');
    expect(conta.entrar(temporaria, depois(14))).toBe('Bloqueada');
    expect(conta.entrar(temporaria, depois(16))).toBe('Ok');
  });

  it('a senha certa zera as tentativas erradas', () => {
    const { conta, temporaria } = nova();
    for (let i = 0; i < 4; i++) conta.entrar('ERRADA-0000', agora);
    expect(conta.entrar(temporaria, agora)).toBe('Ok');
    for (let i = 0; i < 4; i++) expect(conta.entrar('ERRADA-0000', agora)).toBe('SenhaErrada');
  });

  it('no primeiro acesso troca a senha temporária; senha curta, fácil ou igual à temporária é recusada', () => {
    const { conta, temporaria } = nova();
    expect(() => conta.trocarSenha('Forno12')).toThrow(/8 caracteres/);
    expect(() => conta.trocarSenha('12345678')).toThrow(/fácil/);
    expect(() => conta.trocarSenha('ana@forneria.com.br')).toThrow(/fácil/);
    expect(() => conta.trocarSenha(temporaria)).toThrow(/diferente/);
    conta.trocarSenha('Forno a lenha 2026');
    expect(conta.trocarNoProximoAcesso).toBe(false);
    expect(conta.entrar('Forno a lenha 2026', agora)).toBe('Ok');
    expect(conta.entrar(temporaria, agora)).toBe('SenhaErrada');
  });

  it('depois do primeiro acesso, trocar a senha pede a atual', () => {
    const { conta } = nova();
    conta.trocarSenha('Forno a lenha 2026');
    expect(() => conta.trocarSenha('Massa de fermentação lenta')).toThrow(/senha atual/);
    expect(() => conta.trocarSenha('Massa de fermentação lenta', 'errada')).toThrow(/senha atual/);
    conta.trocarSenha('Massa de fermentação lenta', 'Forno a lenha 2026');
    expect(conta.entrar('Massa de fermentação lenta', agora)).toBe('Ok');
  });

  it('esqueceu a senha: o gestor gera uma temporária nova, que desbloqueia e pede troca', () => {
    const { conta } = nova();
    conta.trocarSenha('Forno a lenha 2026');
    for (let i = 0; i < 5; i++) conta.entrar('ERRADA-0000', agora);
    const outra = conta.gerarSenhaTemporaria();
    expect(outra).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    expect(conta.trocarNoProximoAcesso).toBe(true);
    expect(conta.entrar(outra, agora)).toBe('Ok');
    expect(conta.entrar('Forno a lenha 2026', agora)).toBe('SenhaErrada');
  });

  it('desativada não entra, nem com a senha certa', () => {
    const { conta, temporaria } = nova();
    conta.desativar();
    expect(conta.entrar(temporaria, agora)).toBe('Desativada');
  });
});
