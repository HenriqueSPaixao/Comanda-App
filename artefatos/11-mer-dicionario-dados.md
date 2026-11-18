# MER (Entidade-Relacionamento) + Modelo Lógico + Dicionário de Dados — Ciclo 1 (Comanda / Forneria Guadalupe)

> Itens **1.5 (MER)** e **1.7d (Dicionário de Dados)** do [Plano de Artefatos](04-plano-de-artefatos.md), derivados do [Modelo Conceitual](10-modelo-conceitual.md) (Larman caps. 9–11).
> O modelo de dados é apresentado em **dois níveis**, na ordem clássica:
> 1. **MER conceitual — notação Chen (§1):** **Entidade** = retângulo · **Atributo** = elipse · **Relacionamento** = losango · **cardinalidade** nas linhas. É a visão "mapa mental" do domínio.
> 2. **Modelo lógico relacional (§3):** o MER traduzido em tabelas com **PK/FK/UK** e **entidades associativas** (notação pé-de-galinha). É a base do **esquema físico** (item 2.7, cap. 38).
>
> O **Dicionário de Dados (§4)** detalha cada atributo do nível lógico.

## 1. MER conceitual — notação Chen (mapa mental)

Notação de Peter Chen, exatamente como pede a definição de MER:

| Elemento | Símbolo | No diagrama |
|---|---|---|
| **Entidade** | retângulo | caixa azul |
| **Atributo** | elipse | forma arredondada ligada à entidade |
| **Relacionamento** | losango | forma âmbar entre entidades |
| **Cardinalidade** | número na linha | `1`, `N`, `M`, `0..1`, `1..N`, `2..N` |

Convenções adicionais (também parte da notação Chen):

- **Elipse em vermelho** = atributo **identificador** (chave; sublinhado no Chen tradicional).
- **Elipse tracejada** = atributo **derivado** (`/subtotal`, `/total`, `/estourou_sla`) — calculado, **não** armazenado.
- **Elipse ligada ao losango** = atributo **do relacionamento** (ex.: `quantidade` em *Composto-de*, `preco_cobrado` em *Aplica*).
- Associações **N:M** aparecem aqui como **um único losango**. As tabelas associativas (`COMBO_ITEM`, `ITEM_OPCAO`, `LINHA_CUSTOMIZACAO`) **não existem no MER conceitual** — só surgem na tradução para o modelo lógico (§2–§3).
- Cardinalidade em leitura "olhar-através" (UML), idêntica ao [Modelo Conceitual](10-modelo-conceitual.md): o número ao lado de cada entidade diz quantas instâncias **dela** participam do relacionamento.
- Caixas **cinza** (`:::ext`) são entidades de **outro subdomínio**, repetidas apenas como referência.

> Para legibilidade com ~18 entidades, o DER está **fatiado por subdomínio** (cada bloco é um mapa mental autocontido). A **§1.6** traz a visão integrada em nível de relacionamentos.

### 1.1 Estrutura — Tenant, Loja e Zona de Entrega

```mermaid
flowchart LR
  TENANT[TENANT]
  LOJA[LOJA]
  ZONA[ZONA_ENTREGA]
  OPERA{Opera}
  DEFINE{Define}

  T1([id]):::pk
  T2([nome])
  T3([documento])
  T4([dominio])
  T5([status])
  T6([data_cadastro])
  L1([id]):::pk
  L2([nome])
  L3([telefone])
  L4([pedido_minimo])
  L5([tempo_preparo_padrao_min])
  L6([horario_funcionamento])
  L7([ultimo_numero_dia])
  L8([data_ultimo_numero])
  Z1([id]):::pk
  Z2([nome])
  Z3([taxa])

  TENANT --- T1 & T2 & T3 & T4 & T5 & T6
  LOJA --- L1 & L2 & L3 & L4 & L5 & L6 & L7 & L8
  ZONA --- Z1 & Z2 & Z3

  TENANT ---|1| OPERA
  OPERA ---|1| LOJA
  LOJA ---|1| DEFINE
  DEFINE ---|N| ZONA

  class TENANT,LOJA,ZONA ent
  class OPERA,DEFINE rel
  classDef ent fill:#dbeafe,stroke:#1e3a5f,color:#111;
  classDef rel fill:#fde68a,stroke:#7a5b00,color:#111;
  classDef pk fill:#fca5a5,stroke:#333,stroke-width:2px,color:#111;
```

### 1.2 Cardápio

`Composto-de` carrega o atributo de relacionamento `quantidade`; `Admite` e `Composto-de` são **N:M** (um único losango cada). `Cataloga` (revisão de 14/11) liga o cardápio ao seu catálogo de opções: tamanhos, bordas, sabores do meio a meio e extras.

