# Esquema Físico do Banco de Dados — Ciclo 1 (Comanda / Forneria Guadalupe)

> Atividade 6 da fase Projetar, "Definir o esquema do banco de dados" (figura da p. 168 do Larman). Princípios do **Capítulo 38 (Larman, 1ª ed.)**: Frameworks, Padrões e Persistência. Cobre o item **2.7** (nível C4: esquema operacional do banco, com tabelas, tipos e tamanhos) do [Plano de Artefatos](04-plano-de-artefatos.md).
> Entradas: [MER lógico e dicionário](11-mer-dicionario-dados.md), [classes de projeto](17-classes-de-projeto.md) e [decisões de arquitetura](18-arquitetura-camadas-implantacao.md) (DA-05).
> **O esquema é executável:** [apps/api/migracoes/0001-esquema-ciclo1.sql](../apps/api/migracoes/0001-esquema-ciclo1.sql), validado num PostgreSQL 18.7 com [apps/api/migracoes/testes/isolamento.sql](../apps/api/migracoes/testes/isolamento.sql) (§8).

## 1. O que o cap. 38 pede e como o Comanda atende

| Seção do livro | Princípio | No Comanda |
|---|---|---|
| §38.8 Representando objetos como tabelas | Uma tabela por classe persistente; atributos de tipo simples viram colunas | Uma tabela por classe de domínio (§3). Objetos de valor que só servem de cópia viram colunas ou `jsonb` na tabela dona |
| §38.9 Identificador de objeto (OID) | Cada objeto tem um identificador único, de preferência um UUID, que é a chave da tabela | **UUID v7** em toda tabela (DF-02) |
| §38.10 *Database Broker* | Um intermediário materializa (linha → objeto) e desmaterializa (objeto → linha), para o domínio não conhecer o banco | Os **repositórios** dos diagramas (`RepositorioDePedidos`…), na camada `infra` |
| §38.16 Relacionamentos em tabelas | Chave estrangeira com o OID (1:1, 1:N) ou tabela associativa (N:M) | Chave estrangeira **dentro** do schema; tabelas associativas `item_opcao` e `linha_opcao`; **entre** schemas, só a coluna uuid, sem chave estrangeira (DF-04) |
| §38.17 Instanciação de objetos complexos | Decidir até que profundidade materializar | O repositório carrega o **agregado inteiro** (ex.: pedido + linhas + opções); nada além dele (§6) |
| §38.18 Operações de transação | *Commit* e *rollback*; só grava o que mudou | A transação é aberta e fechada pelo controlador (a Fachada); a biblioteca de persistência controla o que mudou (§6) |
| §38.21 Problemas não resolvidos | Acesso de vários usuários ao mesmo tempo, segurança do acesso ao banco | Bloqueio otimista (`versao`), numeração atômica, um papel de banco por módulo e isolamento por tenant (DF-07, DF-09) |

## 2. Decisões do esquema físico

