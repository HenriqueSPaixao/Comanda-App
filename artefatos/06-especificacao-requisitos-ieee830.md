# Especificação de Requisitos de Software (SRS) — Forneria Guadalupe

> **Padrão:** IEEE 830 (Recommended Practice for Software Requirements Specifications).
> **Documento 1** da entrega final. Versão 1.0 — 24/06/2026.
> Fonte analítica: [01-especificacao-requisitos.md](01-especificacao-requisitos.md) (classificação Larman) · Termos: [02-glossario.md](02-glossario.md) · Stakeholders/riscos: [03-relatorio-investigacao-preliminar.md](03-relatorio-investigacao-preliminar.md) · Estrutura: [05-referencia-ieee830-42010.md](05-referencia-ieee830-42010.md).

---

# 1. Introdução

## 1.1 Propósito
Especificar os requisitos funcionais e não funcionais do sistema **Forneria Guadalupe**, uma plataforma de pedidos integrada aos fluxos internos da pizzaria. Destina-se a desenvolvedores, analistas, professores avaliadores e aos representantes do cliente.

## 1.2 Escopo
O sistema cobre o ciclo completo de atendimento: cardápio, registro de pedido (Web/PWA, manual e WhatsApp), pagamento, produção na cozinha (KDS), entrega e gestão (dashboard, compras). Prioriza a plataforma **Web/PWA mobile-first**. Não inclui, no MVP, aplicativo nativo nem programa de fidelidade.

## 1.3 Definições, Acrônimos e Abreviações
Ver [02-glossario.md](02-glossario.md). Termos centrais: **RF** (Requisito Funcional), **RNF** (Requisito Não Funcional), **KDS** (Kitchen Display System), **PWA**, **EDA**, **gateway/webhook**, **idempotência**, **baixa de pagamento**.

## 1.4 Referências
- IEEE Std 830-1998 — *Recommended Practice for Software Requirements Specifications*.
- LARMAN, C. *Utilizando UML e Padrões*, 1ª ed., Bookman, 2000 (caps. 5 e 6).
- [requisitos_forneria_guadalupe.md](../requisitos_forneria_guadalupe.md) — levantamento bruto.

## 1.5 Visão Geral do Documento
A Seção 2 traz a descrição geral (perspectiva, usuários, restrições). A Seção 3 detalha os requisitos específicos: interfaces externas, **requisitos funcionais e casos de uso**, desempenho, restrições de projeto e atributos de qualidade.

---

# 2. Descrição Geral

## 2.1 Perspectiva do Produto
Sistema novo, baseado em nuvem, com front-ends Web/PWA (cliente, painel da loja, KDS) e acesso do entregador por link. Relaciona-se externamente com:

| Sistema externo | Papel |
|---|---|
| Gateway de pagamento | Processa Pix/cartão e confirma via webhook. |
| WhatsApp Business | Encaminhamento, envio de link e notificações de status. |
| Serviço de Mapas (Waze/Google) | Geração de rota por link para o entregador. |
| Marketplaces (iFood/99) | Recebimento de pedidos e despacho de entregador (secundário). |

## 2.2 Funções do Produto (resumo)
Gestão de cardápio; registro e carrinho de pedidos; cadastro de clientes e endereços; cálculo de taxa por zona e pedido mínimo; pagamento online e na entrega; ciclo do pedido (aceite/recusa, cancelamento, notificações); KDS e estimativas de tempo; visão e baixa do entregador; configuração da loja; dashboard, relatórios e compras; antifraude leve. Detalhe em 3.2.

## 2.3 Características dos Usuários
| Usuário | Perfil |
|---|---|
| Cliente | Consumidor final; usa o celular; baixa familiaridade técnica. |
| Atendente/Operador | Funcionário da loja; registra/gerencia pedidos. |
| Cozinha | Pizzaiolo; opera o KDS. |
| Entregador | Próprio ou de marketplace; usa o celular em deslocamento. |
| Gestor/Proprietário | Configura a loja e acompanha indicadores. |

## 2.4 Restrições
- Plataforma **Web/PWA**; **sem** app nativo no MVP.
- Conformidade com a **LGPD**; **não** armazenar dados completos de cartão (tokenização via gateway).
- Comunicação sob **HTTPS/TLS**.
- Arquitetura preparada para evolução em módulos/microsserviços.

## 2.5 Hipóteses e Dependências
Ver [03-relatorio-investigacao-preliminar.md](03-relatorio-investigacao-preliminar.md). Principais: maioria dos pedidos vem por celular; clientes usam WhatsApp; internet pode ser instável; gateway oferece webhook de Pix; tabela de taxa por bairro/zona é suficiente no MVP.

---

# 3. Requisitos Específicos

## 3.1 Interfaces Externas
- **3.1.1 Interfaces de usuário:** Web/PWA responsiva (cardápio, carrinho, acompanhamento); painel da loja; tela do KDS; visão do entregador por link.
- **3.1.2 Interfaces de hardware:** dispositivos móveis (clientes/entregadores); tela do KDS na cozinha; impressora de comanda (opcional, backup do KDS).
- **3.1.3 Interfaces de software:** gateway de pagamento; WhatsApp Business API; APIs de mapas; APIs de marketplaces (secundário).
- **3.1.4 Interfaces de comunicação:** HTTPS/TLS; **webhooks** (confirmação de pagamento); **eventos** (EDA) para notificações de status.

