-- ---------------------------------------------------------------------
-- UC10 — configurações da loja (decisões de 26/11/2026): o tempo até cada bairro, somado ao
-- preparo no tempo prometido (RF-22); parar de atender um bairro sem apagá-lo (os pedidos
-- antigos apontam para ele); e a pausa dos pedidos, que acaba sozinha.

ALTER TABLE pedidos.zona_entrega
  ADD COLUMN tempo_deslocamento_min integer NOT NULL DEFAULT 0
    CHECK (tempo_deslocamento_min BETWEEN 0 AND 180),
  ADD COLUMN ativa boolean NOT NULL DEFAULT true;

ALTER TABLE pedidos.loja
  ADD COLUMN pausada_ate timestamptz,
  ADD CONSTRAINT loja_tempo_preparo_faixa CHECK (tempo_preparo_padrao_min BETWEEN 5 AND 180);
