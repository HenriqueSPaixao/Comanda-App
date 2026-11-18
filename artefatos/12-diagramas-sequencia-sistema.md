# Diagramas de Sequência do Sistema (DSS) — Ciclo 1 (Comanda / Forneria Guadalupe)

> Artefato do **Capítulo 13 (Larman, 1ª ed.)** — Comportamento do Sistema: Diagramas de Sequência do Sistema. Item **2.6b** do [Plano de Artefatos](04-plano-de-artefatos.md).
> O sistema é tratado como **caixa-preta** (`:Sistema`): mostra-se **o que** os atores pedem (operações do sistema) e o que recebem — **não** os objetos internos (isso é o cap. 17, fase Projetar).
> Um DSS por **curso típico** de cada caso de uso do **Ciclo 1** ([09-ranqueamento](09-ranqueamento-escalonamento.md)); os cursos alternativos relevantes aparecem como notas.

## 1. DSS por caso de uso

| Caso de uso | Diagrama | Fonte |
|---|---|---|
| UC01 — Fazer Pedido | ![DSS UC01](diagramas/DSS-UC01.png) | [src](diagramas/src/DSS-UC01.puml) |
| UC04 — Pagar Pedido (Pix/webhook) | ![DSS UC04](diagramas/DSS-UC04.png) | [src](diagramas/src/DSS-UC04.puml) |
| UC09 — Gerenciar Cardápio | ![DSS UC09](diagramas/DSS-UC09.png) | [src](diagramas/src/DSS-UC09.puml) |
| UC16 — Acompanhar Produção (KDS) | ![DSS UC16](diagramas/DSS-UC16.png) | [src](diagramas/src/DSS-UC16.puml) |
| UC17 — Realizar Entrega | ![DSS UC17](diagramas/DSS-UC17.png) | [src](diagramas/src/DSS-UC17.puml) |
| UC20 — Provisionar Tenant | ![DSS UC20](diagramas/DSS-UC20.png) | [src](diagramas/src/DSS-UC20.puml) |

## 2. Operações do sistema identificadas (§13)

Cada mensagem ator→sistema dos DSS é uma **operação do sistema**; são elas que recebem [**Contratos** (cap. 14)](13-contratos-operacao.md).

| # | Operação do sistema | Ator | UC | Contrato |
|---|---|---|---|:--:|
| O1 | `iniciarPedido()` | Cliente | UC01 | — |
| O2 | `adicionarItem(item, qtd, customizações, obs)` | Cliente | UC01 | ✅ CO-01 |
| O2b | `removerItem(linha)` | Cliente | UC01 (RF-06) | — |
| O3 | `definirEntrega(tipo, endereço, contato)` | Cliente | UC01 | — |
| O4 | `definirPagamento(forma, trocoPara)` | Cliente | UC01/UC04 | — |
| O5 | `confirmarPedido()` | Cliente | UC01 | ✅ CO-02 |
| O6 | `confirmarPagamento(idTransacao)` *(webhook)* | Gateway | UC04 | ✅ CO-03 |
| O7 | `consultarCardapio()` · `salvarCategoria(…)` · `salvarItem(…)` · `marcarEsgotado(item)` | Operador | UC09 | ✅ CO-04 (marcarEsgotado) |
| O8 | `consultarFilaDeProducao()` | Cozinha | UC16 | — (consulta) |
| O9 | `avancarEtapa(pedido)` | Cozinha | UC16 | ✅ CO-05 |
| O10 | `enviarEntrega(pedido, nomeEntregador, telefoneEntregador)` | Operador | UC17 | — |
| O10b | `abrirEntrega(token)` · `iniciarEntrega(token)` | Entregador | UC17 | — |
| O11 | `registrarBaixa(token, valorRecebido, troco)` | Entregador | UC17 | ✅ CO-06 |
| O12 | `registrarInsucesso(token, motivo)` | Entregador | UC17 | — |
| O13 | `provisionarTenant(dadosContratante, domínio)` | Provedor | UC20 | ✅ CO-07 |
| O14 | `definirAcessoInicial(contratante)` | Provedor | UC20 | — |
| O15 | `registrarRetirada(pedido, valorRecebido, troco)` | Operador | UC16 (retirada) | — |

> Critério de seleção dos contratos: operações que **criam/modificam estado de domínio** com pós-condições não-óbvias (§14.3). Consultas e operações triviais dispensam contrato.

## 3. Observações de análise

- **UC04** tem um ator não-humano iniciando operação: o **Gateway** chama `confirmarPagamento` via webhook — é a **fonte da verdade** do pagamento online (RF-15), e deve ser **idempotente** (reenvio do webhook não duplica confirmação).
- **UC16**: `avancarEtapa` é a operação que sustenta o RNF de **latência ≤ 2 s** do KDS e dispara os **eventos de status** (EDA) — rastreado no atributo de sistema correspondente do [SRS](06-especificacao-requisitos-ieee830.md).
- **Sincronização com o projeto (14/11/2026):** os casos de uso reais ([15](15-casos-de-uso-reais.md)) mudaram três DSS. **UC17** segue o UC17 reescrito em 13/11: o operador envia a entrega pelo WhatsApp (`enviarEntrega`) e o entregador usa o **link único** (`token`) no lugar de `autenticar(telefone, PIN)`. **UC09** ganhou `salvarCategoria`, porque a versão 1 inclui o cadastro de categorias ([14 §4](14-plano-iteracao-ciclo1.md)). **UC01**: `definirEntrega` leva o `contato` (nome e telefone), a captura mínima de cliente.
- **Construção (16/11/2026):** decisões do dono do produto acrescentaram `removerItem` (RF-06: o carrinho também remove) e `registrarRetirada` (o balcão marca que o cliente retirou; o pronto sai da faixa do KDS). Desenhos em [16](16-diagramas-colaboracao.md), DC-27 a DC-29.
- No Ciclo 1 **não há operação `aceitarPedido`** — o aceite manual (UC07) entra no Ciclo 2; pagamento confirmado leva o pedido direto a `EmProducao` (simplificação registrada no [09-ranqueamento §4](09-ranqueamento-escalonamento.md)).