## 3.2 Requisitos Funcionais e Casos de Uso

### 3.2.1 Lista de Requisitos Funcionais (RF)

| RF | Descrição | Função (Larman) | Caso de uso |
|---|---|---|---|
| RF-01 | Exibir cardápio por categorias com foto, descrição, preço e combos | R1.1 | UC01 |
| RF-02 | Realizar CRUD de itens, sabores, bebidas e acompanhamentos | R1.2 | UC09 |
| RF-03 | Marcar item como esgotado/indisponível | R1.3 | UC09 |
| RF-04 | Customizar item (meio a meio, borda, remoção) e calcular preço (maior valor/média) | R1.4 | UC01 |
| RF-05 | Registrar pedido (Web, manual, retirada) com itens e observações | R2.1, R2.4 | UC01, UC06 |
| RF-06 | Gerir carrinho e exibir resumo (subtotal + taxa + total) | R2.2 | UC01 |
| RF-07 | Emitir comprovante de confirmação com nº e tempo estimado | R2.3 | UC01 |
| RF-08 | Agendar pedido para horário futuro | R2.5 | UC05 |
| RF-09 | Identificar cliente e manter histórico | R3.1 | UC02 |
| RF-10 | Manter múltiplos endereços (padrão pré-preenchido, editar/novo) | R3.2 | UC02 |
| RF-11 | Calcular taxa de entrega por bairro/zona | R4.1 | UC01 |
| RF-12 | Validar pedido mínimo e área de cobertura | R4.2, R4.3 | UC01 |
| RF-13 | Suportar tipos entrega e retirada (retirada configurável) | R4.4 | UC01, UC10 |
| RF-14 | Cadastrar formas de pagamento | R5.1 | UC10 |
| RF-15 | Processar Pix/cartão via gateway e confirmar por webhook | R5.2, R5.3 | UC04 |
| RF-16 | Tratar pagamento na entrega (dinheiro/troco) | R5.4 | UC04, UC17 |
| RF-17 | Aceitar/recusar pedido com motivo | R6.1 | UC07 |
| RF-18 | Cancelar pedido com motivo obrigatório | R6.2 | UC08 |
| RF-19 | Notificar status ao cliente via WhatsApp | R6.3, R6.4 | UC03 |
| RF-20 | Encaminhar atendimento WhatsApp e enviar link do site | R6.5 | UC19 |
| RF-21 | Exibir fila da cozinha em tempo real (KDS) | R7.1 | UC16 |
| RF-22 | Definir tempo de preparo e calcular estimativa total | R7.2, R7.3 | UC10, UC01 |
| RF-23 | Registrar tempos reais e alertar SLA de cozinha | R7.4, R7.5 | UC16 |
| RF-24 | Cadastrar entregadores e autenticar (tel+PIN/link) | R8.1, R8.2 | UC11, UC17 |
| RF-25 | Atribuir pedido a entregador | R8.3 | UC12 |
| RF-26 | Exibir detalhes da entrega e gerar rota (Waze/Maps) | R8.4, R8.8 | UC17 |
| RF-27 | Atualizar status e dar baixa de pagamento na entrega | R8.6, R8.9 | UC17 |
| RF-28 | Registrar insucesso de entrega com motivo | R8.7 | UC17 |
| RF-29 | Configurar horário, status aberto/fechado e fechamento manual | R9.1, R9.2 | UC10 |
| RF-30 | Exibir página de apresentação | R9.3 | — |
| RF-31 | Exibir dashboard e relatórios; exportar dados | R10.1–R10.3 | UC14 |
| RF-32 | Manter lista e agenda de compras | R10.4 | UC15 |
| RF-33 | Vincular pedido ao WhatsApp de origem e exibir flags de risco | R11.1, R11.2 | UC07, UC13 |
| RF-34 | Bloquear número reincidente | R11.3 | UC13 |
| RF-35 | Receber pedidos de marketplace (secundário) | R12.1 | UC18 |
| RF-36 | Provisionar/cadastrar novo tenant (onboarding) | R13.1 | UC20 |
| RF-37 | Configurar branding por tenant (logo, cores, domínio) | R13.2 | UC21 |
| RF-38 | Isolar dados por tenant | R13.3 | todos os UC (suporte) |
| RF-39 | Resolver/rotear o tenant por domínio/subdomínio | R13.4 | todos os UC (suporte) |
| RF-40 | Suspender/reativar tenant | R13.5 | UC22 |
| RF-41 | Gerenciar assinatura/plano do tenant (billing) | R13.6 | UC23 |

### 3.2.2 Diagrama de Casos de Uso (modularizado)

**Atores:** Cliente · Operador (loja) · Cozinha · Entregador · Gestor · **Provedor/Admin da plataforma** · *(externos)* Gateway de Pagamento, WhatsApp, Serviço de Mapas, Marketplace.

