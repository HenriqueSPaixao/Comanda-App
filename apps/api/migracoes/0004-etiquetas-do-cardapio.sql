-- Etiquetas da loja (RF-83, R1.12; SRS §3.2.1.5): a loja cria as próprias
-- etiquetas (Vegetariana, Picante, Novidade...) e marca nos itens. Cada etiqueta
-- em uso vira um filtro do cardápio. Fazem parte do agregado Cardápio.
SET ROLE comanda_migracao;

CREATE TABLE cardapio.etiqueta (
  id           uuid        PRIMARY KEY,
  tenant_id    uuid        NOT NULL,
  cardapio_id  uuid        NOT NULL REFERENCES cardapio.cardapio (id),
  nome         varchar(24) NOT NULL CHECK (length(btrim(nome)) > 0)
);

-- Associação Marca (item × etiqueta). Remover a etiqueta tira ela dos itens.
CREATE TABLE cardapio.item_etiqueta (
  item_id      uuid NOT NULL REFERENCES cardapio.item_cardapio (id) ON DELETE CASCADE,
  etiqueta_id  uuid NOT NULL REFERENCES cardapio.etiqueta (id) ON DELETE CASCADE,
  tenant_id    uuid NOT NULL,
  PRIMARY KEY (item_id, etiqueta_id)
);

CALL comum.isolar_por_tenant('cardapio.etiqueta');
CALL comum.isolar_por_tenant('cardapio.item_etiqueta');

GRANT SELECT, INSERT, UPDATE, DELETE ON cardapio.etiqueta, cardapio.item_etiqueta TO mod_cardapio;

RESET ROLE;
