# Plano de Iteração — Ciclo 1 (Comanda / Forneria Guadalupe)

> Artefato do **Capítulo 8 (Larman, 1ª ed.) — "Começando um Ciclo de Desenvolvimento"**, complementado pelo **§7.5.1 / §7.6** (múltiplas versões de casos de uso complexos).
> Registra formalmente a **transição da fase Planejar e Elaborar para a fase iterativa Construir** e congela o escopo do Ciclo 1.

> **Nota de processo.** Este documento foi redigido **depois** dos artefatos de análise do Ciclo 1 ([10](10-modelo-conceitual.md), [11](11-mer-dicionario-dados.md), [12](12-diagramas-sequencia-sistema.md), [13](13-contratos-operacao.md)) — o cap. 8 havia sido saltado na sequência. É, portanto, um **registro retroativo** do ciclo: o escopo aqui declarado é o que efetivamente guiou aqueles artefatos, não uma decisão nova. Do Ciclo 2 em diante o plano de iteração precede a fase Analisar, como manda o §8.1.

## 1. Posição no processo (§8.1)

Larman descreve o ciclo de desenvolvimento como um laço de quatro atividades (Figura 8.1):

```
        ┌──────────────────────────────────────────────┐
        │            Ciclo de Desenvolvimento          │
        │                                              │
   ───► │  Iniciar / Sincronizar ──► Analisar ──►      │ ───►
        │        ▲                       │             │
        │        │                       ▼             │
        │     Construir ◄──────────── Projetar         │
        └──────────────────────────────────────────────┘
```

O §8.1 estabelece a ordem: as atividades que **abrem** o ciclo são de **gerência de projeto** e de **sincronização** dos artefatos com o código do ciclo anterior; só então se entra na **fase Analisar**, cuja primeira atividade é o **modelo conceitual** (cap. 9).

## 2. Pré-condições de entrada

O §8.1 pressupõe que a fase Planejar e Elaborar esteja completa e que os casos de uso tenham sido **identificados, classificados e agendados** — ao menos para os dois primeiros ciclos. Verificação:

| Pré-condição | Onde está | Situação |
|---|---|---|
| Requisitos compreendidos (funções e atributos) | [01](01-especificacao-requisitos.md), [06](06-especificacao-requisitos-ieee830.md) | ✅ |
| Casos de uso identificados e expandidos (UC01–UC23) | [06 §3.2.2–3.2.3](06-especificacao-requisitos-ieee830.md) | ✅ |
| Casos de uso classificados e ordenados | [09 §2](09-ranqueamento-escalonamento.md) | ✅ |
| Casos de uso agendados nos **dois primeiros** ciclos | [09 §3](09-ranqueamento-escalonamento.md) — Ciclos 1, 2 e 3 alocados | ✅ |
| Glossário iniciado | [02](02-glossario.md) | ✅ |

## 3. Janela de tempo do ciclo (§7.5.1)

O §7.5.1 supõe **agendamento de tempo rigidamente limitado**: o ciclo tem duração fixa e é o **escopo** que se ajusta a ela, nunca o contrário.

- **Duração adotada:** 4 semanas (valor de referência do próprio §7.5.1).
- **O que é congelado:** o escopo declarado no §5 abaixo. Requisito novo que surja durante o ciclo é registrado e alocado a um ciclo posterior — não entra neste.
- **Observação:** por ser projeto acadêmico conduzido por uma pessoa só, a janela é **nominal** — serve para dimensionar o escopo, não como compromisso de entrega em data.

## 4. Versões dos casos de uso do Ciclo 1 (§7.5.1)

O §7.5.1 manda estimar se o caso de uso **inteiro** cabe na janela; quando não cabe, ele é redefinido em **versões progressivamente mais complexas**, distribuídas por vários ciclos. Os seis casos de uso do Ciclo 1 são todos complexos demais para a versão completa, e por isso entram como **versão 1**:

