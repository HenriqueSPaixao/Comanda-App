-- Identidade visual da loja no cabeçalho (LJ-01): foto de capa e logo para
-- fundo escuro. Guarda o caminho no próprio site (/fotos/...) ou um endereço
-- https; o arquivo não fica no banco.
ALTER TABLE pedidos.loja
  ADD COLUMN capa varchar(300) CHECK (capa ~ '^(/[^/]|https://)'),
  ADD COLUMN logo varchar(300) CHECK (logo ~ '^(/[^/]|https://)');
