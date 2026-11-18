# Contratos de Operação — Ciclo 1 (Comanda / Forneria Guadalupe)

> Artefato do **Capítulo 14 (Larman, 1ª ed.)** — Comportamento do Sistema: Contratos. Item **2.7d** do [Plano de Artefatos](04-plano-de-artefatos.md) *(a disciplina cita "cap. 11", que é a numeração da 3ª ed.)*.
> Um contrato por **operação do sistema** relevante identificada nos [DSS](12-diagramas-sequencia-sistema.md). Pós-condições no estilo do §14: **instâncias criadas/excluídas · associações formadas/quebradas · atributos modificados** — descritas no **passado**, sobre os conceitos do [Modelo Conceitual](10-modelo-conceitual.md).

## Formato (Larman §14.2)

`Nome · Responsabilidades · Tipo · Referências Cruzadas · Anotações · Exceções · Saída · Pré-condições · Pós-condições`

---

## CO-01 — adicionarItem

| Seção | Conteúdo |
|---|---|
| **Nome** | `adicionarItem(item: ItemDeCardapio, qtd: Inteiro, customizações: Lista, obs: Texto)` |
| **Responsabilidades** | Registrar um item (e suas customizações) no pedido em montagem e atualizar o subtotal. |
| **Tipo** | Sistema |
| **Ref. cruzadas** | RF-01, RF-04, RF-05; UC01; DSS-UC01 |
| **Anotações** | Preço cobrado = preço do tamanho (ou do item) + regra do meio a meio (o 2º sabor é outro item, no mesmo tamanho; maior valor ou média, conforme o cardápio) + bordas e extras. *(Revisado na construção, 16/11.)* |
| **Exceções** | Item indisponível (`disponivel = falso`) → rejeitar. Quantidade < 1 → rejeitar. Customização não admitida pelo item → rejeitar. |
| **Saída** | Subtotal atualizado. |
| **Pré-condições** | Existe um Pedido em `EmMontagem` para a sessão; o item pertence ao Cardápio da Loja do tenant corrente. |
| **Pós-condições** | • Uma **LinhaDeItem** `li` foi **criada**.<br>• `li` foi **associada** ao Pedido corrente (*Contém*) e ao ItemDeCardapio (*Registra-venda-de*).<br>• `li.quantidade`, `li.observacao` foram **definidos**; `li.precoUnitario` recebeu **cópia congelada** do preço vigente.<br>• Para cada customização escolhida, a **associação** `li`—OpcaoDeCustomizacao (*Aplica*) foi **formada**, com preço cobrado congelado.<br>• No meio a meio, a **associação** `li`—ItemDeCardapio do 2º sabor (*Combina-com*) foi **formada**. |

## CO-02 — confirmarPedido

| Seção | Conteúdo |
|---|---|
| **Nome** | `confirmarPedido()` |
| **Responsabilidades** | Validar as regras de entrega e efetivar o pedido, gerando número, tempo estimado e o registro de pagamento. |
| **Tipo** | Sistema |
| **Ref. cruzadas** | RF-06, RF-07, RF-11, RF-12, RF-13, RF-14; UC01, UC04; DSS-UC01 |
| **Anotações** | A taxa é da ZonaDeEntrega do endereço, **congelada** no pedido. Pix: cobrança solicitada ao gateway. |
| **Exceções** | Endereço fora de cobertura → rejeitar. `subtotal < Loja.pedidoMinimo` (tipo Entrega) → rejeitar, informando o valor faltante. Pedido sem linhas → rejeitar. |
| **Saída** | Comprovante com número do pedido e tempo estimado; instruções de pagamento (QR Pix), se online. |
| **Pré-condições** | Pedido em `EmMontagem` com ≥ 1 LinhaDeItem; tipo, endereço (se entrega) e forma de pagamento definidos. |
| **Pós-condições** | • `Pedido.numero`, `Pedido.dataHoraCriacao`, `Pedido.tempoEstimadoMin` foram **definidos**; `Pedido.taxaEntrega` recebeu **cópia congelada** da taxa da zona (0 se retirada).<br>• Um **Pagamento** `p` foi **criado** e **associado** ao Pedido (*Pago-por*), com `p.valor = total`.<br>• Se forma online: `p` foi **associado** ao GatewayDePagamento (*Processado-por*), `p.status = Pendente` e `Pedido.status = AguardandoPagamento`.<br>• Se dinheiro: `p.status = PendenteRecebimento`, `p.trocoPara` **definido** e `Pedido.status = EmProducao` *(Ciclo 1: sem aceite manual)*. |

## CO-03 — confirmarPagamento *(webhook)*

| Seção | Conteúdo |
|---|---|
| **Nome** | `confirmarPagamento(idTransacao: Texto)` |
| **Responsabilidades** | Registrar a confirmação **oficial** do pagamento online e liberar o pedido para produção. |
| **Tipo** | Sistema |
| **Ref. cruzadas** | RF-15, RF-16; UC04; DSS-UC04 |
| **Anotações** | **Fonte da verdade**: só o webhook confirma — comprovante do cliente nunca. **Idempotente**: reprocessar o mesmo `idTransacao` não altera nada (glossário: Idempotência). |
| **Exceções** | `idTransacao` desconhecido → registrar e alertar o operador. Pagamento já `Aprovado` → ignorar (idempotência). |
| **Saída** | Reconhecimento ao gateway; notificação ao cliente. |
| **Pré-condições** | Existe Pagamento com `idTransacaoExterna = idTransacao` e `status = Pendente`. |
| **Pós-condições** | • `Pagamento.status` passou a **`Aprovado`**.<br>• `Pedido.status` passou a **`EmProducao`**.<br>• O evento de status foi disparado (notificação ao cliente / KDS). |

