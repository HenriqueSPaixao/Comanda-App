-- ---------------------------------------------------------------------
-- Rodada 6, parte 2 — console do provedor (decisões de 25/11/2026): quem opera a plataforma
-- entra com senha e app autenticador, cadastra lojas e gestores, gera senha nova para o
-- gestor e suspende ou reativa lojas. Estas tabelas não são de nenhuma loja: sem RLS.

-- Loja: a razão social de quem contrata (CP-01 · A), separada do nome da loja.
ALTER TABLE plataforma.tenant ADD COLUMN contratante varchar(120);
UPDATE plataforma.tenant SET contratante = nome WHERE contratante IS NULL;
ALTER TABLE plataforma.tenant ALTER COLUMN contratante SET NOT NULL;

-- Conta do provedor. O segredo do app autenticador fica cifrado (AES-256-GCM) com a chave
-- CHAVE_DO_CONSOLE, que só existe no ambiente: quem copiar o banco não gera os códigos.
CREATE TABLE plataforma.conta_provedor (
  id                        uuid         PRIMARY KEY DEFAULT uuidv7(),
  nome                      varchar(120) NOT NULL,
  email                     varchar(254) NOT NULL UNIQUE,
  hash_senha                varchar(255) NOT NULL,
  segredo_cifrado           text,
  segredo_pendente_cifrado  text,
  autenticador_ativo        boolean      NOT NULL DEFAULT false,
  ultimo_passo_usado        integer,
  tentativas_erradas        smallint     NOT NULL DEFAULT 0 CHECK (tentativas_erradas >= 0),
  bloqueada_ate             timestamptz,
  criada_em                 timestamptz  NOT NULL DEFAULT now(),
  CHECK (NOT autenticador_ativo OR segredo_cifrado IS NOT NULL)
);

-- Sessão do console: o token vai só no cookie; aqui fica o hash.
CREATE TABLE plataforma.sessao_provedor (
  id            uuid        PRIMARY KEY DEFAULT uuidv7(),
  conta_id      uuid        NOT NULL REFERENCES plataforma.conta_provedor (id),
  token_hash    char(64)    NOT NULL UNIQUE,
  completa      boolean     NOT NULL,
  criada_em     timestamptz NOT NULL,
  renovada_em   timestamptz NOT NULL,
  expira_em     timestamptz NOT NULL,
  encerrada_em  timestamptz
);
CREATE INDEX sessao_provedor_aberta ON plataforma.sessao_provedor (conta_id) WHERE encerrada_em IS NULL;

GRANT SELECT, INSERT, UPDATE, DELETE ON plataforma.conta_provedor, plataforma.sessao_provedor TO mod_plataforma;
