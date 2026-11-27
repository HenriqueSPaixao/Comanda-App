-- ---------------------------------------------------------------------
-- Rodada 6 — login (decisões de 25/11/2026): equipe com e-mail e senha (Gestor e Balcão),
-- sessões no servidor e tablets da cozinha conectados por código.

-- Equipe: nome, papel Balcão, desativar sem apagar e o bloqueio por senhas erradas.
ALTER TABLE plataforma.conta_acesso DROP CONSTRAINT IF EXISTS conta_acesso_papel_check;
ALTER TABLE plataforma.conta_acesso
  ADD CONSTRAINT conta_acesso_papel_check CHECK (papel IN ('Gestor', 'Balcao')),
  ADD COLUMN nome               varchar(120) NOT NULL DEFAULT 'Gestor',
  ADD COLUMN ativa              boolean      NOT NULL DEFAULT true,
  ADD COLUMN tentativas_erradas smallint     NOT NULL DEFAULT 0 CHECK (tentativas_erradas >= 0),
  ADD COLUMN bloqueada_ate      timestamptz;
ALTER TABLE plataforma.conta_acesso ALTER COLUMN nome DROP DEFAULT;

-- Tablets da cozinha conectados (o histórico fica depois de desconectar).
CREATE TABLE plataforma.tablet (
  id               uuid         PRIMARY KEY DEFAULT uuidv7(),
  tenant_id        uuid         NOT NULL REFERENCES plataforma.tenant (id),
  nome             varchar(60)  NOT NULL,
  conectado_em     timestamptz  NOT NULL,
  desconectado_em  timestamptz
);
CALL comum.isolar_por_tenant('plataforma.tablet');

-- Código de 6 dígitos para conectar um tablet: 10 minutos, uso único, 5 tentativas.
CREATE TABLE plataforma.codigo_tablet (
  id          uuid        PRIMARY KEY DEFAULT uuidv7(),
  tenant_id   uuid        NOT NULL REFERENCES plataforma.tenant (id),
  codigo      char(6)     NOT NULL CHECK (codigo ~ '^[0-9]{6}$'),
  criado_em   timestamptz NOT NULL,
  expira_em   timestamptz NOT NULL,
  tentativas  smallint    NOT NULL DEFAULT 0,
  usado_em    timestamptz
);
CREATE INDEX codigo_tablet_valendo ON plataforma.codigo_tablet (tenant_id, expira_em) WHERE usado_em IS NULL;
CALL comum.isolar_por_tenant('plataforma.codigo_tablet');

-- Sessão: o token vai só no cookie; aqui fica o hash (SHA-256).
CREATE TABLE plataforma.sessao (
  id            uuid         PRIMARY KEY DEFAULT uuidv7(),
  tenant_id     uuid         NOT NULL REFERENCES plataforma.tenant (id),
  token_hash    char(64)     NOT NULL UNIQUE,
  tipo          varchar(10)  NOT NULL CHECK (tipo IN ('Pessoa', 'Tablet')),
  conta_id      uuid         REFERENCES plataforma.conta_acesso (id),
  tablet_id     uuid         REFERENCES plataforma.tablet (id),
  nome          varchar(120) NOT NULL,
  papel         varchar(10)  NOT NULL CHECK (papel IN ('Gestor', 'Balcao', 'Cozinha')),
  criada_em     timestamptz  NOT NULL,
  renovada_em   timestamptz  NOT NULL,
  expira_em     timestamptz  NOT NULL,
  encerrada_em  timestamptz,
  CHECK ((tipo = 'Pessoa') = (conta_id IS NOT NULL) AND (tipo = 'Tablet') = (tablet_id IS NOT NULL)),
  CHECK ((tipo = 'Tablet') = (papel = 'Cozinha'))
);
CREATE INDEX sessao_da_conta ON plataforma.sessao (conta_id) WHERE encerrada_em IS NULL;
CREATE INDEX sessao_do_tablet ON plataforma.sessao (tablet_id) WHERE encerrada_em IS NULL;
CALL comum.isolar_por_tenant('plataforma.sessao');

GRANT SELECT, INSERT, UPDATE, DELETE ON plataforma.tablet, plataforma.codigo_tablet, plataforma.sessao TO mod_plataforma;