> Para legibilidade, o diagrama é dividido em **1 visão geral por pacotes + 5 diagramas por pacote**, alinhados aos módulos do sistema (o que também prepara o Diagrama de Pacotes do Nível C2). Cada bloco PlantUML gera uma imagem; renderizar e inserir no documento impresso.
>
> **Contexto multi-tenant:** os casos de uso **UC01–UC19** executam no contexto de um **tenant** (loja); **UC20–UC23** são da **administração da plataforma** (white-label).

#### Visão Geral (pacotes × atores)
```plantuml
@startuml CdU-VisaoGeral
left to right direction
skinparam packageStyle rectangle
skinparam shadowing false
title Plataforma de Delivery (white-label) — Casos de Uso (visão geral por pacotes)

actor Cliente
actor Operador
actor Gestor
actor Cozinha
actor Entregador
actor Provedor
actor "Gateway Pagamento" as Gateway
actor WhatsApp
actor "Serviço de Mapas" as Mapas
actor Marketplace

rectangle "Plataforma de Delivery (white-label)" {
  package "P1 Cliente, Pedido & Pagamento" as P1
  package "P2 Operação da Loja & Cardápio" as P2
  package "P3 Produção & Entregas" as P3
  package "P4 Gestão & Integrações" as P4
  package "P5 Administração da Plataforma" as P5
}

Cliente --> P1
WhatsApp -- P1
Gateway -- P1
Operador --> P2
Gestor --> P2
Operador --> P3
Cozinha --> P3
Entregador --> P3
Mapas -- P3
Gestor --> P4
Operador --> P4
Marketplace -- P4
Provedor --> P5
Gestor --> P5
@enduml
```

#### P1 — Cliente, Pedido & Pagamento
```plantuml
@startuml CdU-P1
left to right direction
skinparam shadowing false
title P1 — Cliente, Pedido & Pagamento

actor Cliente
actor WhatsApp
actor "Gateway Pagamento" as Gateway

rectangle "P1 Cliente, Pedido & Pagamento" {
  usecase "UC01 Fazer Pedido" as UC01
  usecase "UC02 Gerenciar\nCliente/Endereços" as UC02
  usecase "UC03 Acompanhar Status" as UC03
  usecase "UC04 Pagar Pedido" as UC04
  usecase "UC05 Agendar Pedido" as UC05
  usecase "UC19 Atendimento WhatsApp" as UC19
}

Cliente --> UC01
Cliente --> UC02
Cliente --> UC03
Cliente --> UC05
Cliente --> UC19
UC01 ..> UC02 : <<include>>
UC01 ..> UC04 : <<include>>
UC05 ..> UC01 : <<extend>>
UC04 ..> Gateway
UC03 ..> WhatsApp
UC19 ..> WhatsApp
@enduml
```

#### P2 — Operação da Loja & Cardápio
```plantuml
@startuml CdU-P2
left to right direction
skinparam shadowing false
title P2 — Operação da Loja & Cardápio

actor Operador
actor Gestor

rectangle "P2 Operação da Loja & Cardápio" {
  usecase "UC06 Registrar\nPedido Manual" as UC06
  usecase "UC07 Aceitar/Recusar\nPedido" as UC07
  usecase "UC08 Cancelar Pedido" as UC08
  usecase "UC09 Gerenciar Cardápio" as UC09
  usecase "UC10 Configurar Loja" as UC10
  usecase "UC13 Gerenciar\nFlags/Bloqueio" as UC13
}

Operador --> UC06
Operador --> UC07
Operador --> UC08
Operador --> UC09
Gestor --> UC10
Operador --> UC13
UC07 ..> UC13 : <<include>>
@enduml
```
*Relações entre pacotes:* UC06 reaproveita o fluxo de **UC01** (P1); UC08 atua sobre pedidos do fluxo de **UC07**.

#### P3 — Produção & Entregas
```plantuml
@startuml CdU-P3
left to right direction
skinparam shadowing false
title P3 — Produção & Entregas

actor Operador
actor Cozinha
actor Entregador
actor "Serviço de Mapas" as Mapas

rectangle "P3 Produção & Entregas" {
  usecase "UC16 Acompanhar\nProdução (KDS)" as UC16
  usecase "UC11 Gerenciar\nEntregadores" as UC11
  usecase "UC12 Atribuir Pedido" as UC12
  usecase "UC17 Realizar Entrega" as UC17
}

Cozinha --> UC16
Operador --> UC11
Operador --> UC12
Entregador --> UC17
UC17 ..> Mapas
UC12 ..> UC17 : <<include>>
@enduml
```
*Relações entre pacotes:* UC17 dá **baixa de pagamento** reusando **UC04** (P1); UC16 recebe pedidos aceitos em **UC07** (P2).

#### P4 — Gestão & Integrações
```plantuml
@startuml CdU-P4
left to right direction
skinparam shadowing false
title P4 — Gestão & Integrações

actor Gestor
actor Operador
actor Marketplace

rectangle "P4 Gestão & Integrações" {
  usecase "UC14 Consultar\nDashboard" as UC14
  usecase "UC15 Gerenciar Compras" as UC15
  usecase "UC18 Receber Pedido\nde Marketplace" as UC18
}

Gestor --> UC14
Operador --> UC15
Marketplace --> UC18
@enduml
```
*Relações entre pacotes:* UC18 encaminha o pedido ao fluxo de **UC07** (P2).

