-- =====================================================================
-- Esquema físico — Ciclo 1 (Comanda / Forneria Guadalupe)
-- Artefato 19 (Larman cap. 38 + item 2.7 do plano). PostgreSQL 18.
--
-- Um schema e um papel por módulo (DA-05, artefato 18). Isolamento por
-- tenant com row-level security. Referências entre schemas são só uuid,
-- sem chave estrangeira (regra R5). Outbox por módulo; inbox nos módulos
-- que assinam eventos.
--
-- Nenhuma senha neste arquivo: os papéis de login recebem senha no
-- provisionamento do servidor, a partir de variáveis de ambiente.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Papéis
-- ---------------------------------------------------------------------
CREATE ROLE comanda_migracao NOLOGIN;   -- dono dos objetos; usado só pelas migrações
CREATE ROLE mod_plataforma LOGIN;
CREATE ROLE mod_cardapio LOGIN;
CREATE ROLE mod_pedidos LOGIN;
CREATE ROLE mod_pagamentos LOGIN;
CREATE ROLE mod_cozinha LOGIN;
CREATE ROLE mod_entregas LOGIN;
CREATE ROLE comanda_distribuidor LOGIN; -- lê as outbox e entrega os eventos

-- Daqui em diante tudo é criado como comanda_migracao (dono dos objetos).
DO $$ BEGIN
  EXECUTE format('GRANT CREATE ON DATABASE %I TO comanda_migracao', current_database());
END $$;
SET ROLE comanda_migracao;

-- ---------------------------------------------------------------------
-- comum: funções compartilhadas
-- ---------------------------------------------------------------------
CREATE SCHEMA comum AUTHORIZATION comanda_migracao;

-- Tenant da transação corrente. A aplicação executa, no início de cada
-- transação: SET LOCAL app.tenant_id = '<uuid do tenant>'.
CREATE FUNCTION comum.tenant_atual() RETURNS uuid
  LANGUAGE sql STABLE
  AS $$ SELECT NULLIF(current_setting('app.tenant_id', true), '')::uuid $$;

-- Liga o isolamento por tenant numa tabela que tenha a coluna tenant_id.
CREATE PROCEDURE comum.isolar_por_tenant(tabela regclass)
  LANGUAGE plpgsql
  AS $$
BEGIN
  EXECUTE format('ALTER TABLE %s ENABLE ROW LEVEL SECURITY', tabela);
  EXECUTE format('ALTER TABLE %s FORCE ROW LEVEL SECURITY', tabela);
  EXECUTE format(
    'CREATE POLICY isolamento_tenant ON %s
       USING (tenant_id = comum.tenant_atual())
       WITH CHECK (tenant_id = comum.tenant_atual())', tabela);
END $$;

-- ---------------------------------------------------------------------
-- plataforma
-- ---------------------------------------------------------------------
CREATE SCHEMA plataforma AUTHORIZATION comanda_migracao;

-- Sem RLS: é a tabela que resolve o tenant pelo domínio (RF-39).
-- Só o papel mod_plataforma acessa.
CREATE TABLE plataforma.tenant (
  id             uuid         PRIMARY KEY DEFAULT uuidv7(),
  nome           varchar(120) NOT NULL,
  -- CPF (11 dígitos) ou CNPJ, inclusive o alfanumérico (Receita, desde jul/2026):
  -- 12 caracteres [0-9A-Z] + 2 dígitos verificadores. Os dígitos são conferidos no domínio.
  documento      varchar(14)  NOT NULL UNIQUE
                 CHECK (documento ~ '^([0-9]{11}|[0-9A-Z]{12}[0-9]{2})$'),
  dominio        varchar(120) NOT NULL UNIQUE,
  status         varchar(10)  NOT NULL DEFAULT 'Ativo'
                 CHECK (status IN ('Ativo', 'Suspenso')),
  data_cadastro  timestamptz  NOT NULL DEFAULT now()
);

CREATE TABLE plataforma.conta_acesso (
  id                        uuid         PRIMARY KEY DEFAULT uuidv7(),
  tenant_id                 uuid         NOT NULL REFERENCES plataforma.tenant (id),
  email                     varchar(254) NOT NULL,
  papel                     varchar(20)  NOT NULL CHECK (papel IN ('Gestor')),
  hash_senha                varchar(255) NOT NULL,
  trocar_no_proximo_acesso  boolean      NOT NULL DEFAULT true,
  criada_em                 timestamptz  NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, email)
);
CALL comum.isolar_por_tenant('plataforma.conta_acesso');

