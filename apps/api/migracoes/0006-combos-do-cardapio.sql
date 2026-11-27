-- ---------------------------------------------------------------------
-- Combos com escolhas (RF-81, R1.9; SRS §3.2.1.5): preço fechado e grupos de
-- escolha ("1 pizza grande tradicional + 1 refrigerante 2 L por R$ 55"). Fazem
-- parte do agregado Cardápio; o pedido guarda as escolhas congeladas.
SET ROLE comanda_migracao;

CREATE TABLE cardapio.combo (
  id           uuid          PRIMARY KEY,
  tenant_id    uuid          NOT NULL,
  cardapio_id  uuid          NOT NULL REFERENCES cardapio.cardapio (id),
  nome         varchar(60)   NOT NULL CHECK (length(btrim(nome)) > 0),
  descricao    varchar(400),
  foto_url     varchar(300),
  preco        numeric(10,2) NOT NULL CHECK (preco > 0),
  -- [{id, nome, quantidade, idsCategorias[], idsItens[], tamanho?, acrescimos[{idItem, centavos}]}]
  -- Ids lógicos do próprio cardápio (categorias e itens não são excluídos).
  grupos       jsonb         NOT NULL CHECK (jsonb_typeof(grupos) = 'array' AND jsonb_array_length(grupos) > 0),
  -- No relógio da loja: {"inicio"?, "fim"?, "dias": [0..6], "das"?, "ate"?}.
  vigencia     jsonb         NOT NULL,
  ativo        boolean       NOT NULL DEFAULT true
);

CALL comum.isolar_por_tenant('cardapio.combo');

GRANT SELECT, INSERT, UPDATE, DELETE ON cardapio.combo TO mod_cardapio;

RESET ROLE;

-- Linha do pedido com combo: o que o cliente escolheu em cada grupo, congelado.
ALTER TABLE pedidos.linha_item
  ADD COLUMN componentes jsonb;   -- [{nome, detalhes[]}]; nulo fora do combo