#### P5 — Administração da Plataforma (multi-tenant / white-label)
```plantuml
@startuml CdU-P5
left to right direction
skinparam shadowing false
title P5 — Administração da Plataforma (multi-tenant / white-label)

actor Provedor
actor Gestor

rectangle "P5 Administração da Plataforma" {
  usecase "UC20 Provisionar Tenant" as UC20
  usecase "UC21 Configurar\nBranding do Tenant" as UC21
  usecase "UC22 Suspender/\nReativar Tenant" as UC22
  usecase "UC23 Gerenciar\nAssinatura/Plano" as UC23
}

Provedor --> UC20
Provedor --> UC22
Provedor --> UC23
Gestor --> UC21
UC20 ..> UC21 : <<include>>
@enduml
```
*Nota multi-tenant:* o **isolamento de dados (RF-38)** e o **roteamento de tenant (RF-39)** são funções **Ocultas** que sustentam **todos** os casos de uso — não são casos de uso iniciados por ator.

### 3.2.3 Casos de Uso — Formato Completo (expandido)

> Formato Larman (cap. 6): Atores · Propósito · Visão geral · Tipo · Referências cruzadas · Curso típico de eventos · Cursos alternativos.

#### UC01 — Fazer Pedido
- **Atores:** Cliente (iniciador); Gateway de Pagamento; WhatsApp.
- **Propósito:** Permitir que o cliente monte e confirme um pedido de entrega ou retirada.
- **Visão geral:** O cliente navega no cardápio, adiciona itens ao carrinho, informa endereço e forma de pagamento e confirma; o sistema valida cobertura/mínimo, calcula total e tempo estimado e registra o pedido.
- **Tipo:** Primário; essencial.
- **Referências cruzadas:** RF-01, RF-04, RF-05, RF-06, RF-07, RF-11, RF-12, RF-13, RF-22; UC02, UC04, UC03.

| # | Ação do Ator | Resposta do Sistema |
|---|---|---|
| 1 | O cliente abre o cardápio. | 2. Exibe categorias e itens disponíveis (oculta esgotados). |
| 3 | Seleciona itens e customizações (meio a meio, borda, observações). | 4. Adiciona ao carrinho e atualiza o subtotal. |
| 5 | Escolhe tipo (entrega/retirada) e o endereço. | 6. Valida a cobertura, calcula a taxa por zona e verifica o pedido mínimo. |
| 7 | Escolhe a forma de pagamento e informa troco (se dinheiro). | 8. Exibe o resumo (subtotal, taxa, total) e o tempo estimado. |
| 9 | Confirma o pedido. | 10. Registra o pedido, dispara a confirmação e exibe o comprovante com o nº. |

- **Cursos alternativos:**
  - *Linha 6:* endereço fora da área de cobertura → informar e solicitar outro endereço.
  - *Linha 6:* subtotal abaixo do pedido mínimo → bloquear a confirmação e informar o valor faltante.
  - *Linha 2:* item esgotado → exibir como indisponível, sem permitir adição.
  - *Linha 10:* pagamento Pix → o pedido fica **pendente** até a confirmação do gateway (ver UC04).

#### UC04 — Pagar Pedido
- **Atores:** Cliente (iniciador); Gateway de Pagamento.
- **Propósito:** Receber o pagamento de forma segura, confirmando-o pela fonte correta.
- **Visão geral:** Para Pix/cartão, o sistema integra-se ao gateway e só confirma o pedido com o **webhook**; para dinheiro, registra como pagamento na entrega.
- **Tipo:** Primário; essencial.
- **Referências cruzadas:** RF-14, RF-15, RF-16; UC01, UC17.

| # | Ação do Ator | Resposta do Sistema |
|---|---|---|
| 1 | O cliente escolhe a forma de pagamento. | 2. Se online, solicita ao gateway a cobrança e exibe instruções (QR Pix/checkout). |
| 3 | O cliente efetua o pagamento no gateway. | 4. Ao receber o **webhook** de confirmação, marca o pagamento como aprovado. |
| — | — | 5. Libera o pedido para aceite/produção (ver UC07). |

- **Cursos alternativos:**
  - *Linha 1:* pagamento na entrega (dinheiro) → registrar como pendente de recebimento; sinalizar flag de risco (ver UC13); confirmar na baixa (UC17).
  - *Linha 4:* webhook não recebido no prazo → manter pendente, não liberar produção, notificar o operador.
  - *Comprovante enviado pelo cliente:* **nunca** aceito como confirmação (regra de negócio).

#### UC07 — Aceitar/Recusar Pedido
- **Atores:** Operador (iniciador).
- **Propósito:** Permitir que a loja valide e aceite, ou recuse, um pedido antes de enviá-lo à produção.
- **Visão geral:** O operador analisa o pedido recebido (com flags de risco) e decide aceitá-lo (segue ao KDS) ou recusá-lo com motivo.
- **Tipo:** Primário; essencial.
- **Referências cruzadas:** RF-17, RF-33; UC01, UC16, UC08.