| # | Decisão | Motivo |
|---|---|---|
| **DF-01** | **PostgreSQL 18**, com um schema por módulo (`plataforma`, `cardapio`, `pedidos`, `pagamentos`, `cozinha`, `entregas`) e um schema `comum` só com funções | DA-05 do [18](18-arquitetura-camadas-implantacao.md). Mover um módulo para outro banco é mover o schema. |
| **DF-02** | Chave primária **`uuid` versão 7**, gerada pela aplicação ao criar o objeto, com `DEFAULT uuidv7()` como reserva. O MER lógico usava `INT`. | É o OID do §38.9: único entre módulos e entre bancos, então separar serviços não exige trocar ids. O objeto tem id antes de ser salvo, e os eventos já podem citá-lo. A versão 7 cresce com o tempo, o que mantém os índices compactos. |
| **DF-03** | **`tenant_id` em toda tabela de negócio** e *row-level security* (RLS) com a política `tenant_id = comum.tenant_atual()` | Decisão que o MER deixou para o físico (§2 do [11](11-mer-dicionario-dados.md)). O banco garante o isolamento entre restaurantes (RF-38), mesmo que um repositório esqueça um filtro. |
| **DF-04** | Referência entre schemas = **coluna `uuid` sem chave estrangeira** (ex.: `linha_item.item_id`, `pedido.pagamento_id`) | Regra R5 do [18](18-arquitetura-camadas-implantacao.md). A consistência entre módulos vem dos eventos, não do banco. |
| **DF-05** | Domínios como **`varchar` + `CHECK`**, não como `ENUM` do PostgreSQL | Acrescentar um valor (ex.: `PixManual` no Ciclo 2) é trocar um `CHECK`, sem recriar tipo. |
| **DF-06** | **Cópias congeladas e instantâneos** aceitos de propósito: preço e nome na linha do pedido, itens da comanda em `jsonb`, resumo do pedido na entrega | Cada módulo tem o que precisa sem consultar outro (R1). Os valores congelados preservam o histórico (§9.9 e §11 do Larman). |
| **DF-07** | **Bloqueio otimista** (coluna `versao`) nos agregados que duas telas podem alterar juntas: `cardapio`, `loja`, `pedido`, `pagamento`, `fila_producao`, `entrega`. **Número do pedido** por `UPDATE` atômico na `loja`. | O §38.21 deixa "acesso multiusuário" em aberto. Quem grava com versão velha recebe erro e repete a operação. Dois pedidos confirmados ao mesmo tempo não recebem o mesmo número. |
| **DF-08** | **Outbox** em cada schema que publica eventos; **inbox** em cada schema que assina | A outbox é gravada na mesma transação da mudança (pendência do [16 §9](16-diagramas-colaboracao.md)). A inbox impede que um evento repetido seja processado duas vezes. |
| **DF-09** | **Papéis do banco:** `comanda_migracao` (dono dos objetos), um `mod_…` por módulo e `comanda_distribuidor`. **Nenhuma senha no arquivo.** | Cada módulo só tem permissão no próprio schema. O distribuidor só lê e marca as outbox. As senhas entram no provisionamento, por variável de ambiente (regra de segredos do repositório). |
| **DF-10** | Datas e horas em `timestamptz`; o "dia" da numeração do pedido no fuso **America/Sao_Paulo**; dinheiro em `numeric(10,2)` | Um pedido das 23h50 não pode cair no dia seguinte por causa do UTC. Dinheiro sem arredondamento de ponto flutuante. |

## 3. Classes de projeto × tabelas (§38.8)

| Módulo (schema) | Classe de projeto | Tabela | Observação |
|---|---|---|---|
| plataforma | Tenant | `tenant` | Sem RLS: é ela que resolve o tenant pelo domínio; só o papel da plataforma acessa |
| | ContaDeAcesso | `conta_acesso` | Guarda só o hash da senha |
| cardapio | Cardapio | `cardapio` | Um por tenant no Ciclo 1; `regra_meio_a_meio` |
| | CategoriaDeCardapio | `categoria` | |
| | ItemDeCardapio | `item_cardapio` | `preco` = preço "a partir de"; `admite_meio_a_meio` |
| | OpcaoDeCustomizacao | `opcao_customizacao` | Catálogo (*Cataloga*); `faixa` agrupa os tamanhos; único por tipo + faixa + nome; tamanho com preço > 0 (CHECK) |
| | *Admite* (associação) | `item_opcao` | Tabela associativa (§38.16) |
| pedidos | Loja | `loja` | Contador do número do dia |
| | ZonaDeEntrega | `zona_entrega` | |
| | Cliente | `cliente` | Reconhecido pelo telefone, único por tenant |
| | EnderecoDeEntrega | `endereco_entrega` | |
| | Pedido | `pedido` | `CHECK`s garantem o estado do CO-02 fora da montagem |
| | LinhaDeItem | `linha_item` | `item_id` sem FK + cópia de nome e preço; no meio a meio, `segundo_sabor_id` e `nome_segundo_sabor` |
| | OpcaoAplicada (`«dado»`) + *Aplica* | `linha_opcao` | Cópia congelada do nome e do preço cobrado |
| pagamentos | Pagamento | `pagamento` | `id_transacao_externa` único: base da idempotência do webhook |
| | — (registro técnico) | `webhook_recebido` | Todo webhook, válido ou não (exceção do CO-03) |
| cozinha | FilaDeProducao | `fila_producao` | Uma por loja; `tempos_previstos` em `jsonb` |
| | ComandaDeProducao | `comanda_producao` | `pedido_id` único (evento repetido não duplica); `posicao` única por fila; `despachada_em` só em comanda pronta (CHECK) |
| | EtapaDeProducao | `etapa_producao` | No máximo uma aberta por comanda (índice parcial) |
| entregas | Entregador | `entregador` | Telefone único por tenant |
| | Entrega | `entrega` | Cópia do resumo do pedido; `token_hash` único |
| | BaixaDePagamento | `baixa_pagamento` | `pagamento_id` sem FK |
| todos | eventos | `outbox`, `inbox` | DF-08 |