## CO-04 — marcarEsgotado

| Seção | Conteúdo |
|---|---|
| **Nome** | `marcarEsgotado(item: ItemDeCardapio)` |
| **Responsabilidades** | Retirar o item da vitrine ("esgotado hoje") sem removê-lo do cardápio. |
| **Tipo** | Sistema |
| **Ref. cruzadas** | RF-03, RF-04; UC09, UC01 (linha 2); DSS-UC09 |
| **Anotações** | Pedidos já confirmados com o item **não** são afetados (preço congelado na linha). |
| **Exceções** | Item inexistente no cardápio da loja → rejeitar. |
| **Saída** | Confirmação da indisponibilidade. |
| **Pré-condições** | Operador autenticado no tenant; item pertence ao cardápio da sua loja. |
| **Pós-condições** | • `ItemDeCardapio.disponivel` passou a **`falso`** *(nenhuma instância criada ou excluída — a especificação permanece, §9.9)*. |

## CO-05 — avancarEtapa

| Seção | Conteúdo |
|---|---|
| **Nome** | `avancarEtapa(pedido: Pedido)` |
| **Responsabilidades** | Registrar o avanço do pedido na produção (Preparando → NoForno → Pronto) com tempos reais. |
| **Tipo** | Sistema |
| **Ref. cruzadas** | RF-21, RF-23; UC16, UC17; DSS-UC16; RNF latência ≤ 2 s |
| **Anotações** | Cada avanço dispara o **evento de status** (EDA) que atualiza KDS e cliente em tempo real. |
| **Exceções** | Pedido não está `EmProducao`/etapas esgotadas → rejeitar. |
| **Saída** | Fila atualizada com tempos e alertas de SLA. |
| **Pré-condições** | `Pedido.status = EmProducao` (ou `Pronto` pendente de despacho); existe etapa corrente aberta ou é o primeiro avanço. |
| **Pós-condições** | • A EtapaDeProducao corrente (se havia) teve `concluidaEm` **definido**.<br>• Uma nova **EtapaDeProducao** foi **criada** e **associada** ao Pedido (*Avança-por*), com `iniciadaEm = agora` e `tempoPrevistoMin` da configuração — **exceto** no último avanço, em que `Pedido.status` passou a **`Pronto`**.<br>• O evento de mudança de status foi publicado. |

## CO-06 — registrarBaixa

| Seção | Conteúdo |
|---|---|
| **Nome** | `registrarBaixa(pedido: Pedido, valorRecebido: Quantia, troco: Quantia)` |
| **Responsabilidades** | Concluir a entrega registrando a baixa do pagamento para reconciliação. |
| **Tipo** | Sistema |
| **Ref. cruzadas** | RF-16, RF-26, RF-27, RF-28; UC17, UC04; DSS-UC17 |
| **Anotações** | Pagamento online: baixa é só confirmação de entrega (`JaPagoOnline`, valorRecebido = 0). Dinheiro: registra recebimento e troco. |
| **Exceções** | Entrega não iniciada (`saiuEm` nulo) → rejeitar. Pagamento online ainda `Pendente` → rejeitar (não deveria ter saído). |
| **Saída** | Confirmação de fechamento do pedido. |
| **Pré-condições** | Existe Entrega em curso para o pedido (`saiuEm` definido, `resultado` nulo). |
| **Pós-condições** | • Uma **BaixaDePagamento** `b` foi **criada** e **associada** à Entrega (*Registra*) e ao Pagamento (*Dá-baixa-em*); `b.tipoBaixa`, `b.valorRecebido`, `b.troco`, `b.dataHora` **definidos**.<br>• Se dinheiro: `Pagamento.status` passou a **`Recebido`**.<br>• `Entrega.entregueEm` **definido**; `Entrega.resultado = Sucesso`.<br>• `Pedido.status` passou a **`Entregue`** (evento de status publicado). |

## CO-07 — provisionarTenant

| Seção | Conteúdo |
|---|---|
| **Nome** | `provisionarTenant(dadosContratante, dominio: Texto)` |
| **Responsabilidades** | Criar um novo contratante com espaço de dados isolado e roteamento por domínio. |
| **Tipo** | Sistema |
| **Ref. cruzadas** | RF-36, RF-38, RF-39; UC20; DSS-UC20 |
| **Anotações** | Fundação do multi-tenancy: **todo** dado subsequente do tenant fica isolado (partição do modelo — nota do [Modelo Conceitual §2](10-modelo-conceitual.md)). |
| **Exceções** | `dominio` já em uso → rejeitar e solicitar outro. Documento inválido → rejeitar. |
| **Saída** | Identificação do tenant criado e endereço de acesso. |
| **Pré-condições** | Solicitante é o Provedor da plataforma (autenticado). |
| **Pós-condições** | • Um **Tenant** `t` foi **criado** com `t.nome`, `t.documento`, `t.dominio` **definidos**, `t.status = Ativo`, `t.dataCadastro = agora`.<br>• Uma **Loja** foi **criada** e **associada** a `t` (*Opera*), com um **Cardapio** vazio **criado** e **associado** (*Publica*).<br>• O espaço de dados isolado do tenant foi estabelecido (RF-38/39). |

---

> **Rastreabilidade:** DSS → operações → contratos em [12 §2](12-diagramas-sequencia-sistema.md). Estes contratos são a entrada da fase **Projetar** (cap. 15+): cada pós-condição vira responsabilidade de objetos nos [diagramas de colaboração](16-diagramas-colaboracao.md) (cap. 17). A verificação pós-condição → mensagem está em [16 §6](16-diagramas-colaboracao.md).