| # | Ação do Ator | Resposta do Sistema |
|---|---|---|
| 1 | O operador abre a fila de pedidos pendentes. | 2. Exibe os pedidos com itens, pagamento e flags de risco (1º pedido, pagamento na entrega). |
| 3 | O operador aceita o pedido. | 4. Marca como aceito, envia ao KDS e dispara notificação "Confirmado" ao cliente. |

- **Cursos alternativos:**
  - *Linha 3:* o operador recusa → solicitar motivo (obrigatório), registrar e notificar o cliente.
  - *Linha 2:* pagamento Pix ainda não confirmado → não permitir aceite até a confirmação.

#### UC09 — Gerenciar Cardápio
- **Atores:** Operador (iniciador).
- **Propósito:** Manter itens, preços, combos e disponibilidade do cardápio.
- **Visão geral:** O operador cria, edita ou remove itens/combos e marca disponibilidade ("esgotado hoje").
- **Tipo:** Primário; essencial.
- **Referências cruzadas:** RF-02, RF-03, RF-04; UC01.

| # | Ação do Ator | Resposta do Sistema |
|---|---|---|
| 1 | O operador seleciona "Gerenciar cardápio". | 2. Exibe categorias e itens. |
| 3 | Cria/edita um item (nome, foto, descrição, preço, combo, customizações). | 4. Valida e persiste as alterações. |
| 5 | Marca um item como esgotado. | 6. Atualiza a disponibilidade; o item deixa de ser ofertável (ver UC01, linha 2). |

- **Cursos alternativos:**
  - *Linha 4:* dados inválidos (ex.: preço vazio) → informar e não salvar.

#### UC16 — Acompanhar Produção (KDS)
- **Atores:** Cozinha (iniciador).
- **Propósito:** Gerenciar a fila de produção em tempo real e registrar o avanço das etapas.
- **Visão geral:** A cozinha vê os pedidos aceitos e avança o status (Preparando → No Forno → Pronto/Despachado), com alertas de SLA.
- **Tipo:** Primário; essencial.
- **Referências cruzadas:** RF-21, RF-23; UC07, UC17.

| # | Ação do Ator | Resposta do Sistema |
|---|---|---|
| 1 | A cozinha abre o KDS. | 2. Exibe a fila de pedidos com tempos e alertas de SLA. |
| 3 | Avança o status de um pedido. | 4. Atualiza a fila (≤ 2 s), registra o tempo real da etapa e dispara o evento de status. |

- **Cursos alternativos:**
  - *Linha 2:* tela do KDS indisponível → imprimir comanda de produção (backup, opcional).
  - *Linha 4:* pedido ultrapassa o tempo previsto → destacar com alerta de SLA.

#### UC17 — Realizar Entrega
- **Atores:** Entregador (iniciador); Serviço de Mapas; Cliente.
- **Propósito:** Conduzir a entrega, dar baixa do pagamento e atualizar o status.
- **Visão geral:** O entregador vê os pedidos atribuídos, abre a rota, entrega, registra a baixa (pago online ou recebido em dinheiro/troco) e o resultado.
- **Tipo:** Primário; essencial.
- **Referências cruzadas:** RF-24, RF-26, RF-27, RF-28, RF-16; UC12, UC04.

| # | Ação do Ator | Resposta do Sistema |
|---|---|---|
| 1 | O entregador faz login (tel+PIN/link). | 2. Exibe os pedidos atribuídos com itens, endereço e forma de pagamento. |
| 3 | Inicia a entrega e abre a rota. | 4. Gera o link de rota (Waze/Maps) e marca "Saiu para entrega" (notifica o cliente). |
| 5 | Entrega e registra a baixa (pago/recebido + troco). | 6. Marca "Entregue", registra a baixa para reconciliação e fecha o pedido. |

- **Cursos alternativos:**
  - *Linha 5:* insucesso (cliente ausente/endereço incorreto/recusa) → registrar motivo; não dar baixa.

#### UC02 — Gerenciar Cliente/Endereços
- **Atores:** Cliente (iniciador).
- **Propósito:** Manter o cadastro do cliente e seus endereços para agilizar pedidos.
- **Visão geral:** O cliente é identificado por telefone/nome; cadastra, edita ou escolhe endereços e define o endereço padrão.
- **Tipo:** Primário; essencial.
- **Referências cruzadas:** RF-09, RF-10; UC01.

| # | Ação do Ator | Resposta do Sistema |
|---|---|---|
| 1 | Informa telefone/nome. | 2. Identifica o cliente e exibe histórico e endereços salvos. |
| 3 | Adiciona ou edita um endereço. | 4. Valida e persiste o endereço. |
| 5 | Define o endereço padrão. | 6. Marca como padrão para pré-preenchimento em pedidos futuros. |

- **Cursos alternativos:**
  - *Linha 2:* cliente novo → criar cadastro conforme LGPD.
  - *Linha 4:* endereço incompleto → solicitar os dados faltantes.

#### UC03 — Acompanhar Status do Pedido
- **Atores:** Cliente (iniciador); WhatsApp.
- **Propósito:** Manter o cliente informado do andamento do pedido.
- **Visão geral:** O cliente acompanha o status (Confirmado → Em preparo → Saiu para entrega → Entregue) e recebe notificações.
- **Tipo:** Primário; essencial.
- **Referências cruzadas:** RF-19; UC01, UC16, UC17.

