-- ---------------------------------------------------------------------
-- Promoções da loja (RF-82, R1.7, R1.10; SRS §3.2.1.5): preço promocional
-- (de/por e dia da semana), 2ª pizza com desconto e entrega grátis acima de um
-- valor. Entram e saem sozinhas pelo relógio da loja. Fazem parte do agregado
-- Cardápio; o pedido guarda a cópia congelada do que valeu.
SET ROLE comanda_migracao;

CREATE TABLE cardapio.promocao (
  id                    uuid        PRIMARY KEY,
  tenant_id             uuid        NOT NULL,
  cardapio_id           uuid        NOT NULL REFERENCES cardapio.cardapio (id),
  nome                  varchar(40) NOT NULL CHECK (length(btrim(nome)) > 0),
  tipo                  varchar(16) NOT NULL CHECK (tipo IN ('Preco', 'SegundaPizza', 'EntregaGratis')),
  forma                 varchar(12) CHECK (forma IN ('PrecoFixo', 'Percentual', 'ValorFixo')),
  valor                 integer     CHECK (valor > 0),              -- centavos ou percentual, conforme a forma
  a_partir_de_centavos  integer     CHECK (a_partir_de_centavos >= 0),
  tamanho               varchar(40),                                -- preço promocional só neste tamanho
  -- Itens e categorias do próprio cardápio: {"idsCategorias": [...], "idsItens": [...]}.
  alvo                  jsonb       NOT NULL DEFAULT '{"idsCategorias": [], "idsItens": []}',
  -- No relógio da loja: {"inicio"?, "fim"?, "dias": [0..6], "das"?, "ate"?}.
  vigencia              jsonb       NOT NULL,
  acumula               boolean     NOT NULL DEFAULT false,
  ativa                 boolean     NOT NULL DEFAULT true,
  CHECK ((tipo = 'EntregaGratis') = (a_partir_de_centavos IS NOT NULL)),
  CHECK ((tipo = 'EntregaGratis') = (forma IS NULL AND valor IS NULL))
);

CALL comum.isolar_por_tenant('cardapio.promocao');

GRANT SELECT, INSERT, UPDATE, DELETE ON cardapio.promocao TO mod_cardapio;

RESET ROLE;

-- Linha do pedido: preço sem a promoção e a base da 2ª pizza, congelados como o resto.
ALTER TABLE pedidos.linha_item
  ADD COLUMN preco_base          numeric(10,2) CHECK (preco_base >= 0),          -- antes da borda e dos extras; nulo nas linhas antigas
  ADD COLUMN preco_sem_promocao  numeric(10,2) CHECK (preco_sem_promocao >= 0),  -- só quando uma promoção baixou o preço
  ADD COLUMN promocoes           jsonb         NOT NULL DEFAULT '[]';            -- [{id, nome, acumula}]

-- Pedido: 2ª pizza e entrega grátis valendo na montagem; não mudam depois da confirmação.
ALTER TABLE pedidos.pedido
  ADD COLUMN promocoes jsonb;