| Caso de uso | Versão 1 cobre | Adiado para versões seguintes |
|---|---|---|
| **UC20** Provisionar Tenant | Cadastro do contratante, criação do tenant, resolução por domínio/subdomínio, isolamento de dados, acesso inicial (RF-36, RF-38, RF-39) | Branding completo (RF-37, UC21) · suspensão/reativação (RF-40, UC22) · billing (RF-41, UC23) |
| **UC09** Gerenciar Cardápio | CRUD de categorias e itens, marcação de esgotado, opções de customização e cálculo de preço (RF-01–RF-04) | Gestão avançada de combos e importação em massa |
| **UC01** Fazer Pedido | Pedido pela Web com carrinho, resumo, taxa por zona, validação de mínimo e cobertura, comprovante (RF-05 Web, RF-06, RF-07, RF-11, RF-12, RF-13) — com **captura mínima** de cliente embutida | Cadastro/histórico completo de cliente e múltiplos endereços (RF-09, RF-10, UC02) · pedido manual (UC06) · agendamento (RF-08, UC05) |
| **UC04** Pagar Pedido | **Pix via gateway com confirmação por webhook** e **dinheiro na entrega** (RF-15 parcial, RF-16) | Cartão e demais meios (restante do RF-15) · cadastro de formas de pagamento (RF-14, UC10) |
| **UC16** Acompanhar Produção (KDS) | Fila da cozinha em tempo real e avanço de etapa (RF-21); estimativa simples de tempo para o comprovante (RF-22 parcial) | Registro de tempos reais e alerta de SLA (RF-23) |
| **UC17** Realizar Entrega | Autenticação do entregador (RF-24), detalhes da entrega, início da entrega, baixa de pagamento e insucesso (RF-27, RF-28) | Atribuição formal a entregador (RF-25, UC12) · geração de rota (RF-26) · gestão de entregadores (UC11) |

## 5. Simplificações, objetivos e hipóteses (§7.6)

### 5.1 Simplificações

- Apenas **Pix (via gateway)** e **dinheiro na entrega**; sem cartão, vale ou carteira digital.
- **Sem aceite manual do pedido** — pagamento confirmado leva o pedido direto a *EmProducao* (UC07 é do Ciclo 2).
- **Captura mínima de cliente** (nome, telefone, endereço), sem conta, login ou histórico.
- **Sem notificação de status ao cliente** por WhatsApp (RF-19, UC03 — Ciclo 2).
- **Sem atendimento por WhatsApp** e sem recepção de marketplace (UC19, UC18).
- **Entrega direta**, sem atribuição formal de entregador nem rota.
- **Sem agendamento** de pedido para horário futuro.
- **Sem operação offline** — RNF-03 (offline parcial) fica fora do Ciclo 1.
- **Sem dashboard, relatórios, compras ou flags de risco** (UC13, UC14, UC15).
- **Um tenant e uma loja** em operação (a Forneria Guadalupe), embora o modelo já seja multi-tenant e multi-loja.
- Endereço tratado como **texto estruturado**, sem geocodificação nem cálculo de distância — a taxa vem da **zona** cadastrada.

### 5.2 Objetivos

O Ciclo 1 existe para **derrubar cedo os três maiores riscos** identificados no ranqueamento ([09 §5](09-ranqueamento-escalonamento.md)):

1. **Fundação multi-tenant com isolamento** — provar RF-38 e RF-39; sem isso nenhum outro ciclo roda.
2. **Integração de pagamento** — provar o webhook do gateway como **fonte da verdade** e **idempotente** (RF-15, RNF-03); é a integração externa mais arriscada.
3. **Tempo real do KDS** — provar a **latência ≤ 2 s** (RNF-01) e, com ela, a arquitetura de **eventos (EDA)** que sustenta todo o resto.

Além disso, entregar o **caminho-feliz de ponta a ponta** — do cardápio à baixa da entrega — para ter um sistema executável ao fim do ciclo.

### 5.3 Hipóteses