-- ---------------------------------------------------------------------
-- cardapio
-- ---------------------------------------------------------------------
CREATE SCHEMA cardapio AUTHORIZATION comanda_migracao;

CREATE TABLE cardapio.cardapio (
  id                 uuid        PRIMARY KEY DEFAULT uuidv7(),
  tenant_id          uuid        NOT NULL UNIQUE,   -- Ciclo 1: um cardápio por tenant
  -- Como o meio a meio é cobrado; a Forneria cobra o sabor mais caro.
  regra_meio_a_meio  varchar(10) NOT NULL DEFAULT 'MaiorValor'
                     CHECK (regra_meio_a_meio IN ('MaiorValor', 'Media')),
  versao             integer     NOT NULL DEFAULT 1  -- bloqueio otimista
);

CREATE TABLE cardapio.categoria (
  id              uuid        PRIMARY KEY DEFAULT uuidv7(),
  tenant_id       uuid        NOT NULL,
  cardapio_id     uuid        NOT NULL REFERENCES cardapio.cardapio (id),
  nome            varchar(60) NOT NULL,
  ordem_exibicao  integer     NOT NULL DEFAULT 0,
  UNIQUE (cardapio_id, nome)
);

CREATE TABLE cardapio.item_cardapio (
  id            uuid          PRIMARY KEY DEFAULT uuidv7(),
  tenant_id     uuid          NOT NULL,
  categoria_id  uuid          NOT NULL REFERENCES cardapio.categoria (id),
  nome          varchar(80)   NOT NULL,
  descricao     varchar(400),
  preco         numeric(10,2) NOT NULL CHECK (preco > 0),   -- preço "a partir de"
  foto_url            varchar(300),
  disponivel          boolean       NOT NULL DEFAULT true,   -- falso = esgotado hoje
  admite_meio_a_meio  boolean       NOT NULL DEFAULT false   -- pode ser um dos sabores do meio a meio
);
CREATE INDEX ON cardapio.item_cardapio (categoria_id);

-- Catálogo de opções do cardápio (associação Cataloga). O meio a meio não é
-- opção: o 2º sabor é outro item (decisão de 16/11/2026). Tamanho: o preço é o
-- preço final do item naquele tamanho; Borda e Extra: o preço é somado.
CREATE TABLE cardapio.opcao_customizacao (
  id               uuid          PRIMARY KEY DEFAULT uuidv7(),
  tenant_id        uuid          NOT NULL,
  cardapio_id      uuid          NOT NULL REFERENCES cardapio.cardapio (id),
  nome             varchar(80)   NOT NULL,
  tipo             varchar(10)   NOT NULL CHECK (tipo IN ('Tamanho', 'Borda', 'Extra')),
  preco_adicional  numeric(10,2) NOT NULL DEFAULT 0 CHECK (preco_adicional >= 0),
  -- Agrupa os tamanhos de uma linha de preço ("Tradicionais", "Especiais").
  -- O nome do tamanho se repete entre faixas; o 2º sabor acha o seu preço por ele.
  faixa            varchar(40),
  UNIQUE NULLS NOT DISTINCT (cardapio_id, tipo, faixa, nome),
  CHECK (tipo <> 'Tamanho' OR preco_adicional > 0)
);

-- Associação Admite (item × opção admitida).
CREATE TABLE cardapio.item_opcao (
  item_id    uuid NOT NULL REFERENCES cardapio.item_cardapio (id) ON DELETE CASCADE,
  opcao_id   uuid NOT NULL REFERENCES cardapio.opcao_customizacao (id),
  tenant_id  uuid NOT NULL,
  PRIMARY KEY (item_id, opcao_id)
);

