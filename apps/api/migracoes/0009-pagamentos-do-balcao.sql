-- ---------------------------------------------------------------------
-- Lançamento manual (UC06, decisões de 25/11/2026): mais duas formas de pagamento,
-- o Pix já pago na chave da loja (conferido pelo balcão, RF-42) e o cartão na entrega
-- (crédito ou débito na maquininha, RF-84), e o lançamento com a loja fechada.

-- Pedido: forma, modalidade do cartão e se entrou fora do horário.
ALTER TABLE pedidos.pedido DROP CONSTRAINT IF EXISTS pedido_forma_pagamento_check;
ALTER TABLE pedidos.pedido ALTER COLUMN forma_pagamento TYPE varchar(16);
ALTER TABLE pedidos.pedido ADD CONSTRAINT pedido_forma_pagamento_check
  CHECK (forma_pagamento IN ('Pix', 'Dinheiro', 'PixManual', 'CartaoNaEntrega'));
ALTER TABLE pedidos.pedido
  ADD COLUMN modalidade_cartao varchar(7) CHECK (modalidade_cartao IN ('Credito', 'Debito')),
  ADD COLUMN fora_do_horario boolean NOT NULL DEFAULT false,
  ADD CONSTRAINT pedido_cartao_tem_modalidade
    CHECK ((forma_pagamento = 'CartaoNaEntrega') = (modalidade_cartao IS NOT NULL) OR forma_pagamento IS NULL);

-- Pagamento: as formas novas. O Pix já pago nasce aprovado, sem gateway.
ALTER TABLE pagamentos.pagamento DROP CONSTRAINT IF EXISTS pagamento_forma_check;
ALTER TABLE pagamentos.pagamento ALTER COLUMN forma TYPE varchar(16);
ALTER TABLE pagamentos.pagamento ADD CONSTRAINT pagamento_forma_check
  CHECK (forma IN ('Pix', 'Dinheiro', 'PixManual', 'CartaoNaEntrega'));

-- Entrega: a cópia do resumo leva as formas novas (o entregador leva a maquininha).
ALTER TABLE entregas.entrega DROP CONSTRAINT IF EXISTS entrega_forma_pagamento_check;
ALTER TABLE entregas.entrega ALTER COLUMN forma_pagamento TYPE varchar(16);
ALTER TABLE entregas.entrega ADD CONSTRAINT entrega_forma_pagamento_check
  CHECK (forma_pagamento IN ('Pix', 'Dinheiro', 'PixManual', 'CartaoNaEntrega'));