```mermaid
flowchart TB
  LOJA[LOJA]:::ext
  CARDAPIO[CARDAPIO]
  CATEGORIA[CATEGORIA]
  ITEM[ITEM_CARDAPIO]
  COMBO[COMBO]
  OPCAO[OPCAO_CUSTOMIZACAO]

  PUBLICA{Publica}
  ORGANIZA{Organiza-se-em}
  AGRUPA{Agrupa}
  OFERECE{Oferece}
  COMPOE{Composto-de}
  ADMITE{Admite}
  CATALOGA{Cataloga}

  CA1([id]):::pk
  CA2([regra_meio_a_meio])
  CT1([id]):::pk
  CT2([nome])
  CT3([ordem_exibicao])
  IT1([id]):::pk
  IT2([nome])
  IT3([descricao])
  IT4([preco])
  IT5([foto_url])
  IT6([disponivel])
  IT7([admite_meio_a_meio])
  CO1([id]):::pk
  CO2([nome])
  CO3([preco_promocional])
  OP1([id]):::pk
  OP2([nome])
  OP3([tipo])
  OP4([preco_adicional])
  OP5([faixa])
  QTD([quantidade]):::relattr

  CARDAPIO --- CA1 & CA2
  CATEGORIA --- CT1 & CT2 & CT3
  ITEM --- IT1 & IT2 & IT3 & IT4 & IT5 & IT6 & IT7
  COMBO --- CO1 & CO2 & CO3
  OPCAO --- OP1 & OP2 & OP3 & OP4 & OP5
  COMPOE --- QTD

  LOJA ---|1| PUBLICA
  PUBLICA ---|1| CARDAPIO
  CARDAPIO ---|1| ORGANIZA
  ORGANIZA ---|N| CATEGORIA
  CATEGORIA ---|1| AGRUPA
  AGRUPA ---|N| ITEM
  CARDAPIO ---|1| OFERECE
  OFERECE ---|N| COMBO
  COMBO ---|N| COMPOE
  COMPOE ---|2..N| ITEM
  ITEM ---|N| ADMITE
  ADMITE ---|M| OPCAO
  CARDAPIO ---|1| CATALOGA
  CATALOGA ---|N| OPCAO

  class CARDAPIO,CATEGORIA,ITEM,COMBO,OPCAO ent
  class PUBLICA,ORGANIZA,AGRUPA,OFERECE,COMPOE,ADMITE,CATALOGA rel
  classDef ent fill:#dbeafe,stroke:#1e3a5f,color:#111;
  classDef rel fill:#fde68a,stroke:#7a5b00,color:#111;
  classDef pk fill:#fca5a5,stroke:#333,stroke-width:2px,color:#111;
  classDef relattr fill:#fff7ed,stroke:#b45309,stroke-dasharray:2 2,color:#111;
  classDef ext fill:#e5e7eb,stroke:#9ca3af,color:#555;
```

### 1.3 Pedido, Cliente e Endereço

`Aplica` (N:M) carrega o atributo de relacionamento `preco_cobrado`; `Combina-com` liga a linha ao 2º sabor do meio a meio (revisão de 16/11); `/subtotal` e `/total` são derivados (elipses tracejadas).

```mermaid
flowchart TB
  LOJA[LOJA]:::ext
  CLIENTE[CLIENTE]
  ENDERECO[ENDERECO_ENTREGA]
  PEDIDO[PEDIDO]
  LINHA[LINHA_ITEM]
  ITEM[ITEM_CARDAPIO]:::ext
  OPCAO[OPCAO_CUSTOMIZACAO]:::ext
  ZONA[ZONA_ENTREGA]:::ext

  RECEBE{Recebe}
  FAZ{Faz}
  POSSUI{Possui}
  SITUA{Situa-se-em}
  ENTREGUE{Entregue-em}
  CONTEM{Contem}
  REGISTRAV{Registra-venda-de}
  COMBINA{Combina-com}
  APLICA{Aplica}

  CL1([id]):::pk
  CL2([nome])
  CL3([telefone])
  EN1([id]):::pk
  EN2([logradouro])
  EN3([numero])
  EN4([complemento])
  EN5([bairro])
  EN6([referencia])
  PE1([id]):::pk
  PE2([numero])
  PE3([data_hora_criacao])
  PE4([tipo])
  PE5([status])
  PE6([tempo_estimado_min])
  PE7([taxa_entrega])
  PE8([observacao])
  PE11([forma_pagamento])
  PE12([troco_para])
  PE9(["/subtotal"]):::deriv
  PE10(["/total"]):::deriv
  LI1([id]):::pk
  LI2([quantidade])
  LI3([preco_unitario])
  LI4([observacao])
  PCOB([preco_cobrado]):::relattr

  CLIENTE --- CL1 & CL2 & CL3
  ENDERECO --- EN1 & EN2 & EN3 & EN4 & EN5 & EN6
  PEDIDO --- PE1 & PE2 & PE3 & PE4 & PE5 & PE6 & PE7 & PE8 & PE11 & PE12 & PE9 & PE10
  LINHA --- LI1 & LI2 & LI3 & LI4
  APLICA --- PCOB

  LOJA ---|1| RECEBE
  RECEBE ---|N| PEDIDO
  CLIENTE ---|1| FAZ
  FAZ ---|N| PEDIDO
  CLIENTE ---|1| POSSUI
  POSSUI ---|N| ENDERECO
  ENDERECO ---|N| SITUA
  SITUA ---|1| ZONA
  PEDIDO ---|N| ENTREGUE
  ENTREGUE ---|0..1| ENDERECO
  PEDIDO ---|1| CONTEM
  CONTEM ---|1..N| LINHA
  LINHA ---|N| REGISTRAV
  REGISTRAV ---|1| ITEM
  LINHA ---|N| COMBINA
  COMBINA ---|0..1| ITEM
  LINHA ---|N| APLICA
  APLICA ---|M| OPCAO

  class CLIENTE,ENDERECO,PEDIDO,LINHA ent
  class RECEBE,FAZ,POSSUI,SITUA,ENTREGUE,CONTEM,REGISTRAV,COMBINA,APLICA rel
  classDef ent fill:#dbeafe,stroke:#1e3a5f,color:#111;
  classDef rel fill:#fde68a,stroke:#7a5b00,color:#111;
  classDef pk fill:#fca5a5,stroke:#333,stroke-width:2px,color:#111;
  classDef deriv fill:#ffffff,stroke:#777,stroke-dasharray:4 3,color:#111;
  classDef relattr fill:#fff7ed,stroke:#b45309,stroke-dasharray:2 2,color:#111;
  classDef ext fill:#e5e7eb,stroke:#9ca3af,color:#555;
```

