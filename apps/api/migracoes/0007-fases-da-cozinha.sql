-- ---------------------------------------------------------------------
-- Cozinha com fases configuráveis (decisão de 20/11/2026, rodada 4): a loja define
-- as fases da produção (a Forneria usa Preparo e Forno), cada fase tem a sua tela
-- de estação, e a loja escolhe a fase que envia o pedido pronto ao entregador.
-- As etapas fixas Preparando/NoForno do Ciclo 1 saem. As tabelas ainda estão
-- vazias: a cozinha entra em uso nesta rodada.

-- Fases da loja: [{id, nome, tempoPrevistoMin, enviaAoEntregador}] na ordem.
-- Nulo = fases padrão (Preparo 15 min, Forno 12 min).
ALTER TABLE cozinha.fila_producao
  DROP COLUMN tempos_previstos,
  ADD COLUMN fases jsonb CHECK (fases IS NULL OR jsonb_typeof(fases) = 'array');

-- Cópia das fases quando o pedido entrou: mudar a configuração não mexe nele.
ALTER TABLE cozinha.comanda_producao
  ADD COLUMN roteiro jsonb NOT NULL DEFAULT '[]';

-- A etapa passa a apontar para a fase da loja, com o nome copiado.
ALTER TABLE cozinha.etapa_producao DROP CONSTRAINT IF EXISTS etapa_producao_etapa_check;
ALTER TABLE cozinha.etapa_producao DROP CONSTRAINT IF EXISTS etapa_producao_comanda_id_etapa_key;
ALTER TABLE cozinha.etapa_producao RENAME COLUMN etapa TO nome_fase;
ALTER TABLE cozinha.etapa_producao ALTER COLUMN nome_fase TYPE varchar(30);
ALTER TABLE cozinha.etapa_producao ADD COLUMN fase_id uuid NOT NULL;
ALTER TABLE cozinha.etapa_producao ADD CONSTRAINT etapa_por_fase UNIQUE (comanda_id, fase_id);
