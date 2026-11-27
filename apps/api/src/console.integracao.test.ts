import { randomBytes, randomInt } from 'node:crypto';
import { existsSync } from 'node:fs';
import { type Kysely, sql } from 'kysely';
import { afterAll, describe, expect, it } from 'vitest';
import { novoId } from './comum/dominio/id';
import { criarBanco } from './comum/infra/banco';
import { lerConfiguracao } from './comum/infra/configuracao';
import { executarNoTenant } from './comum/infra/contexto-do-tenant';
import { DistribuidorDeEventos } from './comum/infra/distribuidor-de-eventos';
import { AssinanteDeEventosDoCardapio } from './modulos/cardapio/api/assinante-de-eventos';
import { ControladorDoCardapio } from './modulos/cardapio/aplicacao/controlador-do-cardapio';
import { type BancoDoCardapio, RepositorioDeCardapios } from './modulos/cardapio/infra/repositorio-de-cardapios';
import { ControladorDePagamentos } from './modulos/pagamentos/aplicacao/controlador-de-pagamentos';
import { GatewaySimulado } from './modulos/pagamentos/infra/gateway-pix';
import { type BancoDePagamentos, RepositorioDePagamentos } from './modulos/pagamentos/infra/repositorio-de-pagamentos';
import { AssinanteDeEventosDoPedidos } from './modulos/pedidos/api/assinante-de-eventos';
import { ControladorDePedidos } from './modulos/pedidos/aplicacao/controlador-de-pedidos';
import { type BancoDePedidos, RepositorioDePedidos } from './modulos/pedidos/infra/repositorio-de-pedidos';
import { ControladorDeAcesso } from './modulos/plataforma/aplicacao/controlador-de-acesso';
import { ControladorDoConsole } from './modulos/plataforma/aplicacao/controlador-do-console';
import { codigoDoAutenticador, deBase32, passoDe } from './modulos/plataforma/dominio/autenticador';
import { type BancoDeAcesso, RepositorioDeAcesso } from './modulos/plataforma/infra/repositorio-de-acesso';
import { Cifra } from './modulos/plataforma/infra/cifra';
import { type BancoDoConsole, RepositorioDoConsole } from './modulos/plataforma/infra/repositorio-do-console';

// Rodada 6, parte 2 (console do provedor) no PostgreSQL do docker compose: o provedor entra
// com senha e app autenticador, cadastra a loja e o gestor (UC20), e a loja nova nasce
// fechada e com o cardápio vazio, pelos eventos, nos módulos donos desses dados.
if (existsSync('../../.env')) process.loadEnvFile('../../.env');
const config = lerConfiguracao({ BANCO_HOST: 'localhost', BANCO_PORTA: '5433', ...process.env });
const bancoConsole = criarBanco<BancoDoConsole>(config, 'mod_plataforma');
const bancoAcesso = criarBanco<BancoDeAcesso>(config, 'mod_plataforma');
const bancoPedidos = criarBanco<BancoDePedidos>(config, 'mod_pedidos');
const bancoCardapio = criarBanco<BancoDoCardapio>(config, 'mod_cardapio');
const bancoPagamentos = criarBanco<BancoDePagamentos>(config, 'mod_pagamentos');

const sufixo = novoId().slice(-8);
const DOMINIO = `console-${sufixo}.localhost`;
const repositorioDeAcesso = new RepositorioDeAcesso(bancoAcesso);
const consoleDoProvedor = new ControladorDoConsole(new RepositorioDoConsole(bancoConsole, new Cifra(randomBytes(32).toString('base64'))), repositorioDeAcesso, {
  dominioDaPlataforma: DOMINIO,
});
const cardapio = new ControladorDoCardapio(new RepositorioDeCardapios(bancoCardapio));
const pagamentos = new ControladorDePagamentos(new RepositorioDePagamentos(bancoPagamentos), new GatewaySimulado());
const pedidos = new ControladorDePedidos(new RepositorioDePedidos(bancoPedidos), cardapio, pagamentos);
const distribuidor = new DistribuidorDeEventos(criarBanco(config, 'comanda_distribuidor'));
new AssinanteDeEventosDoPedidos(distribuidor, pedidos).onModuleInit();
new AssinanteDeEventosDoCardapio(distribuidor, cardapio).onModuleInit();

const EMAIL = `provedor-${sufixo}@comanda.test`;
let senha = '';
let segredo: Buffer = Buffer.alloc(0);
const lojasCriadas: string[] = [];