CALL comum.isolar_por_tenant('cardapio.cardapio');
CALL comum.isolar_por_tenant('cardapio.categoria');
CALL comum.isolar_por_tenant('cardapio.item_cardapio');
CALL comum.isolar_por_tenant('cardapio.opcao_customizacao');
CALL comum.isolar_por_tenant('cardapio.item_opcao');

-- ---------------------------------------------------------------------
-- pedidos
-- ---------------------------------------------------------------------
CREATE SCHEMA pedidos AUTHORIZATION comanda_migracao;

CREATE TABLE pedidos.loja (
  id                        uuid          PRIMARY KEY DEFAULT uuidv7(),
  tenant_id                 uuid          NOT NULL UNIQUE,   -- Ciclo 1: uma loja por tenant
  nome                      varchar(120)  NOT NULL,
  telefone                  varchar(13)   CHECK (telefone ~ '^[0-9]{12,13}$'),
  pedido_minimo             numeric(10,2) NOT NULL DEFAULT 0 CHECK (pedido_minimo >= 0),
  tempo_preparo_padrao_min  integer       NOT NULL DEFAULT 40 CHECK (tempo_preparo_padrao_min > 0),
  horario_funcionamento     varchar(200),
  ultimo_numero_dia         integer       NOT NULL DEFAULT 0 CHECK (ultimo_numero_dia >= 0),
  data_ultimo_numero        date          NOT NULL DEFAULT current_date,
  versao                    integer       NOT NULL DEFAULT 1
);

CREATE TABLE pedidos.zona_entrega (
  id         uuid          PRIMARY KEY DEFAULT uuidv7(),
  tenant_id  uuid          NOT NULL,
  loja_id    uuid          NOT NULL REFERENCES pedidos.loja (id),
  nome       varchar(80)   NOT NULL,
  taxa       numeric(10,2) NOT NULL CHECK (taxa >= 0),
  UNIQUE (loja_id, nome)
);

CREATE TABLE pedidos.cliente (
  id         uuid         PRIMARY KEY DEFAULT uuidv7(),
  tenant_id  uuid         NOT NULL,
  nome       varchar(120) NOT NULL,
  telefone   varchar(13)  NOT NULL CHECK (telefone ~ '^[0-9]{12,13}$'),
  UNIQUE (tenant_id, telefone)                  -- reconhecimento pelo telefone
);

CREATE TABLE pedidos.endereco_entrega (
  id           uuid         PRIMARY KEY DEFAULT uuidv7(),
  tenant_id    uuid         NOT NULL,
  cliente_id   uuid         REFERENCES pedidos.cliente (id),
  zona_id      uuid         NOT NULL REFERENCES pedidos.zona_entrega (id),
  logradouro   varchar(150) NOT NULL,
  numero       varchar(10)  NOT NULL,
  complemento  varchar(80),
  bairro       varchar(80)  NOT NULL,
  referencia   varchar(150)
);

CREATE TABLE pedidos.pedido (
  id                  uuid          PRIMARY KEY DEFAULT uuidv7(),
  tenant_id           uuid          NOT NULL,
  loja_id             uuid          NOT NULL REFERENCES pedidos.loja (id),
  cliente_id          uuid          REFERENCES pedidos.cliente (id),
  endereco_id         uuid          REFERENCES pedidos.endereco_entrega (id),
  status              varchar(20)   NOT NULL DEFAULT 'EmMontagem'
                      CHECK (status IN ('EmMontagem', 'AguardandoPagamento', 'EmProducao',
                                        'Pronto', 'SaiuParaEntrega', 'Entregue', 'Cancelado')),
  tipo                varchar(10)   CHECK (tipo IN ('Entrega', 'Retirada')),
  numero              integer       CHECK (numero > 0),
  data_numero         date,                       -- dia a que o número pertence
  criado_em           timestamptz   NOT NULL DEFAULT now(),   -- início da montagem
  confirmado_em       timestamptz,                -- "dataHoraCriacao" do CO-02
  tempo_estimado_min  integer       CHECK (tempo_estimado_min > 0),
  taxa_entrega        numeric(10,2) CHECK (taxa_entrega >= 0),  -- cópia congelada
  observacao          varchar(300),
  forma_pagamento     varchar(10)   CHECK (forma_pagamento IN ('Pix', 'Dinheiro')),
  troco_para          numeric(10,2) CHECK (troco_para >= 0),
  pagamento_id        uuid,                       -- ref. lógica a pagamentos.pagamento (sem FK, R5)
  versao              integer       NOT NULL DEFAULT 1,
  -- Fora da montagem, o pedido já foi confirmado (CO-02).
  CHECK (status = 'EmMontagem'
         OR (numero IS NOT NULL AND data_numero IS NOT NULL AND confirmado_em IS NOT NULL
             AND tipo IS NOT NULL AND forma_pagamento IS NOT NULL AND taxa_entrega IS NOT NULL
             AND cliente_id IS NOT NULL)),
  -- Entrega confirmada tem endereço; retirada não tem.
  CHECK (status = 'EmMontagem' OR (tipo = 'Entrega') = (endereco_id IS NOT NULL)),
  -- Troco só no dinheiro.
  CHECK (troco_para IS NULL OR forma_pagamento = 'Dinheiro')
);
CREATE UNIQUE INDEX pedido_numero_do_dia ON pedidos.pedido (loja_id, data_numero, numero)
  WHERE numero IS NOT NULL;
