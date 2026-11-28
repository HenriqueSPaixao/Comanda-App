-- ---------------------------------------------------------------------
-- Antes do piloto — cancelar o pedido (UC08, decisões de 27/11/2026). Gestor e balcão
-- cancelam com motivo, e fica registrado quem. Com o dinheiro já dentro, a loja escolhe:
-- estorno pelo gateway, devolver à mão (Pix na chave da loja) ou compensar o cliente.
-- A cozinha tira a comanda, e a entrega aberta fecha como cancelada.

ALTER TABLE pedidos.pedido DROP CONSTRAINT IF EXISTS pedido_cancelado_motivo_check;
ALTER TABLE pedidos.pedido
  ADD CONSTRAINT pedido_cancelado_motivo_check CHECK (cancelado_motivo IN ('PixExpirado', 'PelaLoja')),
  ADD COLUMN cancelado_texto       varchar(200),
  ADD COLUMN cancelado_por_conta   uuid,          -- ref. lógica à conta de acesso (sem FK, R5)
  ADD COLUMN cancelado_por_nome    varchar(120),
  ADD COLUMN cancelado_devolucao   varchar(16) CHECK (cancelado_devolucao IN ('Estornar', 'DevolverAMao', 'Compensar')),
  ADD COLUMN cancelado_compensacao varchar(200),
  ADD CONSTRAINT pedido_cancelado_pela_loja_completo
    CHECK (cancelado_motivo IS DISTINCT FROM 'PelaLoja'
           OR (cancelado_texto IS NOT NULL AND cancelado_por_conta IS NOT NULL AND cancelado_por_nome IS NOT NULL)),
  ADD CONSTRAINT pedido_compensacao_com_texto
    CHECK (cancelado_devolucao IS DISTINCT FROM 'Compensar' OR cancelado_compensacao IS NOT NULL);

-- O telefone da loja, que o cliente vê no pedido para mudar ou desistir, usa a coluna
-- pedidos.loja.telefone, que existe desde a migração 0001 (só dígitos, com DDI e DDD).

ALTER TABLE pagamentos.pagamento DROP CONSTRAINT IF EXISTS pagamento_status_check;
ALTER TABLE pagamentos.pagamento
  ADD CONSTRAINT pagamento_status_check CHECK (status IN (
    'Pendente', 'Aprovado', 'PendenteRecebimento', 'Recebido', 'Expirado', 'Divergente',
    'Cancelado', 'EstornoPedido', 'Estornado', 'ADevolver', 'Compensado')),
  ADD COLUMN estornado_em      timestamptz,
  ADD COLUMN motivo_devolucao  varchar(300),
  ADD CONSTRAINT pagamento_a_devolver_com_motivo CHECK (status <> 'ADevolver' OR motivo_devolucao IS NOT NULL);
-- A conferência periódica refaz o estorno que ficou no meio do caminho.
CREATE INDEX pagamento_estorno_pedido ON pagamentos.pagamento (tenant_id) WHERE status = 'EstornoPedido';

ALTER TABLE cozinha.comanda_producao ADD COLUMN cancelada_em timestamptz;

ALTER TABLE entregas.entrega DROP CONSTRAINT IF EXISTS entrega_resultado_check;
ALTER TABLE entregas.entrega ADD CONSTRAINT entrega_resultado_check CHECK (resultado IN ('Sucesso', 'Insucesso', 'Cancelada'));

-- O módulo Entregas passa a assinar eventos (PedidoCancelado): a inbox dele.
CREATE TABLE entregas.inbox (
  evento_id      uuid        NOT NULL,
  consumidor     varchar(60) NOT NULL,
  processado_em  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (evento_id, consumidor)
);
GRANT SELECT, INSERT ON entregas.inbox TO mod_entregas;