| # | Ação do Ator | Resposta do Sistema |
|---|---|---|
| 1 | Abre o acompanhamento do pedido. | 2. Exibe o status atual e o tempo estimado. |
| — | — | 3. A cada mudança de status, dispara o evento e notifica via WhatsApp. |

- **Cursos alternativos:**
  - *Linha 3:* falha no envio pelo WhatsApp → manter o status atualizado no site e reenfileirar a notificação.

#### UC05 — Agendar Pedido
- **Atores:** Cliente (iniciador).
- **Propósito:** Permitir programar um pedido para um horário futuro.
- **Visão geral:** O cliente monta o pedido (UC01) e escolhe data/hora futura de preparo/entrega.
- **Tipo:** Primário; essencial.
- **Referências cruzadas:** RF-08; UC01.

| # | Ação do Ator | Resposta do Sistema |
|---|---|---|
| 1 | Seleciona "agendar" ao finalizar o pedido. | 2. Exibe horários disponíveis conforme o expediente. |
| 3 | Escolhe data e hora. | 4. Registra o pedido como agendado e confirma. |
| — | — | 5. No horário programado, encaminha o pedido ao fluxo de aceite/produção. |

- **Cursos alternativos:**
  - *Linha 2:* loja fechada no horário desejado → não permitir; sugerir horários válidos.

#### UC06 — Registrar Pedido Manual
- **Atores:** Operador (iniciador).
- **Propósito:** Registrar pedidos recebidos por telefone/atendimento.
- **Visão geral:** O operador registra um pedido em nome do cliente, com itens, endereço e pagamento.
- **Tipo:** Primário; essencial.
- **Referências cruzadas:** RF-05, RF-06, RF-11, RF-12; UC01, UC07.

| # | Ação do Ator | Resposta do Sistema |
|---|---|---|
| 1 | Inicia um novo pedido manual. | 2. Exibe o cardápio e a busca de cliente. |
| 3 | Identifica o cliente e adiciona itens. | 4. Calcula a taxa e o total. |
| 5 | Confirma o pedido. | 6. Registra e encaminha ao fluxo de aceite/produção. |

- **Cursos alternativos:**
  - *Linha 2:* sem internet → registrar localmente (offline) e sincronizar ao reconectar.

#### UC08 — Cancelar Pedido
- **Atores:** Operador (iniciador); Gateway de Pagamento.
- **Propósito:** Cancelar um pedido registrando o motivo e tratando o estorno.
- **Visão geral:** O operador cancela um pedido antes da entrega, com motivo obrigatório; havendo pagamento online, inicia estorno.
- **Tipo:** Primário; essencial.
- **Referências cruzadas:** RF-18; UC07, UC04.

| # | Ação do Ator | Resposta do Sistema |
|---|---|---|
| 1 | Seleciona o pedido e "cancelar". | 2. Solicita o motivo (obrigatório). |
| 3 | Informa o motivo e confirma. | 4. Marca como cancelado, notifica o cliente e registra. |

- **Cursos alternativos:**
  - *Linha 4:* pagamento online já confirmado → iniciar estorno via gateway.
  - *Linha 2:* pedido já saiu para entrega → não permitir cancelamento (tratar como insucesso em UC17).

#### UC10 — Configurar Loja
- **Atores:** Gestor (iniciador).
- **Propósito:** Definir os parâmetros operacionais da loja.
- **Visão geral:** Configura horário por dia, status aberto/fechado, fechamento manual, taxa por zona, pedido mínimo, retirada on/off, formas de pagamento e tempos de preparo.
- **Tipo:** Primário; essencial.
- **Referências cruzadas:** RF-13, RF-14, RF-22, RF-29; UC01.

| # | Ação do Ator | Resposta do Sistema |
|---|---|---|
| 1 | Abre as configurações. | 2. Exibe os parâmetros atuais. |
| 3 | Edita horário, taxas por zona, pedido mínimo, retirada, pagamento e tempos. | 4. Valida e persiste. |
| 5 | Aciona o fechamento manual temporário. | 6. Bloqueia novos pedidos e sinaliza loja fechada. |

- **Cursos alternativos:**
  - *Linha 4:* configuração inválida (ex.: taxa negativa) → informar e não salvar.

#### UC11 — Gerenciar Entregadores
- **Atores:** Operador (iniciador).
- **Propósito:** Manter o cadastro dos entregadores.
- **Visão geral:** O operador cadastra, edita ou inativa entregadores e gera credencial (tel+PIN/link por turno).
- **Tipo:** Primário; essencial.
- **Referências cruzadas:** RF-24; UC12, UC17.

| # | Ação do Ator | Resposta do Sistema |
|---|---|---|
| 1 | Abre "entregadores". | 2. Exibe a lista de entregadores. |
| 3 | Cadastra ou edita um entregador. | 4. Valida, persiste e gera a credencial de acesso. |

- **Cursos alternativos:**
  - *Linha 4:* telefone já cadastrado → informar a duplicidade.

