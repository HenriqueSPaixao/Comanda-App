-- ---------------------------------------------------------------------
-- Rodada 5, parte 2 — ponto de entrega (RF-78 a RF-80, decisão de 18/11/2026 e de
-- 25/11/2026 para o balcão): latitude, longitude e a precisão do aparelho, com o endereço.
-- 6 casas decimais são cerca de 10 cm.

-- Pedido: o ponto fica com o endereço de entrega (e o UC06 sugere o último pelo telefone).
ALTER TABLE pedidos.endereco_entrega
  ADD COLUMN latitude   numeric(9,6) CHECK (latitude BETWEEN -90 AND 90),
  ADD COLUMN longitude  numeric(9,6) CHECK (longitude BETWEEN -180 AND 180),
  ADD COLUMN precisao_m integer      CHECK (precisao_m >= 0),
  ADD CONSTRAINT endereco_ponto_completo
    CHECK ((latitude IS NULL) = (longitude IS NULL) AND (precisao_m IS NULL OR latitude IS NOT NULL));

-- Entrega: a cópia do resumo leva o ponto, para a rota no Maps e no Waze (RF-80).
ALTER TABLE entregas.entrega
  ADD COLUMN ponto_latitude   numeric(9,6) CHECK (ponto_latitude BETWEEN -90 AND 90),
  ADD COLUMN ponto_longitude  numeric(9,6) CHECK (ponto_longitude BETWEEN -180 AND 180),
  ADD COLUMN ponto_precisao_m integer      CHECK (ponto_precisao_m >= 0),
  ADD CONSTRAINT entrega_ponto_completo
    CHECK ((ponto_latitude IS NULL) = (ponto_longitude IS NULL) AND (ponto_precisao_m IS NULL OR ponto_latitude IS NOT NULL));
