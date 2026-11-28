-- ---------------------------------------------------------------------
-- Antes do piloto — o Pix que expira e o que chega com outro valor (decisões de 26/11/2026).
-- O Pix vencido sem pagamento cancela o pedido sozinho; o pago com valor diferente fica
-- "Divergente" até o gestor conferir no gateway e liberar, e a liberação guarda quem foi.

ALTER TABLE pagamentos.pagamento DROP CONSTRAINT IF EXISTS pagamento_status_check;
ALTER TABLE pagamentos.pagamento ADD CONSTRAINT pagamento_status_check
  CHECK (status IN ('Pendente', 'Aprovado', 'PendenteRecebimento', 'Recebido', 'Expirado', 'Divergente'));

ALTER TABLE pagamentos.pagamento
  ADD COLUMN liberado_por_conta uuid,          -- ref. lógica à conta de acesso (sem FK, R5)
  ADD COLUMN liberado_por_nome  varchar(120),
  ADD CONSTRAINT pagamento_divergente_tem_valor
    CHECK (status <> 'Divergente' OR (valor_recebido IS NOT NULL AND recebido_em IS NOT NULL)),
  ADD CONSTRAINT pagamento_liberacao_completa
    CHECK ((liberado_por_conta IS NULL) = (liberado_por_nome IS NULL));

-- A conferência periódica procura, em cada loja, só os Pix ainda pendentes.
CREATE INDEX pagamento_pix_pendente ON pagamentos.pagamento (tenant_id, criado_em)
  WHERE forma = 'Pix' AND status = 'Pendente';

ALTER TABLE pedidos.pedido
  ADD COLUMN cancelado_motivo     varchar(20) CHECK (cancelado_motivo IN ('PixExpirado')),
  ADD COLUMN cancelado_em         timestamptz,
  ADD COLUMN pix_divergente_valor numeric(10,2) CHECK (pix_divergente_valor >= 0),
  ADD COLUMN pix_divergente_em    timestamptz,
  ADD CONSTRAINT pedido_cancelamento_completo
    CHECK ((cancelado_motivo IS NULL) = (cancelado_em IS NULL)),
  ADD CONSTRAINT pedido_pix_divergente_completo
    CHECK ((pix_divergente_valor IS NULL) = (pix_divergente_em IS NULL));