CREATE INDEX ON pedidos.pedido (tenant_id, status);

CREATE TABLE pedidos.linha_item (
  id              uuid          PRIMARY KEY DEFAULT uuidv7(),
  tenant_id       uuid          NOT NULL,
  pedido_id       uuid          NOT NULL REFERENCES pedidos.pedido (id) ON DELETE CASCADE,
  item_id         uuid          NOT NULL,      -- ref. lógica a cardapio.item_cardapio (sem FK, R5)
  nome_item       varchar(80)   NOT NULL,      -- cópia congelada
  segundo_sabor_id    uuid,                    -- meio a meio: ref. lógica ao 2º item (sem FK, R5)
  nome_segundo_sabor  varchar(80),             -- cópia congelada
  quantidade      integer       NOT NULL CHECK (quantidade >= 1),
  preco_unitario  numeric(10,2) NOT NULL CHECK (preco_unitario >= 0),  -- já com tamanho, sabores e opções; congelado
  observacao      varchar(200),
  CHECK ((segundo_sabor_id IS NULL) = (nome_segundo_sabor IS NULL))
);
CREATE INDEX ON pedidos.linha_item (pedido_id);

-- Opções aplicadas na linha (associação Aplica), com cópia congelada.
CREATE TABLE pedidos.linha_opcao (
  linha_id       uuid          NOT NULL REFERENCES pedidos.linha_item (id) ON DELETE CASCADE,
  opcao_id       uuid          NOT NULL,       -- ref. lógica a cardapio.opcao_customizacao
  tenant_id      uuid          NOT NULL,
  nome           varchar(80)   NOT NULL,
  preco_cobrado  numeric(10,2) NOT NULL CHECK (preco_cobrado >= 0),
  PRIMARY KEY (linha_id, opcao_id)
);

CALL comum.isolar_por_tenant('pedidos.loja');
CALL comum.isolar_por_tenant('pedidos.zona_entrega');
CALL comum.isolar_por_tenant('pedidos.cliente');
CALL comum.isolar_por_tenant('pedidos.endereco_entrega');
CALL comum.isolar_por_tenant('pedidos.pedido');
CALL comum.isolar_por_tenant('pedidos.linha_item');
CALL comum.isolar_por_tenant('pedidos.linha_opcao');

-- ---------------------------------------------------------------------
-- pagamentos
-- ---------------------------------------------------------------------
CREATE SCHEMA pagamentos AUTHORIZATION comanda_migracao;

