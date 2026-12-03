-- ---------------------------------------------------------------------
-- 02/12/2026: tirar item e categoria do cardápio sem apagar. O pedido já guarda a cópia do
-- nome e do preço (pedidos.linha_item, sem chave estrangeira, R5); aqui o item e a categoria
-- ficam guardados, fora da loja, e podem voltar. Nulo: está no cardápio.
ALTER TABLE cardapio.categoria ADD COLUMN tirada_em timestamptz;
ALTER TABLE cardapio.item_cardapio ADD COLUMN tirado_em timestamptz;
