import { describe, expect, it } from 'vitest';
import { codigoDoAutenticador, passoDe } from './autenticador';
import { ContaDoProvedor } from './conta-do-provedor';
import { SessaoDoConsole } from './sessao-do-console';

const agora = new Date('2026-11-25T21:00:00-03:00');
const minutos = (m: number) => new Date(agora.getTime() + m * 60_000);
const codigo = (segredo: Buffer, quando: Date) => codigoDoAutenticador(segredo, passoDe(quando));

/** Conta já configurada: senha própria e app autenticador ativo. */
function configurada() {
  const { conta, senhaTemporaria } = ContaDoProvedor.criar('Henrique', 'henrique@comanda.app');
  expect(conta.entrar(senhaTemporaria, undefined, agora)).toBe('Configurar');
  const segredo = conta.iniciarConfiguracao('Console da plataforma 2026');
  conta.confirmarAutenticador(codigo(segredo, agora), agora);
  return { conta, segredo };
}

describe('Conta do provedor no console (rodada 6, parte 2)', () => {
  it('primeiro acesso: com a senha temporária, só configura (senha própria e app autenticador)', () => {
    const { conta, senhaTemporaria } = ContaDoProvedor.criar('Henrique', 'Henrique@Comanda.app');
    expect(conta.email).toBe('henrique@comanda.app');
    expect(conta.entrar(senhaTemporaria, undefined, agora)).toBe('Configurar');
    expect(() => conta.iniciarConfiguracao('12345678')).toThrow(/fácil/);
    const segredo = conta.iniciarConfiguracao('Console da plataforma 2026');
    expect(segredo).toHaveLength(20);
    expect(() => conta.confirmarAutenticador('000000', agora)).toThrow(/código/);
    conta.confirmarAutenticador(codigo(segredo, agora), agora);
    expect(conta.autenticadorAtivo).toBe(true);
    expect(conta.entrar(senhaTemporaria, codigo(segredo, minutos(1)), minutos(1))).toBe('Incorretos');
  });

  it('configurado: entra só com a senha e o código do app; sem código, não entra', () => {
    const { conta, segredo } = configurada();
    expect(conta.entrar('Console da plataforma 2026', undefined, minutos(1))).toBe('Incorretos');
    expect(conta.entrar('Console da plataforma 2026', '000000', minutos(1))).toBe('Incorretos');
    expect(conta.entrar('Console da plataforma 2026', codigo(segredo, minutos(2)), minutos(2))).toBe('Ok');
  });

  it('o mesmo código não entra duas vezes', () => {
    const { conta, segredo } = configurada();
    const c = codigo(segredo, minutos(5));
    expect(conta.entrar('Console da plataforma 2026', c, minutos(5))).toBe('Ok');
    expect(conta.entrar('Console da plataforma 2026', c, minutos(5))).toBe('Incorretos');
  });

  it('5 tentativas erradas (senha ou código) bloqueiam por 15 minutos', () => {
    const { conta, segredo } = configurada();
    for (let i = 0; i < 4; i++) expect(conta.entrar('errada', undefined, minutos(1))).toBe('Incorretos');
    expect(conta.entrar('Console da plataforma 2026', '000000', minutos(1))).toBe('Bloqueada');
    expect(conta.entrar('Console da plataforma 2026', codigo(segredo, minutos(10)), minutos(10))).toBe('Bloqueada');
    expect(conta.entrar('Console da plataforma 2026', codigo(segredo, minutos(17)), minutos(17))).toBe('Ok');
  });

  it('perdeu o celular: redefinir pelo terminal do servidor dá senha temporária nova e desliga o app', () => {
    const { conta } = configurada();
    const temporaria = conta.redefinir();
    expect(conta.autenticadorAtivo).toBe(false);
    expect(conta.entrar(temporaria, undefined, minutos(1))).toBe('Configurar');
  });
});

describe('Sessão do console (rodada 6, parte 2)', () => {
  it('completa vale 1 h desde o último uso, no máximo 12 h', () => {
    const { sessao } = SessaoDoConsole.abrir('p1', true, agora);
    expect(sessao.valida(minutos(59))).toBe(true);
    expect(sessao.valida(minutos(61))).toBe(false);
    for (let m = 50; m <= 700; m += 50) expect(sessao.usar(minutos(m)), `uso em ${m} min`).toBe(true);
    expect(sessao.valida(minutos(719))).toBe(true);
    expect(sessao.valida(minutos(721))).toBe(false);
  });

  it('a de configuração (primeiro acesso) vale 15 minutos e só serve para configurar', () => {
    const { sessao } = SessaoDoConsole.abrir('p1', false, agora);
    expect(sessao.completa).toBe(false);
    expect(sessao.valida(minutos(14))).toBe(true);
    expect(sessao.valida(minutos(16))).toBe(false);
    const outra = SessaoDoConsole.abrir('p1', false, agora).sessao;
    outra.completar(minutos(5));
    expect(outra.completa).toBe(true);
    expect(outra.valida(minutos(60))).toBe(true);
  });

  it('o token só existe no cookie; no banco, o hash', () => {
    const { sessao, token } = SessaoDoConsole.abrir('p1', true, agora);
    expect(sessao.tokenHash).toBe(SessaoDoConsole.hashDoToken(token));
    sessao.encerrar(minutos(1));
    expect(sessao.valida(minutos(2))).toBe(false);
  });
});