### 1.4 Pagamento

```mermaid
flowchart LR
  PEDIDO[PEDIDO]:::ext
  PAGAMENTO[PAGAMENTO]
  GATEWAY[GATEWAY_PAGAMENTO]

  PAGO{Pago-por}
  PROC{Processado-por}

  PG1([id]):::pk
  PG2([forma])
  PG3([valor])
  PG4([status])
  PG5([troco_para])
  PG6([id_transacao_externa])
  GW1([id]):::pk
  GW2([nome])

  PAGAMENTO --- PG1 & PG2 & PG3 & PG4 & PG5 & PG6
  GATEWAY --- GW1 & GW2

  PEDIDO ---|1| PAGO
  PAGO ---|0..1| PAGAMENTO
  PAGAMENTO ---|N| PROC
  PROC ---|0..1| GATEWAY

  class PAGAMENTO,GATEWAY ent
  class PAGO,PROC rel
  classDef ent fill:#dbeafe,stroke:#1e3a5f,color:#111;
  classDef rel fill:#fde68a,stroke:#7a5b00,color:#111;
  classDef pk fill:#fca5a5,stroke:#333,stroke-width:2px,color:#111;
  classDef ext fill:#e5e7eb,stroke:#9ca3af,color:#555;
```

### 1.5 Produção e Entrega

`/estourou_sla` é derivado (elipse tracejada).

```mermaid
flowchart TB
  PEDIDO[PEDIDO]:::ext
  ETAPA[ETAPA_PRODUCAO]
  ENTREGA[ENTREGA]
  ENTREGADOR[ENTREGADOR]
  BAIXA[BAIXA_PAGAMENTO]
  PAGAMENTO[PAGAMENTO]:::ext

  AVANCA{Avanca-por}
  CUMPRIDO{Cumprido-por}
  CONDUZIDA{Conduzida-por}
  REGB{Registra}
  DABAIXA{Da-baixa-em}

  ET1([id]):::pk
  ET2([etapa])
  ET3([iniciada_em])
  ET4([concluida_em])
  ET5([tempo_previsto_min])
  ET6(["/estourou_sla"]):::deriv
  EG1([id]):::pk
  EG7([enviada_em])
  EG8([token_hash])
  EG2([saiu_em])
  EG3([entregue_em])
  EG4([resultado])
  EG5([motivo_insucesso])
  EG6([link_rota])
  ER1([id]):::pk
  ER2([nome])
  ER3([telefone])
  BX1([id]):::pk
  BX2([tipo_baixa])
  BX3([valor_recebido])
  BX4([troco])
  BX5([data_hora])

  ETAPA --- ET1 & ET2 & ET3 & ET4 & ET5 & ET6
  ENTREGA --- EG1 & EG7 & EG8 & EG2 & EG3 & EG4 & EG5 & EG6
  ENTREGADOR --- ER1 & ER2 & ER3
  BAIXA --- BX1 & BX2 & BX3 & BX4 & BX5

  PEDIDO ---|1| AVANCA
  AVANCA ---|N| ETAPA
  PEDIDO ---|1| CUMPRIDO
  CUMPRIDO ---|0..1| ENTREGA
  ENTREGA ---|N| CONDUZIDA
  CONDUZIDA ---|1| ENTREGADOR
  ENTREGA ---|1| REGB
  REGB ---|0..1| BAIXA
  BAIXA ---|0..1| DABAIXA
  DABAIXA ---|1| PAGAMENTO

  class ETAPA,ENTREGA,ENTREGADOR,BAIXA ent
  class AVANCA,CUMPRIDO,CONDUZIDA,REGB,DABAIXA rel
  classDef ent fill:#dbeafe,stroke:#1e3a5f,color:#111;
  classDef rel fill:#fde68a,stroke:#7a5b00,color:#111;
  classDef pk fill:#fca5a5,stroke:#333,stroke-width:2px,color:#111;
  classDef deriv fill:#ffffff,stroke:#777,stroke-dasharray:4 3,color:#111;
  classDef ext fill:#e5e7eb,stroke:#9ca3af,color:#555;
```

