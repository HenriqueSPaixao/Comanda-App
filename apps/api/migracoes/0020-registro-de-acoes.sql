-- ---------------------------------------------------------------------
-- RF-74 (01/12/2026): o registro de quem fez o quê no painel. Uma linha por ação de uma pessoa
-- da equipe: quem (nome e papel daquele momento), a ação, o texto e, quando houver, o pedido.
-- Só se acrescenta: o papel do módulo não tem UPDATE nem DELETE, então nem a aplicação
-- consegue mudar ou apagar o que já foi registrado.

CREATE TABLE plataforma.registro_de_acao (
  id          uuid          PRIMARY KEY DEFAULT uuidv7(),
  -- CASCADE só para apagar a loja de teste; loja de verdade não é apagada, é suspensa (UC22).
  tenant_id   uuid          NOT NULL REFERENCES plataforma.tenant (id) ON DELETE CASCADE,
  em          timestamptz   NOT NULL,
  dia         date          NOT NULL,  -- o dia na loja (fuso de São Paulo), para a tela do dia
  quem_tipo   varchar(10)   NOT NULL CHECK (quem_tipo IN ('Pessoa', 'Tablet')),
  quem_id     uuid          NOT NULL,
  quem_nome   varchar(120)  NOT NULL,
  quem_papel  varchar(10)   NOT NULL CHECK (quem_papel IN ('Gestor', 'Balcao', 'Cozinha')),
  acao        varchar(40)   NOT NULL,
  texto       varchar(300)  NOT NULL CHECK (length(texto) > 0),
  alvo_tipo   varchar(20),
  alvo_id     uuid,
  CHECK ((alvo_tipo IS NULL) = (alvo_id IS NULL))
);
CREATE INDEX registro_de_acao_do_dia ON plataforma.registro_de_acao (tenant_id, dia, em);
CREATE INDEX registro_de_acao_do_alvo ON plataforma.registro_de_acao (alvo_id) WHERE alvo_id IS NOT NULL;
CALL comum.isolar_por_tenant('plataforma.registro_de_acao');

GRANT SELECT, INSERT ON plataforma.registro_de_acao TO mod_plataforma;
