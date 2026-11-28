-- ---------------------------------------------------------------------
-- Antes do piloto — o site instalável no celular (27/11/2026). O ícone quadrado (512 px) do
-- app da loja, como a capa e o logo: caminho no próprio site (/fotos/...) ou endereço https;
-- o arquivo não fica no banco. Sem ícone, a loja usa o do Comanda.
ALTER TABLE pedidos.loja
  ADD COLUMN icone varchar(300) CHECK (icone ~ '^(/[^/]|https://)');