#### UC12 — Atribuir Pedido a Entregador
- **Atores:** Operador (iniciador); Entregador.
- **Propósito:** Designar um pedido pronto a um entregador.
- **Visão geral:** O operador seleciona um pedido pronto/despachado e o atribui manualmente a um entregador.
- **Tipo:** Primário; essencial.
- **Referências cruzadas:** RF-25; UC16, UC17.

| # | Ação do Ator | Resposta do Sistema |
|---|---|---|
| 1 | Seleciona um pedido pronto. | 2. Exibe os entregadores disponíveis. |
| 3 | Atribui o pedido a um entregador. | 4. Registra a atribuição e disponibiliza na visão do entregador (notifica — opcional). |

- **Cursos alternativos:**
  - *Linha 2:* nenhum entregador disponível → manter o pedido na fila de despacho.

#### UC13 — Gerenciar Flags de Risco e Bloqueio
- **Atores:** Operador (iniciador).
- **Propósito:** Apoiar a decisão antifraude e bloquear números abusivos.
- **Visão geral:** O sistema exibe flags de risco (1º pedido, pagamento na entrega) e permite bloquear um número reincidente.
- **Tipo:** Primário; essencial.
- **Referências cruzadas:** RF-33, RF-34; UC07.

| # | Ação do Ator | Resposta do Sistema |
|---|---|---|
| 1 | Visualiza um pedido com flags de risco. | 2. Exibe as flags e o histórico do número. |
| 3 | Bloqueia o número (trote reincidente). | 4. Registra o bloqueio; novos pedidos do número são impedidos. |

- **Cursos alternativos:**
  - *Linha 4:* desbloquear número → remover o bloqueio mediante confirmação.

#### UC14 — Consultar Dashboard e Relatórios
- **Atores:** Gestor (iniciador).
- **Propósito:** Acompanhar indicadores e exportar dados.
- **Visão geral:** O gestor consulta vendas por período, itens mais vendidos, ticket médio e horários de pico, e exporta dados.
- **Tipo:** Primário; essencial.
- **Referências cruzadas:** RF-31.

| # | Ação do Ator | Resposta do Sistema |
|---|---|---|
| 1 | Abre o dashboard. | 2. Exibe indicadores e gráficos do período. |
| 3 | Filtra por período/critério. | 4. Atualiza os indicadores. |
| 5 | Solicita a exportação. | 6. Gera o arquivo de dados de pedidos/financeiro. |

- **Cursos alternativos:**
  - *Linha 2:* sem dados no período → exibir aviso.

#### UC15 — Gerenciar Compras
- **Atores:** Operador (iniciador).
- **Propósito:** Controlar insumos e a agenda de compras.
- **Visão geral:** Mantém a lista de compras de ingredientes/insumos recorrentes e a agenda de compras.
- **Tipo:** Primário; essencial.
- **Referências cruzadas:** RF-32.

| # | Ação do Ator | Resposta do Sistema |
|---|---|---|
| 1 | Abre "compras". | 2. Exibe a lista de insumos e a agenda. |
| 3 | Adiciona/edita itens e datas de compra. | 4. Valida e persiste. |

- **Cursos alternativos:**
  - *Linha 2:* itens recorrentes → sugerir reposição.

#### UC18 — Receber Pedido de Marketplace
- **Atores:** Marketplace (iniciador, externo); Operador.
- **Propósito:** Integrar pedidos vindos de iFood/99 ao fluxo interno.
- **Visão geral:** O marketplace envia um pedido via API; o sistema o normaliza e o roteia ao fluxo de aceite/produção.
- **Tipo:** Secundário; real (depende de integração externa).
- **Referências cruzadas:** RF-35; UC07, UC16.

| # | Ação do Ator | Resposta do Sistema |
|---|---|---|
| 1 | O marketplace envia um pedido (API). | 2. Recebe, valida e normaliza os dados do pedido. |
| — | — | 3. Registra o pedido e o encaminha ao fluxo de aceite/produção. |

- **Cursos alternativos:**
  - *Linha 2:* payload inválido ou duplicado → rejeitar; garantir idempotência (não duplicar).

#### UC19 — Atendimento via WhatsApp
- **Atores:** Cliente (iniciador); WhatsApp.
- **Propósito:** Encaminhar o cliente do WhatsApp para o pedido estruturado no site.
- **Visão geral:** Ao receber contato no WhatsApp, o sistema envia automaticamente o link do site, sem triagem que bloqueie o cliente.
- **Tipo:** Secundário; essencial.
- **Referências cruzadas:** RF-20; UC01.

| # | Ação do Ator | Resposta do Sistema |
|---|---|---|
| 1 | Envia mensagem no WhatsApp. | 2. Responde automaticamente com o link do site/cardápio. |
| 3 | Acessa o link e faz o pedido. | 4. Segue o fluxo de UC01. |

- **Cursos alternativos:**
  - *Linha 2:* bot indisponível → encaminhar para atendimento humano.

#### UC20 — Provisionar Tenant
- **Atores:** Provedor (iniciador).
- **Propósito:** Cadastrar um novo contratante e criar sua instância isolada na plataforma.
- **Visão geral:** O Provedor registra um novo tenant, cria seu espaço de dados isolado, define domínio/subdomínio e o acesso inicial do contratante.
- **Tipo:** Primário; essencial.
- **Referências cruzadas:** RF-36, RF-38, RF-39; UC21, UC10.