### 1.6 Visão integrada (nível de relacionamentos)

Todas as 18 entidades e os 25 relacionamentos, sem as elipses de atributo (que ficam nos mapas §1.1–§1.5).

```mermaid
flowchart LR
  TENANT[TENANT]
  LOJA[LOJA]
  ZONA[ZONA_ENTREGA]
  CARDAPIO[CARDAPIO]
  CATEGORIA[CATEGORIA]
  ITEM[ITEM_CARDAPIO]
  COMBO[COMBO]
  OPCAO[OPCAO_CUSTOMIZACAO]
  CLIENTE[CLIENTE]
  ENDERECO[ENDERECO_ENTREGA]
  PEDIDO[PEDIDO]
  LINHA[LINHA_ITEM]
  PAGAMENTO[PAGAMENTO]
  GATEWAY[GATEWAY_PAGAMENTO]
  ETAPA[ETAPA_PRODUCAO]
  ENTREGA[ENTREGA]
  ENTREGADOR[ENTREGADOR]
  BAIXA[BAIXA_PAGAMENTO]

  R1{Opera}
  R2{Define}
  R3{Publica}
  R4{Recebe}
  R5{Organiza-se-em}
  R6{Agrupa}
  R7{Oferece}
  R8{Composto-de}
  R9{Admite}
  R10{Faz}
  R11{Possui}
  R12{Contem}
  R13{Registra-venda-de}
  R14{Aplica}
  R15{Entregue-em}
  R16{Situa-se-em}
  R17{Pago-por}
  R18{Processado-por}
  R19{Avanca-por}
  R20{Cumprido-por}
  R21{Conduzida-por}
  R22{Registra}
  R23{Da-baixa-em}
  R24{Cataloga}
  R25{Combina-com}

  TENANT ---|1| R1
  R1 ---|1| LOJA
  LOJA ---|1| R2
  R2 ---|N| ZONA
  LOJA ---|1| R3
  R3 ---|1| CARDAPIO
  LOJA ---|1| R4
  R4 ---|N| PEDIDO
  CARDAPIO ---|1| R5
  R5 ---|N| CATEGORIA
  CATEGORIA ---|1| R6
  R6 ---|N| ITEM
  CARDAPIO ---|1| R7
  R7 ---|N| COMBO
  COMBO ---|N| R8
  R8 ---|2..N| ITEM
  ITEM ---|N| R9
  R9 ---|M| OPCAO
  CLIENTE ---|1| R10
  R10 ---|N| PEDIDO
  CLIENTE ---|1| R11
  R11 ---|N| ENDERECO
  PEDIDO ---|1| R12
  R12 ---|1..N| LINHA
  LINHA ---|N| R13
  R13 ---|1| ITEM
  LINHA ---|N| R14
  R14 ---|M| OPCAO
  PEDIDO ---|N| R15
  R15 ---|0..1| ENDERECO
  ENDERECO ---|N| R16
  R16 ---|1| ZONA
  PEDIDO ---|1| R17
  R17 ---|0..1| PAGAMENTO
  PAGAMENTO ---|N| R18
  R18 ---|0..1| GATEWAY
  PEDIDO ---|1| R19
  R19 ---|N| ETAPA
  PEDIDO ---|1| R20
  R20 ---|0..1| ENTREGA
  ENTREGA ---|N| R21
  R21 ---|1| ENTREGADOR
  ENTREGA ---|1| R22
  R22 ---|0..1| BAIXA
  BAIXA ---|0..1| R23
  R23 ---|1| PAGAMENTO
  CARDAPIO ---|1| R24
  R24 ---|N| OPCAO
  LINHA ---|N| R25
  R25 ---|0..1| ITEM

  class TENANT,LOJA,ZONA,CARDAPIO,CATEGORIA,ITEM,COMBO,OPCAO,CLIENTE,ENDERECO,PEDIDO,LINHA,PAGAMENTO,GATEWAY,ETAPA,ENTREGA,ENTREGADOR,BAIXA ent
  class R1,R2,R3,R4,R5,R6,R7,R8,R9,R10,R11,R12,R13,R14,R15,R16,R17,R18,R19,R20,R21,R22,R23,R24,R25 rel
  classDef ent fill:#dbeafe,stroke:#1e3a5f,color:#111;
  classDef rel fill:#fde68a,stroke:#7a5b00,color:#111;
```

## 2. Do MER ao modelo lógico — regras de derivação

