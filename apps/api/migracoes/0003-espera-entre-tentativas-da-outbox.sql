-- Distribuidor de eventos (rodada 3): quando um assinante falha, o evento espera
-- antes da próxima tentativa (2 s, 4 s, 8 s… contados da tentativa anterior). Sem
-- isso, um evento antigo que falhasse seria repetido sem pausa até esgotar as
-- tentativas. O distribuidor continua sem ver nenhuma tabela de negócio.
DO $$
DECLARE
  s text;
BEGIN
  FOREACH s IN ARRAY ARRAY['plataforma', 'pedidos', 'pagamentos', 'cozinha', 'entregas'] LOOP
    EXECUTE format('ALTER TABLE %I.outbox ADD COLUMN proxima_tentativa_em timestamptz', s);
    EXECUTE format('GRANT UPDATE (proxima_tentativa_em) ON %I.outbox TO comanda_distribuidor', s);
  END LOOP;
END $$;