## 4. Tipos e tamanhos

| Tipo lógico (MER e glossário) | Tipo físico | Restrição |
|---|---|---|
| Identificador | `uuid` (v7) | PK |
| Texto curto (nome, bairro…) | `varchar(n)`, com `n` do dicionário do [11](11-mer-dicionario-dados.md) | |
| Quantia | `numeric(10,2)` | `CHECK (>= 0)` ou `(> 0)` conforme o caso |
| Telefone | `varchar(13)` | `CHECK (telefone ~ '^[0-9]{12,13}$')` |
| Documento | `varchar(14)` | `CHECK` de 11 ou 14 dígitos |
| Data/Hora | `timestamptz` | |
| Data (dia do número) | `date` | |
| Booleano | `boolean` | |
| Domínios (status, tipo, forma…) | `varchar` | `CHECK (… IN (…))` (DF-05) |
| Instantâneos e configuração | `jsonb` | Só onde o dado é cópia ou configuração, nunca para dado que se consulta por campo |
| Hash do token | `char(64)` | SHA-256 em hexadecimal |

## 5. Diagrama do esquema físico

![Esquema físico do Ciclo 1](diagramas/BD-01-esquema-fisico.png)

Totais: 31 tabelas em 6 schemas, contando as `outbox` e `inbox`.

## 6. Repositórios: materialização e transação (§38.10–§38.18)

O livro projeta o próprio framework de persistência. Hoje uma biblioteca faz esse papel; o desenho do Comanda define o que ela precisa garantir:

1. **Um repositório por raiz de agregado** (o *Database Broker* de cada classe): `RepositorioDePedidos`, `RepositorioDeCardapios`… O domínio não conhece SQL.
2. **Materialização do agregado inteiro** (§38.17). `obter(idPedido)` traz o pedido com linhas, opções, cliente e endereço. `obter()` do cardápio traz categorias, itens e o catálogo de opções; um cardápio de pizzaria tem dezenas de itens, então carregar tudo é barato. Um agregado nunca carrega objetos de outro módulo.
3. **Uma transação por operação do sistema** (§38.18):
   - abre com `SET LOCAL app.tenant_id = '<tenant da requisição>'`, que é o que liga o RLS;
   - grava só o que mudou e confere a `versao` (DF-07);
   - grava os eventos na `outbox` na mesma transação (DF-08);
   - faz *commit* ao fim da operação; qualquer exceção faz *rollback* e nada fica pela metade.
4. **Webhook do Pix.** O webhook chega sem o domínio do restaurante. Por isso a URL de notificação de cada cobrança leva o id do tenant (`…/webhooks/pix/{tenantId}`). O módulo Pagamentos abre a transação com esse tenant e só então procura a transação.
5. **Distribuidor de eventos.** Lê as `outbox` com o papel `comanda_distribuidor` e entrega cada evento ao assinante. O assinante abre a sua transação com o `tenant_id` do evento e registra o evento na sua `inbox`.

## 7. Diferenças em relação ao MER lógico ([11](11-mer-dicionario-dados.md))