| Modelo Conceitual | MER |
|---|---|
| Conceito | Entidade (PK sintética `id`) |
| Associação 1—\* | FK no lado \* |
| Associação 1—0..1 / 1—1 | FK com restrição de unicidade (UK) no lado dependente |
| Combo \*—\* ItemDeCardapio | Entidade associativa **COMBO_ITEM** |
| ItemDeCardapio \*—\* OpcaoDeCustomizacao | Entidade associativa **ITEM_OPCAO** |
| LinhaDeItem \*—\* OpcaoDeCustomizacao | Entidade associativa **LINHA_CUSTOMIZACAO** (com `preco_cobrado` congelado) |
| `/subtotal`, `/total`, `/estourouSLA` | Derivados — calculados, não persistidos |
| Isolamento multi-tenant (RF-38/39) | Toda entidade alcança **TENANT** via cadeia de FKs (LOJA); a decisão de **desnormalizar `tenant_id`** em todas as tabelas (row-level security) fica para o esquema físico |

## 3. Modelo lógico relacional (notação pé-de-galinha)

> Tradução do MER (§1) para tabelas, seguindo as regras da §2: cada entidade vira tabela com **PK sintética**; **1:N** vira **FK** no lado N; **N:M** vira **tabela associativa** (`COMBO_ITEM`, `ITEM_OPCAO`, `LINHA_CUSTOMIZACAO`). Este é o insumo direto do **esquema físico** (item 2.7, cap. 38).

![Modelo lógico relacional — notação pé-de-galinha (Ciclo 1)](diagramas/MER-Ciclo1.png)

Índice das tabelas e ligações:

```
TENANT ──1:1── LOJA ──1:N── ZONA_ENTREGA
                │ ├──1:1── CARDAPIO ──1:N── CATEGORIA ──1:N── ITEM_CARDAPIO
                │ │            ├──1:N── COMBO ──N:M(COMBO_ITEM)── ITEM_CARDAPIO
                │ │            └──1:N── OPCAO_CUSTOMIZACAO (catálogo de opções)
                │ │            ITEM_CARDAPIO ──N:M(ITEM_OPCAO)── OPCAO_CUSTOMIZACAO
                │ ├──1:N── CLIENTE ──1:N── ENDERECO_ENTREGA ──N:1── ZONA_ENTREGA
                │ ├──1:N── ENTREGADOR
                │ └──1:N── PEDIDO ──1:N── LINHA_ITEM ──N:1── ITEM_CARDAPIO
                               │              └──N:M(LINHA_CUSTOMIZACAO)── OPCAO_CUSTOMIZACAO
                               ├──1:0..1── PAGAMENTO ──N:0..1── GATEWAY_PAGAMENTO
                               ├──1:N── ETAPA_PRODUCAO
                               └──1:0..1── ENTREGA ──N:1── ENTREGADOR
                                              └──1:0..1── BAIXA_PAGAMENTO ──1:1── PAGAMENTO
```

## 4. Dicionário de Dados (nível lógico)

Convenções: **PK** chave primária · **FK** chave estrangeira · **UK** único · tipos lógicos (`INT`, `TEXTO(n)`, `QUANTIA` = decimal(10,2) R$, `DATA`, `DATAHORA`, `BOOL`, `ENUM{…}`).

> **Revisão de 16/11/2026 (construção):** meio a meio como 2º item (`LINHA_ITEM.segundo_sabor_id`, `CARDAPIO.regra_meio_a_meio`, `ITEM_CARDAPIO.admite_meio_a_meio`), `OPCAO_CUSTOMIZACAO.faixa` no lugar de `regra_preco`, tipo `MeioAMeio` removido, CNPJ alfanumérico. Motivos em [10 §6](10-modelo-conceitual.md).
>
> **Revisão de 14/11/2026 (sincronização com o projeto):** catálogo de opções (`OPCAO_CUSTOMIZACAO.cardapio_id`, tipo `Tamanho`, regra `PrecoFinal`), `LOJA.ultimo_numero_dia` e `data_ultimo_numero`, `PEDIDO.forma_pagamento` e `troco_para`, `ENTREGA.enviada_em` e `token_hash`, `ENTREGA.saiu_em` opcional e novo sentido de `ENTREGADOR.telefone`. Motivos em [10 §5](10-modelo-conceitual.md).

### TENANT — contratante white-label
| Atributo | Tipo | Obrig. | Descrição / Domínio |
|---|---|:--:|---|
| id | INT **PK** | ✔ | Identificador |
| nome | TEXTO(120) | ✔ | Razão social/fantasia do contratante |
| documento | TEXTO(14) UK | ✔ | CPF (11 dígitos) ou CNPJ (14 caracteres, inclusive o alfanumérico da Receita, em vigor desde julho de 2026: 12 caracteres [0-9A-Z] + 2 dígitos verificadores), sem máscara |
| dominio | TEXTO(120) UK | ✔ | Domínio/subdomínio de roteamento (ex.: `forneria.comanda.app`) |
| status | ENUM{Ativo, Suspenso} | ✔ | Suspenso bloqueia novos pedidos (UC22) |
| data_cadastro | DATAHORA | ✔ | Provisionamento (UC20) |

