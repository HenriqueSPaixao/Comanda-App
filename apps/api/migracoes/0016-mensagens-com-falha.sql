-- ---------------------------------------------------------------------
-- Antes do piloto — mensagens com falha (27/11/2026). O evento que esgota as 10 tentativas
-- fica parado na outbox; agora com o último erro, para o console do provedor mostrar o
-- motivo e mandar de novo depois de corrigir a causa. O distribuidor continua sem ver
-- nenhuma tabela de negócio.
DO $$
DECLARE
  s text;
BEGIN
  FOREACH s IN ARRAY ARRAY['plataforma', 'pedidos', 'pagamentos', 'cozinha', 'entregas'] LOOP
    EXECUTE format('ALTER TABLE %I.outbox ADD COLUMN ultimo_erro varchar(500)', s);
    EXECUTE format('GRANT UPDATE (ultimo_erro) ON %I.outbox TO comanda_distribuidor', s);
    EXECUTE format('CREATE INDEX ON %I.outbox (criado_em) WHERE publicado_em IS NULL AND tentativas >= 10', s);
  END LOOP;
END $$;