/** O documento é único na plataforma: cada loja do teste sorteia um CPF válido. */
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

/** O código que o app mostraria agora (ou no passo seguinte, para não repetir o último usado). */
const codigoDoApp = (passos = 0) => codigoDoAutenticador(segredo, passoDe(new Date()) + passos);

afterAll(async () => {
  for (const id of lojasCriadas) {
    const eventos = (await sql<{ id: string }>`select id from plataforma.outbox where tenant_id = ${id}`.execute(bancoConsole)).rows.map((r) => r.id);
    if (eventos.length) {
      await sql`delete from pedidos.inbox where evento_id in (${sql.join(eventos)})`.execute(bancoPedidos);
      await sql`delete from cardapio.inbox where evento_id in (${sql.join(eventos)})`.execute(bancoCardapio);
    }
    const apagar = async (db: Kysely<never>, tabelas: string[]) =>
      db.transaction().execute(async (trx) => {
        await sql`select set_config('app.tenant_id', ${id}, true)`.execute(trx);
        for (const t of tabelas) await sql`delete from ${sql.table(t)} where tenant_id = ${id}`.execute(trx);
      });
    await apagar(bancoPedidos as never, ['pedidos.zona_entrega', 'pedidos.loja']);
    await apagar(bancoCardapio as never, ['cardapio.cardapio']);
    await apagar(bancoConsole as never, ['plataforma.sessao', 'plataforma.conta_acesso', 'plataforma.outbox']);
    await sql`delete from plataforma.tenant where id = ${id}`.execute(bancoConsole);
  }
  await sql`delete from plataforma.sessao_provedor where conta_id in (select id from plataforma.conta_provedor where email = ${EMAIL})`.execute(bancoConsole);
  await sql`delete from plataforma.conta_provedor where email = ${EMAIL}`.execute(bancoConsole);
  await Promise.all([bancoConsole.destroy(), bancoAcesso.destroy(), bancoPedidos.destroy(), bancoCardapio.destroy(), bancoPagamentos.destroy(), distribuidor.onApplicationShutdown()]);
});

describe('Console do provedor: entrar (rodada 6, parte 2)', () => {
  it('primeiro acesso: senha temporária, depois a senha própria e o app autenticador', async () => {
    const { senhaTemporaria } = await consoleDoProvedor.criarProvedor('Henrique', EMAIL);
    const entrada = await consoleDoProvedor.entrar(EMAIL, senhaTemporaria);
    expect(entrada.etapa).toBe('Configurar');
    expect(await consoleDoProvedor.verificar(entrada.token)).toMatchObject({ completa: false, conta: { email: EMAIL } });
    // Incompleta não abre o console.
    expect(await consoleDoProvedor.verificarCompleta(entrada.token)).toBeUndefined();

    const configuracao = await consoleDoProvedor.configurar(entrada.token, 'Console da plataforma 2026');
    expect(configuracao.uri).toContain(`secret=${configuracao.segredo}`);
    segredo = deBase32(configuracao.segredo);
    await expect(consoleDoProvedor.confirmar(entrada.token, '000000')).rejects.toThrow(/não confere/);
    await consoleDoProvedor.confirmar(entrada.token, codigoDoApp());
    expect(await consoleDoProvedor.verificarCompleta(entrada.token)).toMatchObject({ completa: true });
    senha = 'Console da plataforma 2026';
  });

  it('configurado, entra só com senha e código; e-mail, senha ou código errados têm a mesma resposta', async () => {
    await expect(consoleDoProvedor.entrar(EMAIL, senha)).rejects.toThrow('E-mail, senha ou código incorretos.');
    await expect(consoleDoProvedor.entrar('ninguem@comanda.test', senha, codigoDoApp(1))).rejects.toThrow('E-mail, senha ou código incorretos.');
    const entrada = await consoleDoProvedor.entrar(EMAIL, senha, codigoDoApp(1));
    expect(entrada.etapa).toBe('Pronto');
    await consoleDoProvedor.sair(entrada.token);
    expect(await consoleDoProvedor.verificar(entrada.token)).toBeUndefined();
  });

  it('perdeu o celular: redefinir pelo terminal volta ao primeiro acesso', async () => {
    const { senhaTemporaria } = await consoleDoProvedor.redefinirProvedor(EMAIL);
    expect((await consoleDoProvedor.entrar(EMAIL, senhaTemporaria)).etapa).toBe('Configurar');
    const entrada = await consoleDoProvedor.entrar(EMAIL, senhaTemporaria);
    const configuracao = await consoleDoProvedor.configurar(entrada.token, 'Console da plataforma 2027');
    segredo = deBase32(configuracao.segredo);
    await consoleDoProvedor.confirmar(entrada.token, codigoDoApp());
    senha = 'Console da plataforma 2027';
  });
});