CREATE TABLE pagamentos.pagamento (
  id                    uuid          PRIMARY KEY DEFAULT uuidv7(),
  tenant_id             uuid          NOT NULL,
  pedido_id             uuid          NOT NULL UNIQUE,   -- ref. lógica (sem FK, R5); 1 por pedido no Ciclo 1
  forma                 varchar(10)   NOT NULL CHECK (forma IN ('Pix', 'Dinheiro')),
  valor                 numeric(10,2) NOT NULL CHECK (valor > 0),
  status                varchar(20)   NOT NULL
                        CHECK (status IN ('Pendente', 'Aprovado', 'PendenteRecebimento',
                                          'Recebido', 'Expirado')),
  troco_para            numeric(10,2) CHECK (troco_para >= 0),
  gateway               varchar(40),                     -- nulo no dinheiro
  id_transacao_externa  varchar(80)   UNIQUE,            -- idempotência do webhook
  aprovado_em           timestamptz,
  valor_recebido        numeric(10,2) CHECK (valor_recebido >= 0),
  troco                 numeric(10,2) CHECK (troco >= 0),
  recebido_em           timestamptz,
  criado_em             timestamptz   NOT NULL DEFAULT now(),
  versao                integer       NOT NULL DEFAULT 1,
  CHECK (forma = 'Pix' OR gateway IS NULL),
  CHECK (status <> 'Aprovado' OR aprovado_em IS NOT NULL),
  CHECK (status <> 'Recebido' OR (recebido_em IS NOT NULL AND valor_recebido IS NOT NULL))
);