### LOJA — unidade operacional do tenant
| Atributo | Tipo | Obrig. | Descrição / Domínio |
|---|---|:--:|---|
| id | INT **PK** | ✔ | |
| tenant_id | INT **FK**→TENANT UK | ✔ | 1:1 no Ciclo 1 (multi-loja é evolução) |
| nome | TEXTO(120) | ✔ | Nome de exibição da loja |
| telefone | TEXTO(13) | ✔ | DDI+DDD+número, só dígitos |
| pedido_minimo | QUANTIA | ✔ | Subtotal mínimo p/ entrega (RF-13); 0 = sem mínimo |
| tempo_preparo_padrao_min | INT | ✔ | Base do tempo estimado e do SLA (min) |
| horario_funcionamento | TEXTO(200) | ✔ | Faixas por dia da semana |
| ultimo_numero_dia | INT | ✔ | Último número de pedido usado no dia; o próximo pedido recebe +1. Começa em 0 |
| data_ultimo_numero | DATA | ✔ | Dia a que `ultimo_numero_dia` se refere. Em outro dia, a contagem recomeça em 1 |

### ZONA_ENTREGA — bairro/zona com taxa
| Atributo | Tipo | Obrig. | Descrição / Domínio |
|---|---|:--:|---|
| id | INT **PK** | ✔ | |
| loja_id | INT **FK**→LOJA | ✔ | |
| nome | TEXTO(80) | ✔ | Bairro/zona (UK por loja) |
| taxa | QUANTIA | ✔ | Taxa de entrega (RF-12) |

### CARDAPIO
| Atributo | Tipo | Obrig. | Descrição |
|---|---|:--:|---|
| id | INT **PK** | ✔ | |
| loja_id | INT **FK**→LOJA UK | ✔ | Um cardápio por loja (Ciclo 1) |
| regra_meio_a_meio | ENUM{MaiorValor, Media} | ✔ | Como a loja cobra o meio a meio; a Forneria usa `MaiorValor` (revisão de 16/11) |

### CATEGORIA — seção do cardápio
| Atributo | Tipo | Obrig. | Descrição |
|---|---|:--:|---|
| id | INT **PK** | ✔ | |
| cardapio_id | INT **FK**→CARDAPIO | ✔ | |
| nome | TEXTO(60) | ✔ | Ex.: Pizzas, Bebidas |
| ordem_exibicao | INT | ✔ | Ordenação na vitrine |

### ITEM_CARDAPIO — **especificação** de produto (Larman §9.9)
| Atributo | Tipo | Obrig. | Descrição / Domínio |
|---|---|:--:|---|
| id | INT **PK** | ✔ | |
| categoria_id | INT **FK**→CATEGORIA | ✔ | |
| nome | TEXTO(80) | ✔ | |
| descricao | TEXTO(400) | — | Ingredientes/observações |
| preco | QUANTIA | ✔ | Preço vigente "a partir de" (> 0): o do menor tamanho, quando o item tem opções de tamanho |
| foto_url | TEXTO(300) | — | Imagem do item |
| disponivel | BOOL | ✔ | `falso` = "esgotado hoje" (UC09) |
| admite_meio_a_meio | BOOL | ✔ | Pode ser um dos sabores do meio a meio (revisão de 16/11) |

### COMBO
| Atributo | Tipo | Obrig. | Descrição |
|---|---|:--:|---|
| id | INT **PK** | ✔ | |
| cardapio_id | INT **FK**→CARDAPIO | ✔ | |
| nome | TEXTO(80) | ✔ | |
| preco_promocional | QUANTIA | ✔ | Preço do conjunto |

### COMBO_ITEM — associativa Combo × Item
| Atributo | Tipo | Obrig. | Descrição |
|---|---|:--:|---|
| combo_id | INT **FK**→COMBO **PK*** | ✔ | *PK composta |
| item_cardapio_id | INT **FK**→ITEM_CARDAPIO **PK*** | ✔ | |
| quantidade | INT | ✔ | Unidades do item no combo (≥ 1) |

### OPCAO_CUSTOMIZACAO — catálogo de opções do cardápio: tamanho, borda, extras
| Atributo | Tipo | Obrig. | Descrição / Domínio |
|---|---|:--:|---|
| id | INT **PK** | ✔ | |
| cardapio_id | INT **FK**→CARDAPIO | ✔ | Catálogo a que a opção pertence (*Cataloga*; revisão de 14/11, antes `loja_id`) |
| nome | TEXTO(80) | ✔ | Ex.: "Média", "Catupiry". UK por cardápio, tipo e faixa |
| tipo | ENUM{Tamanho, Borda, Extra} | ✔ | O meio a meio deixou de ser opção na revisão de 16/11: o 2º sabor é outro item (LINHA_ITEM.segundo_sabor_id) |
| preco_adicional | QUANTIA | ✔ | `Tamanho`: preço final do item naquele tamanho (> 0). `Borda`, `Extra`: valor somado |
| faixa | TEXTO(40) | — | Só tamanho: agrupa os tamanhos de uma linha de preço. O nome do tamanho se repete entre faixas, e é por ele que o 2º sabor acha o seu preço (revisão de 16/11) |
| ~~regra_preco~~ | *removido* | — | Revisão de 16/11: o tipo já diz como aplicar o preço, e a regra do meio a meio passou para CARDAPIO.regra_meio_a_meio |