- O gateway de pagamento oferece **ambiente de testes** com Pix e reenvio de webhook (necessário para provar a idempotência).
- O reenvio de webhook pelo gateway é possível e **pode chegar fora de ordem ou duplicado** — o sistema não pode supor entrega única.
- A loja tem **conexão estável** durante o horário de operação (é o que permite adiar o RNF-03).
- O volume do piloto cabe em **uma instância** de cada serviço; escalabilidade (RNF-02) é validada em ciclo posterior.
- O cliente final acessa por **navegador móvel moderno** (RNF-06), sem necessidade de app nativo.
- As zonas de entrega e suas taxas são **cadastradas manualmente** pelo lojista e mudam com pouca frequência.

## 6. Atividades de abertura do ciclo (§8.1)

| Atividade | Situação no Ciclo 1 |
|---|---|
| Gerência: confirmar escopo e janela | ✅ §3 e §4 deste documento |
| Gerência: alocar o trabalho do ciclo | ✅ seis casos de uso, versão 1 |
| **Sincronizar** artefatos ↔ código do ciclo anterior | **Não se aplica** — não há ciclo anterior nem código. Ver §7. |
| Entrar na fase **Analisar** | ✅ §8 |

## 7. Sincronização de artefatos e código (§8.1)

O §8.1 é explícito: durante a fase de codificação de um ciclo, **os artefatos de projeto e o código invariavelmente divergem**, e reconciliá-los é uma atividade de abertura do ciclo seguinte — não um item opcional de "documentação".

No Ciclo 1 a atividade é vazia por falta de predecessor. Fica **registrada como obrigatória a partir do Ciclo 2**: antes de analisar o Ciclo 2, os diagramas do Ciclo 1 (modelo conceitual, DSS, contratos, classes de projeto) devem ser confrontados com o código efetivamente escrito e corrigidos onde divergirem.

## 8. Fase Analisar do Ciclo 1 — produtos

Entrada na Parte III do livro. Artefatos produzidos sob o escopo congelado acima:

| Cap. | Artefato | Arquivo |
|---|---|---|
| 9–11 | Modelo Conceitual (conceitos, associações, atributos) | [10-modelo-conceitual.md](10-modelo-conceitual.md) |
| 9–11 | MER, modelo lógico e dicionário de dados | [11-mer-dicionario-dados.md](11-mer-dicionario-dados.md) |
| 12 | Termos registrados no glossário | [02-glossario.md](02-glossario.md) |
| 13 | Diagramas de Sequência do Sistema e operações do sistema | [12-diagramas-sequencia-sistema.md](12-diagramas-sequencia-sistema.md) |
| 14 | Contratos de operação CO-01 a CO-07 | [13-contratos-operacao.md](13-contratos-operacao.md) |

## 9. Critérios de saída do ciclo

O Ciclo 1 se encerra quando:

1. O fluxo **cardápio → pedido → pagamento → produção → entrega** roda ponta a ponta para o tenant piloto.
2. O **isolamento por tenant** é demonstrável — nenhum dado de um tenant é alcançável por outro.
3. O **webhook de pagamento é idempotente** — reenvio da mesma confirmação não duplica pagamento nem estado do pedido (CO-03).
4. A **latência do KDS ≤ 2 s** é medida, não presumida.
5. Os artefatos de análise e de projeto do ciclo estão **sincronizados com o código** entregue (insumo da abertura do Ciclo 2, §7).

## 10. Rastreabilidade

- Ordenação e alocação em ciclos: [09-ranqueamento-escalonamento.md](09-ranqueamento-escalonamento.md) (cap. 7).
- Casos de uso expandidos e requisitos: [06-especificacao-requisitos-ieee830.md](06-especificacao-requisitos-ieee830.md).
- Escopo do Ciclo 2: UC07, UC03, UC06, UC02, UC08, UC10, UC21, UC18 — seu plano de iteração será redigido **antes** da respectiva fase Analisar.
