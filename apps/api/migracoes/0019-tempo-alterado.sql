-- ---------------------------------------------------------------------
-- RF-72 (01/12/2026): o balcão muda o tempo prometido ao cliente ("vai atrasar 15 min").
-- O tempo continua em tempo_estimado_min; aqui fica quando a loja mudou, para o cliente ver.
ALTER TABLE pedidos.pedido ADD COLUMN tempo_alterado_em timestamptz;