**Exemplos do cardápio real:**

| nome | tipo | faixa | preco_adicional |
|---|---|---|---|
| Pequena | Tamanho | Tradicionais | 43,00 |
| Média | Tamanho | Tradicionais | 46,00 |
| Grande | Tamanho | Tradicionais | 49,00 |
| Pequena | Tamanho | Especiais | 60,00 |
| Média | Tamanho | Especiais | 64,00 |
| Grande | Tamanho | Especiais | 69,00 |
| Catupiry | Borda | — | 10,00 |

> O item só admite (*Admite*) os tamanhos de uma faixa. Meia Calabresa (Tradicionais) + meia Guadalupe (Especiais), Média: R$ 46 × R$ 64 → pela regra `MaiorValor` da Forneria, R$ 64.

### ITEM_OPCAO — associativa Item × Opção admitida
| Atributo | Tipo | Obrig. | Descrição |
|---|---|:--:|---|
| item_cardapio_id | INT **FK** **PK*** | ✔ | |
| opcao_id | INT **FK**→OPCAO_CUSTOMIZACAO **PK*** | ✔ | |

### CLIENTE — consumidor final (captura mínima no Ciclo 1)
| Atributo | Tipo | Obrig. | Descrição |
|---|---|:--:|---|
| id | INT **PK** | ✔ | |
| loja_id | INT **FK**→LOJA | ✔ | Cliente pertence ao tenant (isolamento) |
| nome | TEXTO(120) | ✔ | |
| telefone | TEXTO(13) | ✔ | UK por loja; chave natural de reconhecimento |

### ENDERECO_ENTREGA
| Atributo | Tipo | Obrig. | Descrição |
|---|---|:--:|---|
| id | INT **PK** | ✔ | |
| cliente_id | INT **FK**→CLIENTE | ✔ | |
| zona_id | INT **FK**→ZONA_ENTREGA | ✔ | Determina taxa/cobertura |
| logradouro | TEXTO(150) | ✔ | |
| numero | TEXTO(10) | ✔ | |
| complemento | TEXTO(80) | — | |
| bairro | TEXTO(80) | ✔ | |
| referencia | TEXTO(150) | — | Ponto de referência |

### PEDIDO
| Atributo | Tipo | Obrig. | Descrição / Domínio |
|---|---|:--:|---|
| id | INT **PK** | ✔ | |
| loja_id | INT **FK**→LOJA | ✔ | |
| cliente_id | INT **FK**→CLIENTE | ✔ | |
| endereco_id | INT **FK**→ENDERECO_ENTREGA | — | Nulo quando `tipo = Retirada` |
| numero | INT | ✔ | Sequencial diário por loja (exibido ao cliente) |
| data_hora_criacao | DATAHORA | ✔ | |
| tipo | ENUM{Entrega, Retirada} | ✔ | |
| status | ENUM{EmMontagem, AguardandoPagamento, EmProducao, Pronto, SaiuParaEntrega, Entregue, Cancelado} | ✔ | Ciclo 1 sem aceite manual (UC07 → Ciclo 2) |
| tempo_estimado_min | INT | ✔ | Informado ao confirmar |
| taxa_entrega | QUANTIA | ✔ | **Congelada** da zona na confirmação; 0 se retirada |
| observacao | TEXTO(300) | — | |
| forma_pagamento | ENUM{Pix, Dinheiro} | — | Escolha do cliente no checkout (`definirPagamento`). Nula em montagem; obrigatória para confirmar. Copiada para PAGAMENTO na confirmação |
| troco_para | QUANTIA | — | Só dinheiro; ≥ total |
| ~~subtotal, total~~ | *derivados* | — | Σ linhas (+ taxa); **não persistidos** |

### LINHA_ITEM
| Atributo | Tipo | Obrig. | Descrição |
|---|---|:--:|---|
| id | INT **PK** | ✔ | |
| pedido_id | INT **FK**→PEDIDO | ✔ | |
| item_cardapio_id | INT **FK**→ITEM_CARDAPIO | ✔ | Especificação vendida |
| segundo_sabor_id | INT **FK**→ITEM_CARDAPIO | — | Meio a meio: o 2º sabor (*Combina-com*, revisão de 16/11) |
| quantidade | INT | ✔ | ≥ 1 |
| preco_unitario | QUANTIA | ✔ | **Congelado** no momento da adição, já com tamanho, meio a meio e acréscimos |
| observacao | TEXTO(200) | — | Ex.: "sem cebola" |