| No MER lógico | No esquema físico | Por quê |
|---|---|---|
| PK `INT` | PK `uuid` v7 | DF-02 (OID do §38.9) |
| Isolamento "via cadeia de FKs até LOJA" | `tenant_id` em toda tabela + RLS | DF-03 |
| FKs entre todas as entidades | FKs só dentro do schema; entre schemas, uuid sem FK | DF-04 |
| `COMBO`, `COMBO_ITEM` | Fora do Ciclo 1 | Combos não entram na versão 1 do UC09 |
| `GATEWAY_PAGAMENTO` (tabela) | Coluna `pagamento.gateway` | Um gateway só no Ciclo 1; é dado do adaptador, não entidade |
| `LINHA_CUSTOMIZACAO` com FK para a opção | `linha_opcao` com cópia de nome e preço, sem FK | DF-04 e DF-06 |
| `LINHA_ITEM.segundo_sabor_id` FK | `linha_item.segundo_sabor_id` sem FK + `nome_segundo_sabor` | DF-04 e DF-06 |
| `ETAPA_PRODUCAO.pedido_id` | `etapa_producao.comanda_id` | As etapas pertencem à comanda da Cozinha ([17 §4](17-classes-de-projeto.md)) |
| Etapa `Pronto` como valor de etapa | Etapas só `Preparando` e `NoForno`; "pronto" é estado da comanda | Desenho do DC-21 (CO-05: o último avanço não cria etapa) |
| `PEDIDO.data_hora_criacao` | `criado_em` (início da montagem) + `confirmado_em` (o "dataHoraCriacao" do CO-02) + `data_numero` | O pedido existe em montagem antes de ser confirmado |
| `ENTREGA` só com dados da entrega | + cópia do resumo do pedido | DF-06 |
| — | `fila_producao`, `comanda_producao`, `webhook_recebido`, `outbox`, `inbox` | Classes e mecanismos do projeto ([17](17-classes-de-projeto.md), [18](18-arquitetura-camadas-implantacao.md)) |

## 8. Validação

O esquema foi aplicado num PostgreSQL 18.7 (container descartável) e testado com [apps/api/migracoes/testes/isolamento.sql](../apps/api/migracoes/testes/isolamento.sql). Resultado em 16/11/2026, repetido depois da revisão da construção (meio a meio como 2º item, faixa de tamanho, CNPJ alfanumérico):

| Teste | Esperado | Resultado |
|---|---|---|
| T0 `uuidv7()` disponível | sim | ✅ |
| T3 tenant B lista as lojas | 0 (não vê a loja do A) | ✅ 0 |
| T4 tenant B grava linha com o tenant A | erro de RLS | ✅ "violates row-level security policy" |
| T5 consulta sem tenant definido | 0 | ✅ 0 |
| T6 módulo Pedidos lê o schema `cardapio` | erro de permissão | ✅ "permission denied for schema cardapio" |
| T7 tamanho com preço zero | erro de CHECK | ✅ |
| T8 o mesmo tamanho ("Média") em duas faixas | aceito | ✅ |
| T8b o mesmo tamanho duas vezes na mesma faixa | erro de unicidade | ✅ |
| T8c CNPJ alfanumérico (`12ABC34501DE35`) | aceito | ✅ |
| T9 pedido em produção sem número | erro de CHECK | ✅ |
| T10 duas etapas abertas na mesma comanda | erro de unicidade | ✅ |
| T10b comanda despachada sem estar pronta | erro de CHECK | ✅ |
| T11 distribuidor lê a outbox e depois o pedido | 0, depois erro | ✅ |
| T12 dono das tabelas sem tenant definido | 0 (o RLS vale até para o dono) | ✅ 0 |

Para repetir: suba um `postgres:18`, aplique o esquema como superusuário e rode o script de testes com `psql`.

## 9. Pendências e próximo passo

| Pendência | Onde resolver |
|---|---|
| **Biblioteca de persistência** que implemente o §6: repositórios com mapeamento manual sobre um *query builder* tipado (ex.: Kysely) ou um ORM com unidade de trabalho (ex.: MikroORM) | início da fase Construir (cap. 23) |
| Ferramenta de migrações. Este arquivo vira a migração 0001 | início da fase Construir |
| Índices extras conforme as consultas reais (medir antes de criar) | durante o Ciclo 1 |
| Ciclo 2: `PixManual` e `AguardandoConferencia` nos `CHECK`s, reordenação da fila (`posicao` já é adiável), usuários e permissões da loja (RF-74) | plano do Ciclo 2 |
| Retenção e anonimização de dados de clientes (LGPD) | antes do piloto |

O próximo passo é a **fase Construir**: cap. 23 (mapear o projeto para o código) e cap. 24 (a solução programada). É onde o código do Comanda começa.

> Fontes: [apps/api/migracoes/0001-esquema-ciclo1.sql](../apps/api/migracoes/0001-esquema-ciclo1.sql), [apps/api/migracoes/testes/isolamento.sql](../apps/api/migracoes/testes/isolamento.sql) e [diagramas/src/BD-01-esquema-fisico.puml](diagramas/src/BD-01-esquema-fisico.puml).
