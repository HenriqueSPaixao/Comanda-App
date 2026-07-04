# Ranqueamento e Escalonamento de Casos de Uso — Forneria Guadalupe

> Artefato do **Capítulo 7 (Larman, 1ª ed.) — Ordenar e Escalonar Casos de Uso**.
> Objetivo: priorizar os **UC01–UC23** ([06-especificacao-requisitos-ieee830.md](06-especificacao-requisitos-ieee830.md)) e distribuí-los em **ciclos de desenvolvimento**, atacando primeiro o que é **arquiteturalmente significativo e arriscado** (regra do §7).

## 1. Critérios e pesos
Cada critério é pontuado **Baixo = 1 · Médio = 2 · Alto = 3**. Total = soma ponderada (mín. 10 · máx. 30).

| Critério | Peso | O que mede |
|---|---|---|
| **C1 — Impacto na arquitetura** | ×3 | adiciona classes ao domínio, persistência, fundação do sistema |
| **C2 — Risco / complexidade** | ×3 | técnico, time-critical, integração delicada |
| **C3 — Valor de negócio** | ×2 | processo primário (*line-of-business*), receita |
| **C4 — Tecnologia nova / integração externa** | ×2 | gateway, webhook, EDA, multi-tenancy, APIs externas |

## 2. Matriz de ranqueamento (ordenada por pontuação)

| # | Caso de uso | C1×3 | C2×3 | C3×2 | C4×2 | **Total** | Ciclo |
|---|---|:--:|:--:|:--:|:--:|:--:|:--:|
| UC04 | Pagar Pedido | 3 | 3 | 3 | 3 | **30** | **1** |
| UC16 | Acompanhar Produção (KDS) | 3 | 3 | 3 | 3 | **30** | **1** |
| UC20 | Provisionar Tenant | 3 | 3 | 3 | 2 | **28** | **1** |
| UC01 | Fazer Pedido | 3 | 2 | 3 | 2 | **25** | **1** |
| UC09 | Gerenciar Cardápio | 3 | 2 | 3 | 1 | **23** | **1** |
| UC17 | Realizar Entrega | 2 | 2 | 3 | 2 | **22** | **1** |
| UC07 | Aceitar/Recusar Pedido | 2 | 2 | 3 | 1 | **20** | 2 |
| UC03 | Acompanhar Status | 2 | 2 | 2 | 2 | **20** | 2 |
| UC06 | Registrar Pedido Manual | 2 | 2 | 2 | 2 | **20** | 2 |
| UC02 | Gerenciar Cliente/Endereços | 2 | 1 | 2 | 1 | **15** | 2 |
| UC08 | Cancelar Pedido | 1 | 2 | 2 | 1 | **15** | 2 |
| UC10 | Configurar Loja | 2 | 1 | 2 | 1 | **15** | 2 |
| UC21 | Configurar Branding | 2 | 1 | 2 | 1 | **15** | 2 |
| UC18 | Receber Pedido de Marketplace | 1 | 2 | 1 | 2 | **15** | 2 |
| UC19 | Atendimento via WhatsApp | 1 | 1 | 2 | 2 | **14** | 3 |
| UC12 | Atribuir Pedido a Entregador | 1 | 1 | 2 | 1 | **12** | 3 |
| UC14 | Consultar Dashboard | 1 | 1 | 2 | 1 | **12** | 3 |
| UC05 | Agendar Pedido | 1 | 1 | 1 | 1 | **10** | 3 |
| UC11 | Gerenciar Entregadores | 1 | 1 | 1 | 1 | **10** | 3 |
| UC13 | Gerenciar Flags/Bloqueio | 1 | 1 | 1 | 1 | **10** | 3 |
| UC15 | Gerenciar Compras | 1 | 1 | 1 | 1 | **10** | 3 |
| UC22 | Suspender/Reativar Tenant | 1 | 1 | 1 | 1 | **10** | 3 |
| UC23 | Gerenciar Assinatura (Billing) | 1 | 1 | 1 | 1 | **10** | 3 |

## 3. Escalonamento em ciclos
| Ciclo | Faixa | Casos de uso | Tema |
|---|---|---|---|
| **Ciclo 1** | ≥ 22 | UC20, UC09, UC01, UC04, UC16, UC17 | **Fundação multi-tenant + caminho-feliz do pedido** (alto risco/arquitetura) |
| **Ciclo 2** | 15–21 | UC07, UC03, UC06, UC02, UC08, UC10, UC21, UC18 | Completar o ciclo de vida, configuração e fluxos secundários |
| **Ciclo 3** | ≤ 14 | UC19, UC12, UC14, UC05, UC11, UC13, UC15, UC22, UC23 | Conveniências, gestão e itens opcionais |

## 4. Ciclo 1 — escopo e simplificações
O Ciclo 1 entrega o **fluxo de ponta a ponta de um tenant**, na forma **simplificada** (estratégia do §7 — "cenário principal simplificado primeiro"):

- **UC20 Provisionar Tenant** — base de multi-tenancy + **isolamento** (RF-38/39); sem isso nada roda por tenant.
- **UC09 Gerenciar Cardápio** — pré-requisito do pedido.
- **UC01 Fazer Pedido** — com captura **mínima** de cliente embutida (nome/telefone/endereço); UC02 completo fica no Ciclo 2.
- **UC04 Pagar Pedido** — **Pix via gateway + dinheiro**; demais meios depois (ataca cedo o maior risco de integração).
- **UC16 Acompanhar Produção (KDS)** — valida o RNF crítico de **latência ≤ 2 s** e a **EDA**.
- **UC17 Realizar Entrega** — entrega direta (sem atribuição formal; UC12 vem no Ciclo 3).
- *Aceite manual (UC07) é adiado* — no Ciclo 1 o pedido pago segue automaticamente à produção.

## 5. Justificativa (regra do Larman §7)
O Ciclo 1 concentra os itens de **maior pontuação**, que são exatamente os de **maior risco e impacto arquitetural**: integração de **pagamento** (UC04), **tempo real do KDS** (UC16) e **fundação multi-tenant/isolamento** (UC20). Resolver isso cedo reduz o risco do projeto — em vez de começar pelo que é fácil (cadastros, relatórios), que ficam nos ciclos seguintes.

> Rastreabilidade: a ordenação é coerente com as **Prioridades Iniciais (§5)** de [../requisitos_forneria_guadalupe.md](../requisitos_forneria_guadalupe.md), refinadas pelos critérios de arquitetura/risco.