-- Registro de todo webhook recebido, válido ou não (exceção do CO-03:
-- transação desconhecida é registrada e o operador é alertado).
CREATE TABLE pagamentos.webhook_recebido (
  id                 uuid        PRIMARY KEY DEFAULT uuidv7(),
  tenant_id          uuid        NOT NULL,    -- vem do caminho da URL do webhook
  gateway            varchar(40) NOT NULL,
  id_transacao       varchar(80),
  assinatura_valida  boolean     NOT NULL,
  processado         boolean     NOT NULL DEFAULT false,
  pagamento_id       uuid        REFERENCES pagamentos.pagamento (id),
  payload            jsonb       NOT NULL,
  recebido_em        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON pagamentos.webhook_recebido (id_transacao);

CALL comum.isolar_por_tenant('pagamentos.pagamento');
CALL comum.isolar_por_tenant('pagamentos.webhook_recebido');

-- ---------------------------------------------------------------------
-- cozinha
-- ---------------------------------------------------------------------
CREATE SCHEMA cozinha AUTHORIZATION comanda_migracao;

CREATE TABLE cozinha.fila_producao (
  id                uuid    PRIMARY KEY DEFAULT uuidv7(),
  tenant_id         uuid    NOT NULL,
  loja_id           uuid    NOT NULL UNIQUE,   -- ref. lógica a pedidos.loja; uma fila por loja (RF-69)
  tempos_previstos  jsonb   NOT NULL DEFAULT '{"Preparando": 15, "NoForno": 12}',
  versao            integer NOT NULL DEFAULT 1
);

CREATE TABLE cozinha.comanda_producao (
  id                  uuid         PRIMARY KEY DEFAULT uuidv7(),
  tenant_id           uuid         NOT NULL,
  fila_id             uuid         NOT NULL REFERENCES cozinha.fila_producao (id),
  pedido_id           uuid         NOT NULL UNIQUE,   -- ref. lógica; evento repetido não duplica
  numero              integer      NOT NULL,
  tipo                varchar(10)  NOT NULL CHECK (tipo IN ('Entrega', 'Retirada')),
  canal               varchar(20)  NOT NULL DEFAULT 'Site',
  itens               jsonb        NOT NULL,          -- cópia do evento: [{qtd, nome, detalhes[]}]
  observacao          varchar(300),
  tempo_estimado_min  integer      NOT NULL CHECK (tempo_estimado_min > 0),
  entrou_em           timestamptz  NOT NULL DEFAULT now(),
  posicao             integer      NOT NULL CHECK (posicao > 0),
  pronta              boolean      NOT NULL DEFAULT false,
  pronta_em           timestamptz,
  -- Saiu da faixa de prontos: entregador saiu ou cliente retirou (16/11/2026).
  despachada_em       timestamptz,
  CHECK (pronta = (pronta_em IS NOT NULL)),
  CHECK (despachada_em IS NULL OR pronta),
  -- Posição única na fila; adiável para permitir trocas de ordem (RF-71, Ciclo 2).
  CONSTRAINT posicao_unica UNIQUE (fila_id, posicao) DEFERRABLE INITIALLY DEFERRED
);

CREATE TABLE cozinha.etapa_producao (
  id                  uuid        PRIMARY KEY DEFAULT uuidv7(),
  tenant_id           uuid        NOT NULL,
  comanda_id          uuid        NOT NULL REFERENCES cozinha.comanda_producao (id) ON DELETE CASCADE,
  etapa               varchar(12) NOT NULL CHECK (etapa IN ('Preparando', 'NoForno')),
  iniciada_em         timestamptz NOT NULL,
  concluida_em        timestamptz,
  tempo_previsto_min  integer     NOT NULL CHECK (tempo_previsto_min > 0),
  CHECK (concluida_em IS NULL OR concluida_em >= iniciada_em),
  UNIQUE (comanda_id, etapa)
);
-- No máximo uma etapa aberta por comanda.
CREATE UNIQUE INDEX etapa_aberta_unica ON cozinha.etapa_producao (comanda_id)
  WHERE concluida_em IS NULL;

CALL comum.isolar_por_tenant('cozinha.fila_producao');
CALL comum.isolar_por_tenant('cozinha.comanda_producao');
CALL comum.isolar_por_tenant('cozinha.etapa_producao');

-- ---------------------------------------------------------------------
-- entregas
-- ---------------------------------------------------------------------
CREATE SCHEMA entregas AUTHORIZATION comanda_migracao;

CREATE TABLE entregas.entregador (
  id         uuid         PRIMARY KEY DEFAULT uuidv7(),
  tenant_id  uuid         NOT NULL,
  nome       varchar(120) NOT NULL,
  telefone   varchar(13)  NOT NULL CHECK (telefone ~ '^[0-9]{12,13}$'),  -- WhatsApp do envio
  UNIQUE (tenant_id, telefone)
);

CREATE TABLE entregas.entrega (
  id                uuid          PRIMARY KEY DEFAULT uuidv7(),
  tenant_id         uuid          NOT NULL,
  pedido_id         uuid          NOT NULL UNIQUE,   -- ref. lógica; Ciclo 1: uma entrega por pedido
  pagamento_id      uuid          NOT NULL,          -- ref. lógica
  entregador_id     uuid          NOT NULL REFERENCES entregas.entregador (id),
  -- Cópia do resumo do pedido no envio (ResumoParaEntrega):
  numero_pedido     integer       NOT NULL,
  cliente_nome      varchar(120)  NOT NULL,
  cliente_telefone  varchar(13),
  endereco          varchar(400)  NOT NULL,
  itens             varchar(1000) NOT NULL,
  forma_pagamento   varchar(10)   NOT NULL CHECK (forma_pagamento IN ('Pix', 'Dinheiro')),
  valor_a_cobrar    numeric(10,2) NOT NULL CHECK (valor_a_cobrar >= 0),
  troco_para        numeric(10,2) CHECK (troco_para >= 0),
  -- Link da entrega:
  token_hash        char(64)      NOT NULL UNIQUE,   -- SHA-256 do token; o token só existe no link
  link_rota         varchar(300),
  enviada_em        timestamptz   NOT NULL DEFAULT now(),
  saiu_em           timestamptz,
  entregue_em       timestamptz,
  resultado         varchar(10)   CHECK (resultado IN ('Sucesso', 'Insucesso')),
  motivo_insucesso  varchar(200),
  versao            integer       NOT NULL DEFAULT 1,
  CHECK (saiu_em IS NULL OR saiu_em >= enviada_em),
  CHECK (resultado IS DISTINCT FROM 'Sucesso'   OR (saiu_em IS NOT NULL AND entregue_em IS NOT NULL)),
  CHECK (resultado IS DISTINCT FROM 'Insucesso' OR motivo_insucesso IS NOT NULL)
);

CREATE TABLE entregas.baixa_pagamento (
  id              uuid          PRIMARY KEY DEFAULT uuidv7(),
  tenant_id       uuid          NOT NULL,
  entrega_id      uuid          NOT NULL UNIQUE REFERENCES entregas.entrega (id),
  pagamento_id    uuid          NOT NULL,          -- ref. lógica (Dá-baixa-em)
  tipo_baixa      varchar(20)   NOT NULL CHECK (tipo_baixa IN ('JaPagoOnline', 'RecebidoDinheiro')),
  valor_recebido  numeric(10,2) NOT NULL CHECK (valor_recebido >= 0),
  troco           numeric(10,2) CHECK (troco >= 0),
  data_hora       timestamptz   NOT NULL,
  CHECK (tipo_baixa = 'RecebidoDinheiro' OR valor_recebido = 0)
);

CALL comum.isolar_por_tenant('entregas.entregador');
CALL comum.isolar_por_tenant('entregas.entrega');
CALL comum.isolar_por_tenant('entregas.baixa_pagamento');

-- ---------------------------------------------------------------------
-- Outbox (todo módulo que publica) e inbox (todo módulo que assina)
-- ---------------------------------------------------------------------
-- A outbox é gravada na MESMA transação da mudança. O distribuidor lê as
-- linhas não publicadas, entrega aos assinantes e marca publicado_em.
-- Cada evento carrega o tenant_id; o assinante abre a sua transação com
-- SET LOCAL app.tenant_id do evento. A inbox impede processar duas vezes
-- o mesmo evento no mesmo assinante.
DO $$
DECLARE
  s text;
BEGIN
  FOREACH s IN ARRAY ARRAY['plataforma', 'pedidos', 'pagamentos', 'cozinha', 'entregas'] LOOP
    EXECUTE format($f$
      CREATE TABLE %1$I.outbox (
        id            uuid        PRIMARY KEY DEFAULT uuidv7(),
        tenant_id     uuid        NOT NULL,
        tipo          varchar(60) NOT NULL,
        agregado_id   uuid        NOT NULL,
        payload       jsonb       NOT NULL,
        criado_em     timestamptz NOT NULL DEFAULT now(),
        publicado_em  timestamptz,
        tentativas    integer     NOT NULL DEFAULT 0
      )$f$, s);
    EXECUTE format('CREATE INDEX ON %1$I.outbox (criado_em) WHERE publicado_em IS NULL', s);
  END LOOP;

  FOREACH s IN ARRAY ARRAY['cardapio', 'pedidos', 'pagamentos', 'cozinha'] LOOP
    EXECUTE format($f$
      CREATE TABLE %1$I.inbox (
        evento_id      uuid        NOT NULL,
        consumidor     varchar(60) NOT NULL,
        processado_em  timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (evento_id, consumidor)
      )$f$, s);
  END LOOP;
END $$;

-- ---------------------------------------------------------------------
-- Permissões: cada módulo só enxerga o próprio schema (regra R5)
-- ---------------------------------------------------------------------
GRANT USAGE ON SCHEMA comum TO mod_plataforma, mod_cardapio, mod_pedidos,
                              mod_pagamentos, mod_cozinha, mod_entregas;
GRANT EXECUTE ON FUNCTION comum.tenant_atual() TO mod_plataforma, mod_cardapio, mod_pedidos,
                                                mod_pagamentos, mod_cozinha, mod_entregas;

DO $$
DECLARE
  par text[];
BEGIN
  FOREACH par SLICE 1 IN ARRAY ARRAY[
    ['plataforma', 'mod_plataforma'],
    ['cardapio',   'mod_cardapio'],
    ['pedidos',    'mod_pedidos'],
    ['pagamentos', 'mod_pagamentos'],
    ['cozinha',    'mod_cozinha'],
    ['entregas',   'mod_entregas']
  ] LOOP
    EXECUTE format('GRANT USAGE ON SCHEMA %I TO %I', par[1], par[2]);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA %I TO %I',
                   par[1], par[2]);
  END LOOP;
END $$;

-- O distribuidor só lê e marca as outbox; não vê nenhuma tabela de negócio.
DO $$
DECLARE
  s text;
BEGIN
  FOREACH s IN ARRAY ARRAY['plataforma', 'pedidos', 'pagamentos', 'cozinha', 'entregas'] LOOP
    EXECUTE format('GRANT USAGE ON SCHEMA %I TO comanda_distribuidor', s);
    EXECUTE format('GRANT SELECT, UPDATE (publicado_em, tentativas) ON %I.outbox TO comanda_distribuidor', s);
  END LOOP;
END $$;

RESET ROLE;
