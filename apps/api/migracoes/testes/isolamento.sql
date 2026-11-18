\set A '''01990000-0000-7000-8000-00000000000a'''
\set B '''01990000-0000-7000-8000-00000000000b'''
\echo '== T0: uuidv7 existe'
SELECT uuidv7() IS NOT NULL AS uuidv7_ok;

\echo '== T1: cadastrar dois tenants (plataforma, sem RLS)'
SET ROLE mod_plataforma;
INSERT INTO plataforma.tenant (id, nome, documento, dominio) VALUES
  (:A, 'Forneria Guadalupe', '12345678000199', 'forneria.comanda.app'),
  (:B, 'Outra Pizzaria',     '98765432000199', 'outra.comanda.app');
RESET ROLE;

\echo '== T2: tenant A cria a sua loja'
BEGIN; SET LOCAL ROLE mod_pedidos; SELECT set_config('app.tenant_id', :A, true);
INSERT INTO pedidos.loja (tenant_id, nome) VALUES (:A, 'Forneria');
COMMIT;

\echo '== T3: tenant B NAO enxerga a loja de A (esperado: 0)'
BEGIN; SET LOCAL ROLE mod_pedidos; SELECT set_config('app.tenant_id', :B, true);
SELECT count(*) AS lojas_visiveis_para_b FROM pedidos.loja;
ROLLBACK;

\echo '== T4: tenant B tenta gravar linha com tenant A (esperado: ERRO de RLS)'
BEGIN; SET LOCAL ROLE mod_pedidos; SELECT set_config('app.tenant_id', :B, true);
INSERT INTO pedidos.loja (tenant_id, nome) VALUES (:A, 'Invasor');
ROLLBACK;

\echo '== T5: sem tenant definido, nada aparece (esperado: 0)'
BEGIN; SET LOCAL ROLE mod_pedidos;
SELECT count(*) AS lojas_sem_tenant FROM pedidos.loja;
ROLLBACK;

\echo '== T6: modulo pedidos tenta ler o schema cardapio (esperado: ERRO de permissao)'
BEGIN; SET LOCAL ROLE mod_pedidos; SELECT set_config('app.tenant_id', :A, true);
SELECT count(*) FROM cardapio.item_cardapio;
ROLLBACK;

\echo '== T7: tamanho com preco zero (esperado: ERRO de CHECK)'
BEGIN; SET LOCAL ROLE mod_cardapio; SELECT set_config('app.tenant_id', :A, true);
INSERT INTO cardapio.cardapio (id, tenant_id) VALUES ('01990000-0000-7000-8000-0000000000c1', :A);
INSERT INTO cardapio.opcao_customizacao (tenant_id, cardapio_id, nome, tipo, preco_adicional, faixa)
  VALUES (:A, '01990000-0000-7000-8000-0000000000c1', 'Media', 'Tamanho', 0, 'Tradicionais');
ROLLBACK;

\echo '== T8: mesmo tamanho em faixas diferentes (esperado: OK, 2 linhas)'
BEGIN; SET LOCAL ROLE mod_cardapio; SELECT set_config('app.tenant_id', :A, true);
INSERT INTO cardapio.cardapio (id, tenant_id) VALUES ('01990000-0000-7000-8000-0000000000c1', :A);
INSERT INTO cardapio.opcao_customizacao (tenant_id, cardapio_id, nome, tipo, preco_adicional, faixa) VALUES
  (:A, '01990000-0000-7000-8000-0000000000c1', 'Media', 'Tamanho', 46, 'Tradicionais'),
  (:A, '01990000-0000-7000-8000-0000000000c1', 'Media', 'Tamanho', 64, 'Especiais')
  RETURNING nome, faixa, preco_adicional;
ROLLBACK;

