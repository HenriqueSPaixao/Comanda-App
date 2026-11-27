import { randomInt } from 'node:crypto';
import { existsSync } from 'node:fs';
import { type Kysely, sql } from 'kysely';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { novoId } from './comum/dominio/id';
import { criarBanco } from './comum/infra/banco';
import { lerConfiguracao } from './comum/infra/configuracao';
import { executarNoTenant } from './comum/infra/contexto-do-tenant';
import { ControladorDeAcesso } from './modulos/plataforma/aplicacao/controlador-de-acesso';
import { Tenant } from './modulos/plataforma/dominio/tenant';
import { type BancoDeAcesso, RepositorioDeAcesso } from './modulos/plataforma/infra/repositorio-de-acesso';
import { type BancoDaPlataforma, RepositorioDeTenants } from './modulos/plataforma/infra/repositorio-de-tenants';

// Rodada 6 (login) no PostgreSQL do docker compose: equipe com e-mail e senha, sessões no
// servidor e o tablet da cozinha conectado por código.
if (existsSync('../../.env')) process.loadEnvFile('../../.env');
const config = lerConfiguracao({ BANCO_HOST: 'localhost', BANCO_PORTA: '5433', ...process.env });
const bancoPlataforma = criarBanco<BancoDaPlataforma>(config, 'mod_plataforma');
const bancoAcesso = criarBanco<BancoDeAcesso>(config, 'mod_plataforma');
const acesso = new ControladorDeAcesso(new RepositorioDeAcesso(bancoAcesso));

/** O documento é único na plataforma: cada execução sorteia um CPF válido. */
function cpfSorteado(): string {
  const d = Array.from({ length: 9 }, () => randomInt(10));
  const digito = (n: number) => {
    const r = (d.slice(0, n).reduce((soma, x, i) => soma + x * (n + 1 - i), 0) * 10) % 11;
    return r === 10 ? 0 : r;
  };
  d.push(digito(9));
  d.push(digito(10));
  return d.join('');
}

const sufixo = novoId().slice(-8);
const tenant = Tenant.criar({ nome: 'Pizzaria do Login', documento: cpfSorteado() }, `login-${sufixo}.localhost`, new Date());
const contexto = { idTenant: tenant.id, nome: tenant.nome, dominio: tenant.dominio };
const noTenant = <T>(fn: () => Promise<T>) => executarNoTenant(contexto, fn);
const GESTOR = `gestor-${sufixo}@teste.com`;
let senhaDoGestor = '';

beforeAll(async () => {
  senhaDoGestor = tenant.criarAcessoDoGestor(GESTOR, 'Carla');
  await new RepositorioDeTenants(bancoPlataforma).salvar(tenant);
});

async function apagar(db: Kysely<never>): Promise<void> {
  await db.transaction().execute(async (trx) => {
    await sql`select set_config('app.tenant_id', ${tenant.id}, true)`.execute(trx);
    for (const t of ['plataforma.sessao', 'plataforma.codigo_tablet', 'plataforma.tablet', 'plataforma.conta_acesso']) {
      await sql`delete from ${sql.table(t)} where tenant_id = ${tenant.id}`.execute(trx);
    }
    await sql`delete from plataforma.tenant where id = ${tenant.id}`.execute(trx);
  });
}

afterAll(async () => {
  await apagar(bancoPlataforma as never);
  await Promise.all([bancoPlataforma.destroy(), bancoAcesso.destroy()]);
});

