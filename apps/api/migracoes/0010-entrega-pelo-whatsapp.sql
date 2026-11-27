-- ---------------------------------------------------------------------
-- Rodada 5 — entrega pelo WhatsApp (UC17, decisões de 25/11/2026):
-- entregadores guardados, reenvio depois de "não consegui entregar", cartão na entrega
-- com baixa própria e o aviso do insucesso no pedido.

-- Entregador guardado: sai da lista sem apagar o histórico; os botões vêm por último uso.
ALTER TABLE entregas.entregador
  ADD COLUMN ativo           boolean     NOT NULL DEFAULT true,
  ADD COLUMN ultimo_envio_em timestamptz;

-- Entrega: o pedido pode ser reenviado depois de um insucesso, mas só uma entrega fica
-- aberta por vez e só uma termina com sucesso.
ALTER TABLE entregas.entrega DROP CONSTRAINT IF EXISTS entrega_pedido_id_key;
CREATE UNIQUE INDEX entrega_uma_aberta_por_pedido ON entregas.entrega (pedido_id) WHERE resultado IS NULL;
CREATE UNIQUE INDEX entrega_um_sucesso_por_pedido ON entregas.entrega (pedido_id) WHERE resultado = 'Sucesso';
CREATE INDEX entrega_por_pedido ON entregas.entrega (pedido_id);
-- Cartão na entrega: a modalidade vai na cópia do resumo (a maquininha certa).
ALTER TABLE entregas.entrega
  ADD COLUMN cartao varchar(7) CHECK (cartao IN ('Credito', 'Debito'));

-- Baixa: o cartão tem tipo próprio; só o "já pago" tem valor zero.
ALTER TABLE entregas.baixa_pagamento DROP CONSTRAINT IF EXISTS baixa_pagamento_tipo_baixa_check;
ALTER TABLE entregas.baixa_pagamento ADD CONSTRAINT baixa_pagamento_tipo_baixa_check
  CHECK (tipo_baixa IN ('JaPagoOnline', 'RecebidoDinheiro', 'RecebidoCartao'));
ALTER TABLE entregas.baixa_pagamento DROP CONSTRAINT IF EXISTS baixa_pagamento_check;
ALTER TABLE entregas.baixa_pagamento ADD CONSTRAINT baixa_pagamento_ja_pago_sem_valor
  CHECK (tipo_baixa <> 'JaPagoOnline' OR valor_recebido = 0);
ALTER TABLE entregas.baixa_pagamento ADD CONSTRAINT baixa_pagamento_cartao_sem_troco
  CHECK (tipo_baixa <> 'RecebidoCartao' OR coalesce(troco, 0) = 0);

-- Pedido: a última entrega voltou sem sucesso (o painel mostra o motivo em destaque).
ALTER TABLE pedidos.pedido
  ADD COLUMN entrega_nao_feita_id     uuid,
  ADD COLUMN entrega_nao_feita_motivo varchar(200),
  ADD COLUMN entrega_nao_feita_em     timestamptz,
  ADD CONSTRAINT pedido_entrega_nao_feita_completa
    CHECK ((entrega_nao_feita_id IS NULL) = (entrega_nao_feita_motivo IS NULL)
       AND (entrega_nao_feita_id IS NULL) = (entrega_nao_feita_em IS NULL));