\echo '== T8b: mesmo tamanho na mesma faixa (esperado: ERRO de unicidade)'
BEGIN; SET LOCAL ROLE mod_cardapio; SELECT set_config('app.tenant_id', :A, true);
INSERT INTO cardapio.cardapio (id, tenant_id) VALUES ('01990000-0000-7000-8000-0000000000c1', :A);
INSERT INTO cardapio.opcao_customizacao (tenant_id, cardapio_id, nome, tipo, preco_adicional, faixa) VALUES
  (:A, '01990000-0000-7000-8000-0000000000c1', 'Media', 'Tamanho', 46, 'Tradicionais'),
  (:A, '01990000-0000-7000-8000-0000000000c1', 'Media', 'Tamanho', 50, 'Tradicionais');
ROLLBACK;

\echo '== T8c: CNPJ alfanumerico aceito pelo banco (esperado: OK)'
SET ROLE mod_plataforma;
INSERT INTO plataforma.tenant (nome, documento, dominio)
  VALUES ('Pizzaria Nova', '12ABC34501DE35', 'nova.comanda.app') RETURNING documento;
RESET ROLE;

\echo '== T9: pedido confirmado sem numero (esperado: ERRO de CHECK)'
BEGIN; SET LOCAL ROLE mod_pedidos; SELECT set_config('app.tenant_id', :A, true);
INSERT INTO pedidos.pedido (tenant_id, loja_id, status)
  SELECT :A, id, 'EmProducao' FROM pedidos.loja;
ROLLBACK;

\echo '== T10: duas etapas abertas na mesma comanda (esperado: ERRO de unicidade)'
BEGIN; SET LOCAL ROLE mod_cozinha; SELECT set_config('app.tenant_id', :A, true);
INSERT INTO cozinha.fila_producao (id, tenant_id, loja_id) VALUES ('01990000-0000-7000-8000-0000000000f1', :A, uuidv7());
INSERT INTO cozinha.comanda_producao (id, tenant_id, fila_id, pedido_id, numero, tipo, itens, tempo_estimado_min, posicao)
  VALUES ('01990000-0000-7000-8000-0000000000d1', :A, '01990000-0000-7000-8000-0000000000f1', uuidv7(), 1, 'Entrega', '[]', 40, 1);
INSERT INTO cozinha.etapa_producao (tenant_id, comanda_id, etapa, iniciada_em, tempo_previsto_min)
  VALUES (:A, '01990000-0000-7000-8000-0000000000d1', 'Preparando', now(), 15);
INSERT INTO cozinha.etapa_producao (tenant_id, comanda_id, etapa, iniciada_em, tempo_previsto_min)
  VALUES (:A, '01990000-0000-7000-8000-0000000000d1', 'NoForno', now(), 12);
ROLLBACK;

\echo '== T10b: comanda despachada sem estar pronta (esperado: ERRO de CHECK)'
BEGIN; SET LOCAL ROLE mod_cozinha; SELECT set_config('app.tenant_id', :A, true);
INSERT INTO cozinha.fila_producao (id, tenant_id, loja_id) VALUES ('01990000-0000-7000-8000-0000000000f1', :A, uuidv7());
INSERT INTO cozinha.comanda_producao (tenant_id, fila_id, pedido_id, numero, tipo, itens, tempo_estimado_min, posicao, despachada_em)
  VALUES (:A, '01990000-0000-7000-8000-0000000000f1', uuidv7(), 1, 'Retirada', '[]', 40, 1, now());
ROLLBACK;

\echo '== T11: distribuidor le outbox mas nao tabela de negocio (esperado: 0 e depois ERRO)'
BEGIN; SET LOCAL ROLE comanda_distribuidor;
SELECT count(*) AS outbox_pedidos FROM pedidos.outbox;
SELECT count(*) FROM pedidos.pedido;
ROLLBACK;

\echo '== T12: dono (comanda_migracao) tambem respeita RLS (esperado: 0)'
BEGIN; SET LOCAL ROLE comanda_migracao;
SELECT count(*) AS lojas_vistas_pelo_dono_sem_tenant FROM pedidos.loja;
ROLLBACK;

\echo '== Resumo de objetos'
SELECT table_schema, count(*) AS tabelas FROM information_schema.tables
 WHERE table_schema IN ('plataforma','cardapio','pedidos','pagamentos','cozinha','entregas')
 GROUP BY table_schema ORDER BY 1;