describe('Login da equipe (rodada 6)', () => {
  it('entra com a senha temporária, troca na hora e a sessão passa a valer', () =>
    noTenant(async () => {
      const entrada = await acesso.entrar(` ${GESTOR.toUpperCase()} `, senhaDoGestor);
      expect(entrada.sessao).toEqual({ quem: { tipo: 'Pessoa', id: tenant.contasDeAcesso[0]?.id, nome: 'Carla', papel: 'Gestor' }, trocarSenha: true });
      expect(await acesso.verificar(entrada.token)).toMatchObject({ trocarSenha: true });
      await expect(acesso.trocarSenha(entrada.token, '12345678')).rejects.toThrow(/fácil/);
      await acesso.trocarSenha(entrada.token, 'Forno a lenha 2026');
      expect(await acesso.verificar(entrada.token)).toMatchObject({ trocarSenha: false, quem: { papel: 'Gestor' } });
      senhaDoGestor = 'Forno a lenha 2026';
    }));

  it('e-mail desconhecido e senha errada têm a mesma resposta (ninguém descobre quem tem conta)', () =>
    noTenant(async () => {
      await expect(acesso.entrar('ninguem@teste.com', 'qualquer coisa')).rejects.toThrow('E-mail ou senha incorretos.');
      await expect(acesso.entrar(GESTOR, 'senha errada')).rejects.toThrow('E-mail ou senha incorretos.');
    }));

  it('sair encerra a sessão; token inventado não vale', () =>
    noTenant(async () => {
      const { token } = await acesso.entrar(GESTOR, senhaDoGestor);
      await acesso.sair(token);
      expect(await acesso.verificar(token)).toBeUndefined();
      expect(await acesso.verificar('token-que-nao-existe-aaaaaaaaaaaaaaaaaaaaaaaaaa')).toBeUndefined();
    }));

  it('o gestor cadastra o balcão, gera senha nova e desativa; cada mudança derruba a sessão da pessoa', () =>
    noTenant(async () => {
      const { pessoa, senhaTemporaria } = await acesso.adicionarPessoa('Bruno', `bruno-${sufixo}@teste.com`, 'Balcao');
      expect(pessoa).toMatchObject({ nome: 'Bruno', papel: 'Balcao', ativa: true, trocarSenha: true });
      const bruno = await acesso.entrar(`bruno-${sufixo}@teste.com`, senhaTemporaria);
      await acesso.trocarSenha(bruno.token, 'Massa de fermentação lenta');
      expect(await acesso.verificar(bruno.token)).toMatchObject({ quem: { papel: 'Balcao', nome: 'Bruno' }, trocarSenha: false });

      // Esqueceu a senha: o gestor gera outra, e a sessão antiga cai.
      const { senhaTemporaria: outra } = await acesso.gerarSenha(pessoa.id);
      expect(await acesso.verificar(bruno.token)).toBeUndefined();
      const deNovo = await acesso.entrar(`bruno-${sufixo}@teste.com`, outra);

      await acesso.desativarPessoa(pessoa.id);
      expect(await acesso.verificar(deNovo.token)).toBeUndefined();
      await expect(acesso.entrar(`bruno-${sufixo}@teste.com`, outra)).rejects.toThrow(/desativado/);
      expect((await acesso.equipe()).find((p) => p.id === pessoa.id)).toMatchObject({ ativa: false });
    }));

  it('a única pessoa gestora não sai da equipe', () =>
    noTenant(async () => {
      await expect(acesso.desativarPessoa(tenant.contasDeAcesso[0]?.id ?? '')).rejects.toThrow(/única pessoa gestora/);
    }));

  it('5 senhas erradas bloqueiam a conta por 15 minutos', () =>
    noTenant(async () => {
      const { pessoa, senhaTemporaria } = await acesso.adicionarPessoa('Dani', `dani-${sufixo}@teste.com`, 'Balcao');
      for (let i = 0; i < 4; i++) await expect(acesso.entrar(`dani-${sufixo}@teste.com`, 'errada')).rejects.toThrow('E-mail ou senha incorretos.');
      await expect(acesso.entrar(`dani-${sufixo}@teste.com`, 'errada')).rejects.toThrow(/15 minutos/);
      await expect(acesso.entrar(`dani-${sufixo}@teste.com`, senhaTemporaria)).rejects.toThrow(/15 minutos/);
      // O gestor gera uma senha nova: desbloqueia.
      const { senhaTemporaria: nova } = await acesso.gerarSenha(pessoa.id);
      await expect(acesso.entrar(`dani-${sufixo}@teste.com`, nova)).resolves.toBeDefined();
    }));
});

describe('Tablet da cozinha conectado por código (rodada 6)', () => {
  it('o código conecta uma vez; o tablet só tem o papel Cozinha; desconectar derruba', () =>
    noTenant(async () => {
      const { codigo } = await acesso.gerarCodigoDeTablet();
      expect(codigo).toMatch(/^\d{6}$/);
      await expect(acesso.conectarTablet(codigo === '000000' ? '111111' : '000000', 'Forno')).rejects.toThrow(/código/);
      const tablet = await acesso.conectarTablet(codigo, 'Forno');
      expect(tablet.sessao).toMatchObject({ quem: { tipo: 'Tablet', nome: 'Forno', papel: 'Cozinha' }, trocarSenha: false });
      await expect(acesso.conectarTablet(codigo, 'Outro')).rejects.toThrow(/código/);

      const lista = await acesso.tablets();
      const forno = lista.find((t) => t.nome === 'Forno');
      expect(forno).toMatchObject({ conectado: true });
      await acesso.desconectarTablet(forno?.id ?? '');
      expect(await acesso.verificar(tablet.token)).toBeUndefined();
      expect((await acesso.tablets()).some((t) => t.id === forno?.id && t.conectado)).toBe(false);
    }));
});
