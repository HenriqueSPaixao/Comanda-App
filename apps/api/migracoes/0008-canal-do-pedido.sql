-- ---------------------------------------------------------------------
-- Canal de origem do pedido (RF-69, regra 11 da fila): loja online, balcão,
-- telefone ou conversa no WhatsApp. Todos entram na mesma fila, e a cozinha
-- mostra o canal. O painel marca o canal; a loja online é sempre 'Site'.
ALTER TABLE pedidos.pedido
  ADD COLUMN canal varchar(10) NOT NULL DEFAULT 'Site'
    CHECK (canal IN ('Site', 'Balcão', 'Telefone', 'WhatsApp'));
