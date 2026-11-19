import { Kysely, PostgresDialect } from 'kysely';
import pg from 'pg';
import { type Configuracao, type PapelDoBanco, variavelDaSenha } from './configuracao';

// Coluna `date` (dia do calendário) chega como texto AAAA-MM-DD, sem virar Date com fuso:
// o dia do número do pedido não pode mudar por causa do fuso do servidor.
pg.types.setTypeParser(pg.types.builtins.DATE, (valor: string) => valor);

/** Conexão de um módulo com o banco, com o papel daquele módulo (só enxerga o próprio schema). */
export function criarBanco<BancoDoModulo>(config: Configuracao, papel: PapelDoBanco): Kysely<BancoDoModulo> {
  const senha = config.senhas[papel];
  if (!senha) {
    throw new Error(`Falta a senha do papel ${papel}: defina a variável ${variavelDaSenha(papel)}.`);
  }
  return new Kysely<BancoDoModulo>({
    dialect: new PostgresDialect({
      pool: new pg.Pool({
        host: config.banco.host,
        port: config.banco.porta,
        database: config.banco.nome,
        user: papel,
        password: senha,
        max: 5,
      }),
    }),
  });
}