| # | Ação do Ator | Resposta do Sistema |
|---|---|---|
| 1 | Solicita o cadastro de um novo tenant (dados do contratante, domínio). | 2. Valida e cria o tenant com espaço de dados isolado. |
| 3 | Define o acesso inicial do contratante. | 4. Provisiona credenciais e disponibiliza o ambiente. |
| — | — | 5. Encaminha o contratante para configurar a loja (UC10) e o branding (UC21). |

- **Cursos alternativos:**
  - *Linha 2:* domínio/subdomínio já em uso → informar e solicitar outro.

#### UC21 — Configurar Branding do Tenant
- **Atores:** Gestor (contratante, iniciador); Provedor (apoio).
- **Propósito:** Personalizar a identidade visual da loja (white label).
- **Visão geral:** O contratante define logo, cores e domínio próprios, exibidos aos seus consumidores.
- **Tipo:** Primário; essencial.
- **Referências cruzadas:** RF-37; UC20, UC10.

| # | Ação do Ator | Resposta do Sistema |
|---|---|---|
| 1 | Acessa as configurações de branding. | 2. Exibe a identidade visual atual. |
| 3 | Define logo, cores e domínio/subdomínio. | 4. Valida e aplica a identidade ao ambiente do tenant. |

- **Cursos alternativos:**
  - *Linha 4:* arquivo de logo inválido → informar formato/tamanho aceitos.

#### UC22 — Suspender/Reativar Tenant
- **Atores:** Provedor (iniciador).
- **Propósito:** Bloquear ou restabelecer o acesso de um tenant (ex.: inadimplência).
- **Visão geral:** O Provedor suspende um tenant (impedindo novos pedidos) ou o reativa.
- **Tipo:** Primário; essencial.
- **Referências cruzadas:** RF-40; UC23.

| # | Ação do Ator | Resposta do Sistema |
|---|---|---|
| 1 | Seleciona um tenant e a ação (suspender/reativar). | 2. Solicita confirmação (e motivo, se suspensão). |
| 3 | Confirma. | 4. Aplica o novo estado; tenant suspenso fica indisponível aos consumidores. |

- **Cursos alternativos:**
  - *Linha 4:* havia pedidos em andamento → preservar e concluir os já aceitos.

#### UC23 — Gerenciar Assinatura/Plano (Billing)
- **Atores:** Provedor (iniciador).
- **Propósito:** Gerir o plano e a cobrança do contratante.
- **Visão geral:** O Provedor define/atualiza o plano do tenant e acompanha a cobrança.
- **Tipo:** Secundário (Enfeite no MVP).
- **Referências cruzadas:** RF-41; UC22.

| # | Ação do Ator | Resposta do Sistema |
|---|---|---|
| 1 | Abre a assinatura de um tenant. | 2. Exibe o plano e o histórico de cobrança. |
| 3 | Atualiza o plano. | 4. Valida e aplica; ajusta limites/recursos do tenant. |

- **Cursos alternativos:**
  - *Linha 2:* cobrança em atraso → sinalizar para possível suspensão (UC22).

## 3.3 Requisitos de Desempenho
| RNF | Descrição | Restrição |
|---|---|---|
| RNF-01 | Latência do KDS | Atualização **≤ 2 s** desde a finalização do pedido. |
| RNF-02 | Escalabilidade em pico | Sem degradação sob surto (sex./dom., 19h–22h). |

## 3.4 Restrições de Projeto
- Plataforma Web/PWA; sem app nativo (MVP).
- Não armazenar dados completos de cartão; tokenização via gateway.
- Arquitetura modular preparada para microsserviços; orientada a eventos.

## 3.5 Atributos do Sistema de Software (RNF)
| RNF | Atributo | Descrição | Cat. |
|---|---|---|---|
| RNF-03 | Confiabilidade/Disponibilidade | Operação offline parcial (pedido manual + KDS); sincroniza ao reconectar; idempotência (sem duplicidade). | Obrigatório |
| RNF-04 | Segurança | HTTPS/TLS em trânsito e repouso; LGPD; tokenização; confirmação de pagamento só via gateway. | Obrigatório |
| RNF-05 | Usabilidade | Mobile-first; fluxo de poucos passos; sem triagem que bloqueie o cliente. | Obrigatório |
| RNF-06 | Portabilidade | Navegadores móveis modernos (Web/PWA). | Obrigatório |
| RNF-07 | Manutenibilidade | Arquitetura modular/EDA, pronta para microsserviços. | Desejado |

## 3.6 Outros Requisitos
- Emissão de NFC-e/NFe — compliance fiscal, **fora do MVP** (secundário).
- Integrações iFood/99 e rastreamento via mapas — secundárias, condicionadas a baixo custo.

---

> **Rastreabilidade:** cada RF aponta sua Função-origem (Larman) e o caso de uso, base para a **Matriz de Rastreabilidade Horizontal** (artefato 1.6).
> **Cobertura:** os **23 casos de uso** do diagrama (§3.2.2) estão descritos no **formato completo** (§3.2.3).