describe('Console do provedor: lojas (UC20 e UC22)', () => {
  let idDaLoja = '';

  it('cadastra a loja; o endereço é único; a loja nova nasce fechada e com o cardápio vazio', async () => {
    const loja = await consoleDoProvedor.cadastrarLoja({
      contratante: 'Bella Alimentos Ltda.',
      documento: cpfSorteado(),
      nomeDaLoja: 'Pizzaria Bella',
      subdominio: `bella-${sufixo}`,
    });
    lojasCriadas.push(loja.id);
    idDaLoja = loja.id;
    expect(loja).toMatchObject({ nome: 'Pizzaria Bella', contratante: 'Bella Alimentos Ltda.', dominio: `bella-${sufixo}.${DOMINIO}`, status: 'Ativo', pessoas: 0 });

    await expect(
      consoleDoProvedor.cadastrarLoja({ contratante: 'Outra', documento: cpfSorteado(), nomeDaLoja: 'Outra', subdominio: `bella-${sufixo}` }),
    ).rejects.toThrow(/já está em uso/);
    await expect(consoleDoProvedor.cadastrarLoja({ contratante: 'X', documento: cpfSorteado(), nomeDaLoja: 'X', subdominio: 'Bella Pizza!' })).rejects.toThrow(
      /endereço/,
    );
    await expect(consoleDoProvedor.cadastrarLoja({ contratante: 'X', documento: cpfSorteado(), nomeDaLoja: 'X', subdominio: 'console' })).rejects.toThrow(
      /não pode ser usado/,
    );

    // TenantProvisionado: Pedidos cria a loja (fechada) e Cardápio, o cardápio vazio.
    const contexto = { idTenant: loja.id, nome: loja.nome, dominio: loja.dominio };
    for (let i = 0; i < 20; i++) {
      await distribuidor.distribuirPendentes({ idTenant: loja.id });
      const pronta = await executarNoTenant(contexto, () => pedidos.consultarLoja().then(() => true).catch(() => false));
      if (pronta) break;
      await new Promise((r) => setTimeout(r, 250));
    }
    expect(await executarNoTenant(contexto, () => pedidos.consultarLoja())).toMatchObject({ aberta: false, zonas: [] });
    expect((await executarNoTenant(contexto, () => cardapio.consultarCardapio())).categorias).toEqual([]);
  });

  it('cria o gestor (CP-02), que entra no painel da loja com a senha temporária', async () => {
    const { senhaTemporaria } = await consoleDoProvedor.criarGestor(idDaLoja, 'Rita', `rita-${sufixo}@bella.test`);
    const loja = await consoleDoProvedor.loja(idDaLoja);
    expect(loja.equipe).toEqual([expect.objectContaining({ nome: 'Rita', papel: 'Gestor', ativa: true, trocarSenha: true })]);
    const contexto = { idTenant: loja.id, nome: loja.nome, dominio: loja.dominio };
    const entrada = await executarNoTenant(contexto, () => new ControladorDeAcesso(repositorioDeAcesso).entrar(`rita-${sufixo}@bella.test`, senhaTemporaria));
    expect(entrada.sessao.trocarSenha).toBe(true);

    // O único gestor esqueceu a senha: só o provedor gera outra, e a sessão antiga cai.
    const { senhaTemporaria: outra } = await consoleDoProvedor.senhaNovaParaGestor(idDaLoja, loja.equipe[0]?.id ?? '');
    expect(outra).not.toBe(senhaTemporaria);
    expect(await executarNoTenant(contexto, () => new ControladorDeAcesso(repositorioDeAcesso).verificar(entrada.token))).toBeUndefined();
  });

  it('a lista mostra as lojas com a situação e quantas pessoas; suspende e reativa (UC22)', async () => {
    const lista = await consoleDoProvedor.lojas();
    expect(lista.find((l) => l.id === idDaLoja)).toMatchObject({ status: 'Ativo', pessoas: 1, gestoresAtivos: 1 });
    expect(await consoleDoProvedor.suspender(idDaLoja)).toMatchObject({ status: 'Suspenso' });
    expect(await consoleDoProvedor.reativar(idDaLoja)).toMatchObject({ status: 'Ativo' });
  });
});