### LINHA_CUSTOMIZACAO — associativa Linha × Opção aplicada
| Atributo | Tipo | Obrig. | Descrição |
|---|---|:--:|---|
| linha_item_id | INT **FK**→LINHA_ITEM **PK*** | ✔ | |
| opcao_id | INT **FK**→OPCAO_CUSTOMIZACAO **PK*** | ✔ | |
| preco_cobrado | QUANTIA | ✔ | **Congelado** (resultado da regra de preço) |

### PAGAMENTO
| Atributo | Tipo | Obrig. | Descrição / Domínio |
|---|---|:--:|---|
| id | INT **PK** | ✔ | |
| pedido_id | INT **FK**→PEDIDO UK | ✔ | Um pagamento por pedido (Ciclo 1) |
| gateway_id | INT **FK**→GATEWAY_PAGAMENTO | — | Nulo quando dinheiro |
| forma | ENUM{Pix, Dinheiro, Cartao} | ✔ | Ciclo 1: Pix + Dinheiro |
| valor | QUANTIA | ✔ | = total do pedido |
| status | ENUM{Pendente, Aprovado, PendenteRecebimento, Recebido, Expirado} | ✔ | `Aprovado` **só por webhook** (RF-15) |
| troco_para | QUANTIA | — | Apenas dinheiro |
| id_transacao_externa | TEXTO(80) | — | Referência no gateway (idempotência) |

### GATEWAY_PAGAMENTO — sistema externo
| Atributo | Tipo | Obrig. | Descrição |
|---|---|:--:|---|
| id | INT **PK** | ✔ | |
| nome | TEXTO(60) | ✔ | Ex.: Mercado Pago |

### ETAPA_PRODUCAO — linha do tempo do KDS
| Atributo | Tipo | Obrig. | Descrição / Domínio |
|---|---|:--:|---|
| id | INT **PK** | ✔ | |
| pedido_id | INT **FK**→PEDIDO | ✔ | |
| etapa | ENUM{Preparando, NoForno, Pronto} | ✔ | |
| iniciada_em | DATAHORA | ✔ | |
| concluida_em | DATAHORA | — | Nulo = etapa corrente |
| tempo_previsto_min | INT | ✔ | Base do alerta de SLA (RF-23) |
| ~~estourou_sla~~ | *derivado* | — | `agora − iniciada_em > tempo_previsto`; não persistido |

### ENTREGADOR
| Atributo | Tipo | Obrig. | Descrição |
|---|---|:--:|---|
| id | INT **PK** | ✔ | |
| loja_id | INT **FK**→LOJA | ✔ | |
| nome | TEXTO(120) | ✔ | |
| telefone | TEXTO(13) | ✔ | WhatsApp que recebe a entrega (UC17, RF-75); UK por loja. O login por telefone e PIN fica para o app do entregador |

### ENTREGA
| Atributo | Tipo | Obrig. | Descrição / Domínio |
|---|---|:--:|---|
| id | INT **PK** | ✔ | |
| pedido_id | INT **FK**→PEDIDO UK | ✔ | |
| entregador_id | INT **FK**→ENTREGADOR | ✔ | |
| enviada_em | DATAHORA | ✔ | Quando a loja enviou a entrega ao WhatsApp do entregador; a entrega nasce aqui (revisão de 14/11) |
| token_hash | TEXTO(64) UK | ✔ | Hash do token do link da entrega. O token em si só existe no link, para que um vazamento do banco não abra entregas. Deixa de valer quando `resultado` é preenchido (RF-76) |
| saiu_em | DATAHORA | — | Dispara "Saiu para entrega". Nulo até o entregador tocar em "Saí para entrega" (antes da revisão de 14/11 era obrigatório) |
| entregue_em | DATAHORA | — | |
| resultado | ENUM{Sucesso, Insucesso} | — | Nulo = em curso |
| motivo_insucesso | TEXTO(200) | — | Obrigatório se `Insucesso` |
| link_rota | TEXTO(300) | — | Waze/Maps |

### BAIXA_PAGAMENTO — reconciliação na entrega
| Atributo | Tipo | Obrig. | Descrição / Domínio |
|---|---|:--:|---|
| id | INT **PK** | ✔ | |
| entrega_id | INT **FK**→ENTREGA UK | ✔ | |
| pagamento_id | INT **FK**→PAGAMENTO UK | ✔ | |
| tipo_baixa | ENUM{JaPagoOnline, RecebidoDinheiro} | ✔ | |
| valor_recebido | QUANTIA | ✔ | |
| troco | QUANTIA | — | |
| data_hora | DATAHORA | ✔ | |

> Fontes dos diagramas: **MER conceitual (§1)** — blocos Mermaid inline (renderizam nativamente no GitHub). **Modelo lógico (§3)** — [diagramas/src/MER-Ciclo1.puml](diagramas/src/MER-Ciclo1.puml). Formatos de dados dos domínios (telefone, Quantia, status): ver [Glossário §Tipos de Dados](02-glossario.md).
