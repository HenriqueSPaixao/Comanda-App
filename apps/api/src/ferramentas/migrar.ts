import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Kysely, PostgresDialect, sql } from 'kysely';
import { type Migration, Migrator } from 'kysely/migration';
import pg from 'pg';
import { criarBanco } from '../comum/infra/banco';
import { PAPEIS_DO_BANCO, lerConfiguracao, variavelDaSenha } from '../comum/infra/configuracao';
import { type BancoDoCardapio, RepositorioDeCardapios } from '../modulos/cardapio/infra/repositorio-de-cardapios';
import { type BancoDePedidos, RepositorioDePedidos } from '../modulos/pedidos/infra/repositorio-de-pedidos';
import { type BancoDaPlataforma, RepositorioDeTenants } from '../modulos/plataforma/infra/repositorio-de-tenants';
import { type BancoDeAcesso } from '../modulos/plataforma/infra/repositorio-de-acesso';
import { carregarForneria } from './carga-inicial-forneria';
import { garantirGestorInicial } from './gestor-inicial';
import { garantirProvedorInicial } from './provedor-inicial';
import { Cifra } from '../modulos/plataforma/infra/cifra';
import { type BancoDoConsole } from '../modulos/plataforma/infra/repositorio-do-console';

/**
 * Prepara o banco antes da API subir:
 * 1. aplica as migrações SQL pendentes (`migracoes/NNNN-*.sql`), como administrador;
 * 2. define a senha de cada papel de módulo a partir das variáveis SENHA_*;
 * 3. faz a carga inicial da Forneria, se CARGA_INICIAL=forneria e ela ainda não existe.
 */
async function migrar(): Promise<void> {
  const config = lerConfiguracao();
  const usuario = process.env.POSTGRES_USER;
  const senha = process.env.POSTGRES_PASSWORD;
  if (!usuario || !senha) throw new Error('Defina POSTGRES_USER e POSTGRES_PASSWORD (arquivo .env).');

  const admin = new Kysely<unknown>({
    dialect: new PostgresDialect({
      pool: new pg.Pool({
        host: config.banco.host,
        port: config.banco.porta,
        database: config.banco.nome,
        user: usuario,
        password: senha,
        max: 1,
      }),
    }),
  });

  try {
    const pasta = resolve(process.env.PASTA_MIGRACOES ?? 'migracoes');
    const migrator = new Migrator({
      db: admin,
      provider: {
        async getMigrations(): Promise<Record<string, Migration>> {
          const arquivos = readdirSync(pasta).filter((a) => /^\d{4}-.+\.sql$/.test(a)).sort();
          return Object.fromEntries(
            arquivos.map((arquivo) => [
              arquivo.replace(/\.sql$/, ''),
              {
                up: async (db: Kysely<unknown>): Promise<void> => {
                  await sql.raw(readFileSync(join(pasta, arquivo), 'utf8')).execute(db);
                },
              } satisfies Migration,
            ]),
          );
        },
      },
    });
    const { error, results } = await migrator.migrateToLatest();
    for (const r of results ?? []) console.log(`migração ${r.migrationName}: ${r.status}`);
    if (error) throw error;
    if (!results?.length) console.log('banco já está na última migração');

    for (const papel of PAPEIS_DO_BANCO) {
      const senhaDoPapel = process.env[variavelDaSenha(papel)];
      if (!senhaDoPapel) continue;
      const { rows } = await sql<{ comando: string }>`select format('ALTER ROLE %I PASSWORD %L', ${papel}::text, ${senhaDoPapel}::text) as comando`.execute(admin);
      const comando = rows[0]?.comando;
      if (comando) await sql.raw(comando).execute(admin);
    }
    console.log('senhas dos papéis de módulo definidas');
  } finally {
    await admin.destroy();
  }

  if (process.env.CARGA_INICIAL === 'forneria') {
    const tenants = new RepositorioDeTenants(criarBanco<BancoDaPlataforma>(config, 'mod_plataforma'));
    const cardapios = new RepositorioDeCardapios(criarBanco<BancoDoCardapio>(config, 'mod_cardapio'));
    const pedidos = new RepositorioDePedidos(criarBanco<BancoDePedidos>(config, 'mod_pedidos'));
    try {
      const dominio = process.env.DOMINIO_FORNERIA ?? 'forneria.localhost';
      const { resultado, fotosNovas, lojaCriada, identidadeAplicada } = await carregarForneria(tenants, cardapios, pedidos, dominio);
      console.log(resultado === 'carregado' ? `carga inicial da Forneria feita em ${dominio}` : `Forneria já existe em ${dominio}`);
      if (fotosNovas > 0) console.log(`${fotosNovas} fotos de demonstração aplicadas`);
      if (lojaCriada) console.log('loja da Forneria criada com regras de entrega provisórias');
      else if (identidadeAplicada) console.log('identidade da loja aplicada (capa, logo e ícone do app)');

      // Rodada 6: o gestor local, para entrar no painel. A senha nunca vai para o log.
      const emailDoGestor = process.env.GESTOR_INICIAL_EMAIL?.trim();
      const senhaDoGestor = process.env.GESTOR_INICIAL_SENHA;
      const forneria = await tenants.porDominio(dominio);
      if (emailDoGestor && senhaDoGestor && forneria) {
        const acesso = criarBanco<BancoDeAcesso>(config, 'mod_plataforma');
        try {
          const criado = await garantirGestorInicial(acesso, { idTenant: forneria.id, nome: forneria.nome, dominio }, emailDoGestor, senhaDoGestor);
          console.log(criado ? `gestor inicial criado: ${emailDoGestor}` : `gestor inicial já existe: ${emailDoGestor}`);
        } finally {
          await acesso.destroy();
        }
      }
    } finally {
      await tenants.onApplicationShutdown();
      await cardapios.onApplicationShutdown();
      await pedidos.onApplicationShutdown();
    }
  }
}

/** Ambiente local: o provedor do .env, com o app autenticador já ligado (a senha nunca vai para o log). */
async function provedorLocal(config: ReturnType<typeof lerConfiguracao>): Promise<void> {
  const email = process.env.PROVEDOR_INICIAL_EMAIL?.trim();
  const senha = process.env.PROVEDOR_INICIAL_SENHA;
  const segredo = process.env.PROVEDOR_INICIAL_SEGREDO?.trim();
  if (!config.ambienteLocal || !config.chaveDoConsole || !email || !senha || !segredo) return;
  const db = criarBanco<BancoDoConsole>(config, 'mod_plataforma');
  try {
    const criado = await garantirProvedorInicial(db, new Cifra(config.chaveDoConsole), { email, senha, segredo });
    console.log(criado ? `provedor local criado: ${email}` : `provedor local já existe: ${email}`);
  } finally {
    await db.destroy();
  }
}

migrar()
  .then(() => provedorLocal(lerConfiguracao()))
  .catch((erro: unknown) => {
    console.error('falha ao preparar o banco:', erro);
    process.exit(1);
  });
