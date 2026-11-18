# Modelo Conceitual — Ciclo 1 (Comanda / Forneria Guadalupe)

> Artefato dos **Capítulos 9, 10 e 11 (Larman, 1ª ed.)** — Construindo um Modelo Conceitual · Associações · Atributos.
> Fase: **Analisar (1)**. Escopo: **casos de uso do Ciclo 1** ([09-ranqueamento-escalonamento.md](09-ranqueamento-escalonamento.md)) — UC20, UC09, UC01, UC04, UC16, UC17 — na forma simplificada.
> Regra de ouro (cap. 9): o modelo representa **coisas do mundo real do domínio**, não componentes de software. Não há métodos nem artefatos de software aqui.

![Modelo Conceitual — Ciclo 1](diagramas/MC-Ciclo1.png)

## 1. Identificação de conceitos (cap. 9)

Técnicas combinadas (§9.4): **Lista de Categorias de Conceitos** + **identificação de substantivos** nos casos de uso expandidos ([06 §3.2.3](06-especificacao-requisitos-ieee830.md)).

### 1.1 Conceitos candidatos por categoria

| Categoria (§9.4.1) | Candidatos no domínio Comanda |
|---|---|
| Transações | **Pedido**, **Pagamento**, **Entrega**, **BaixaDePagamento** |
| Linhas de itens de transações | **LinhaDeItem** |
| Especificações/descrições de coisas | **ItemDeCardapio**, **Combo**, **OpcaoDeCustomizacao** |
| Catálogos | **Cardapio**, **CategoriaDeCardapio**; o Cardapio também cataloga as **OpcaoDeCustomizacao** (revisão de 14/11, §5) |
| Lugares | **Loja**, **EnderecoDeEntrega**, **ZonaDeEntrega** |
| Papéis de pessoas | **Cliente**, **Entregador** |
| Organizações | **Tenant (Contratante)** |
| Eventos | **EtapaDeProducao** (avanço na cozinha), Entrega |
| Outros sistemas externos | **GatewayDePagamento** |
| Regras e estratégias | regra de preço do meio a meio (capturada em `OpcaoDeCustomizacao.regraDePreco`), pedido mínimo (atributo de `Loja`) |

### 1.2 Decisões de inclusão/exclusão (princípio do cartógrafo, §9.6.2)

| Candidato | Decisão | Justificativa |
|---|---|---|
| **Comanda impressa** | ❌ excluído | Relatório derivado do Pedido (mesmo caso do *Recibo*, §9.5.1); é backup do KDS, não conceito de domínio. |
| **KDS (painel)** | ❌ excluído | Artefato de software (§9.3.2). O que é do domínio é a **EtapaDeProducao** que ele exibe. |
| **Carrinho** | ❌ excluído | É o próprio **Pedido** em elaboração (status `EmMontagem`); dois símbolos para o mesmo conceito (§9.7). |
| **Webhook** | ❌ excluído | Mecanismo técnico de integração; o fato de domínio é a **confirmação do Pagamento** (atributo `status`). |
| **Rota** | ❌ excluído | Gerada por serviço externo de mapas; registrada como atributo `linkRota` de Entrega. |
| **Flag de risco** | ⏭ adiado (Ciclo 2) | Pertence a UC07/UC13 (aceite manual), fora do Ciclo 1. |
| **Branding, Assinatura/Plano** | ⏭ adiado (Ciclos 2–3) | UC21/UC23 fora do Ciclo 1. |
| **GatewayDePagamento** | ✅ incluído | Categoria "outros sistemas externos" (§9.4.1) — relevante ao domínio do pagamento. |
| **EtapaDeProducao** | ✅ incluído | Conceito-evento (válido mesmo com papel comportamental, §9.4); registra os tempos reais exigidos por RF-21/RF-23. |

### 1.3 Conceito de especificação (§9.9) — o coração do cardápio

Aplicação direta do padrão **EspecificaçãoDeProduto** do livro:

- **ItemDeCardapio** é a **especificação/descrição** (nome, descrição, preço, foto). Existe **independentemente de haver pedidos** — se nenhum pedido for feito, o preço da *Margherita* continua registrado.
- **LinhaDeItem** registra a venda de um item **dentro de um Pedido** (quantidade + preço congelado no momento da compra).
- No delivery **não existe estoque físico de instâncias** (a pizza é feita sob demanda), então não há conceito `Item` físico — a dupla *especificação × linha de transação* basta.
- Critérios do §9.9.2 atendidos: evita **perda de informação** e **duplicação** de descrição/preço a cada pedido.

## 2. Associações (cap. 10)

Critério (§10): registrar apenas associações **cujo conhecimento precisa ser preservado** ("precisa-conhecer"), priorizando as categorias *A é parte lógica de B*, *A está contido em B*, *A é registrado em B*. Associações deriváveis foram omitidas.

| Associação | Multiplicidade | Categoria (§10.4) |
|---|---|---|
| Tenant **Opera** Loja | 1 — 1 | A é organização de B *(Ciclo 1: mono-loja; multi-loja é evolução prevista)* |
| Loja **Define** ZonaDeEntrega | 1 — \* | A usa B (regra de frete) |
| Loja **Publica** Cardapio | 1 — 1 | A é parte lógica de B |
| Loja **Recebe** Pedido | 1 — \* | A é registrado em B |
| Cardapio **Organiza-se-em** CategoriaDeCardapio | 1 — \* | A está contido em B |
| CategoriaDeCardapio **Agrupa** ItemDeCardapio | 1 — \* | A está contido em B |
| Cardapio **Oferece** Combo | 1 — \* | A está contido em B |
| Combo **Composto-de** ItemDeCardapio | \* — 2..\* | A é parte de B |
| Cardapio **Cataloga** OpcaoDeCustomizacao | 1 — \* | A está contido em B *(catálogo de tamanhos, bordas, sabores do meio a meio e extras; revisão de 14/11)* |
| ItemDeCardapio **Admite** OpcaoDeCustomizacao | \* — \* | A é capaz de usar B |
| Cliente **Faz** Pedido | 1 — \* | A é transação de B |
| Cliente **Possui** EnderecoDeEntrega | 1 — \* | A possui B |
| Pedido **Contém** LinhaDeItem | 1 — 1..\* | A está contido em B (composição lógica) |
| LinhaDeItem **Registra-venda-de** ItemDeCardapio | \* — 1 | A é descrição de B (§9.9) |
| LinhaDeItem **Combina-com** ItemDeCardapio | \* — 0..1 | A usa B *(meio a meio: o 2º sabor é outro item; revisão de 16/11, §6)* |
| LinhaDeItem **Aplica** OpcaoDeCustomizacao | \* — \* | A usa B |
| Pedido **Entregue-em** EnderecoDeEntrega | \* — 0..1 | A usa B *(0..1: retirada não tem endereço)* |
| EnderecoDeEntrega **Situa-se-em** ZonaDeEntrega | \* — 1 | A está contido em B (determina a taxa) |
| Pedido **Pago-por** Pagamento | 1 — 0..1 | A é transação de B *(0..1: pedido em montagem ainda sem pagamento)* |
| Pagamento **Processado-por** GatewayDePagamento | \* — 0..1 | A é registrado em B *(0..1: dinheiro não passa pelo gateway)* |
| Pedido **Avança-por** EtapaDeProducao | 1 — \* | A é registrado em B (linha do tempo da produção) |
| Pedido **Cumprido-por** Entrega | 1 — 0..1 | A é transação de B *(0..1: retirada não gera entrega)* |
| Entrega **Conduzida-por** Entregador | \* — 1 | A é papel em B |
| Entrega **Registra** BaixaDePagamento | 1 — 0..1 | A é registrado em B *(0..1: insucesso não gera baixa)* |
| BaixaDePagamento **Dá-baixa-em** Pagamento | 0..1 — 1 | A é registrado em B (reconciliação) |

**Associações deliberadamente omitidas (deriváveis, §10.7):**
- *Pedido — ZonaDeEntrega*: derivável via `EnderecoDeEntrega`; a taxa vigente é congelada em `Pedido.taxaEntrega`.
- *Tenant — Pedido/Cardapio/…*: derivável via `Loja`. O **isolamento multi-tenant** (RF-38/39) é uma **partição**: todo conceito do modelo pertence, transitivamente, a exatamente um Tenant — decisão registrada como nota do modelo, não como N associações redundantes.

## 3. Atributos (cap. 11)

Diretrizes aplicadas (§11): atributos são **tipos de dados simples** (texto, número, data/hora, booleano); **nenhum atributo é usado como chave estrangeira** — relacionamentos são expressos por associações (§11.5); valores monetários usam o tipo puro **Quantia** (§11.4); derivados marcados com `/`.

| Conceito | Atributos |
|---|---|
| **Tenant** | nome, documento (CNPJ/CPF), dominio, status (`Ativo`/`Suspenso`), dataCadastro |
| **Loja** | nome, telefone, pedidoMinimo: Quantia, tempoPreparoPadraoMin, horarioFuncionamento, ultimoNumeroDoDia |
| **ZonaDeEntrega** | nome (bairro/zona), taxa: Quantia |
| **Cardapio** | regraMeioAMeio (`MaiorValor`/`Media`) *(revisão de 16/11)* |
| **CategoriaDeCardapio** | nome, ordemExibicao |
| **ItemDeCardapio** | nome, descricao, preco: Quantia *(preço "a partir de": o do menor tamanho)*, foto, disponivel: Booleano, admiteMeioAMeio: Booleano |
| **Combo** | nome, precoPromocional: Quantia |
| **OpcaoDeCustomizacao** | nome, tipo (`Tamanho`/`Borda`/`Extra`), precoAdicional: Quantia, faixa *(só tamanho: "Tradicionais", "Especiais")* |
| **Cliente** | nome, telefone |
| **EnderecoDeEntrega** | logradouro, numero, complemento, bairro, referencia |
| **Pedido** | numero, dataHoraCriacao, tipo (`Entrega`/`Retirada`), status, tempoEstimadoMin, taxaEntrega: Quantia *(congelada)*, observacao, formaDePagamento (`Pix`/`Dinheiro`), trocoPara: Quantia, /subtotal, /total |
| **LinhaDeItem** | quantidade, precoUnitario: Quantia *(congelado)*, observacao, /subtotalLinha |
| **Pagamento** | forma (`Pix`/`Dinheiro`/`Cartao`), valor: Quantia, status (`Pendente`/`Aprovado`/`PendenteRecebimento`/`Recebido`), trocoPara: Quantia, idTransacaoExterna |
| **EtapaDeProducao** | etapa (`Preparando`/`NoForno`/`Pronto`), iniciadaEm, concluidaEm, tempoPrevistoMin, /estourouSLA |
| **Entrega** | enviadaEm, linkDaEntrega, saiuEm, entregueEm, resultado (`Sucesso`/`Insucesso`), motivoInsucesso, linkRota |
| **Entregador** | nome, telefone *(WhatsApp que recebe a entrega)* |
| **BaixaDePagamento** | tipoBaixa (`JaPagoOnline`/`RecebidoDinheiro`), valorRecebido: Quantia, troco: Quantia, dataHora |
| **GatewayDePagamento** | nome |

**Notas de modelagem (cap. 11):**
- `precoUnitario` (LinhaDeItem) e `taxaEntrega` (Pedido) são **cópias congeladas** dos valores da especificação no momento da compra — o preço do cardápio pode mudar depois sem alterar pedidos passados (motivação idêntica à do §9.9).
- `Pedido.status` percorre `EmMontagem → AguardandoPagamento → EmProducao → Pronto → SaiuParaEntrega → Entregue` (+ `Cancelado`); no Ciclo 1 **não há aceite manual** (UC07 → Ciclo 2): pedido pago segue automático à produção. Domínios completos no [Dicionário de Dados](11-mer-dicionario-dados.md).
- Aplicada a regra do §9.6.3 (*"se não é número nem texto no mundo real, é conceito"*): **endereço**, **zona** e **customização** viraram conceitos, não atributos-texto de Pedido.

## 4. Rastreabilidade

| Fonte | Conceitos derivados |
|---|---|
| UC20 Provisionar Tenant | Tenant, Loja |
| UC09 Gerenciar Cardápio | Cardapio, CategoriaDeCardapio, ItemDeCardapio, Combo, OpcaoDeCustomizacao |
| UC01 Fazer Pedido | Pedido, LinhaDeItem, Cliente, EnderecoDeEntrega, ZonaDeEntrega |
| UC04 Pagar Pedido | Pagamento, GatewayDePagamento |
| UC16 Acompanhar Produção | EtapaDeProducao |
| UC17 Realizar Entrega | Entrega, Entregador, BaixaDePagamento |

## 5. Revisão de 14/11/2026 — sincronização com o projeto

O §14.17 do livro prevê que o trabalho posterior revele ajustes no modelo conceitual. Os [casos de uso reais](15-casos-de-uso-reais.md) e as [classes de projeto](17-classes-de-projeto.md) revelaram estes:

| Mudança | O que é, no mundo real | Por quê |
|---|---|---|
| **Cardapio Cataloga OpcaoDeCustomizacao** (1 — \*) | A lista de opções que a loja oferece: os tamanhos (Pequena, Média, Grande), as bordas (Catupiry, Catupiry com pimenta biquinho), os sabores aceitos no meio a meio e os extras. Cada item escolhe quais dessas opções admite (*Admite*). | Sem o catálogo, não havia de onde o item tirar as opções que admite (correção do DC-06, [17 §1.2](17-classes-de-projeto.md)). |
| Tipo de opção **`Tamanho`** e regra de preço **`PrecoFinal`** | O cardápio real cobra por tamanho: Tradicionais P R$ 43, M R$ 46, G R$ 49. A opção de tamanho tem o **preço final** do item naquele tamanho e substitui o preço base. | O modelo do Ciclo 1 não tinha tamanho ([15 §5](15-casos-de-uso-reais.md)). |
| **ItemDeCardapio.preco** = preço "a partir de" | É o preço do menor tamanho, mostrado no cartão do produto. | Consequência do tamanho como opção. |
| **Loja.ultimoNumeroDoDia** | O último número de comanda usado no dia. O próximo pedido recebe o seguinte, e a contagem recomeça a cada dia. | O número do pedido é "sequencial diário por loja"; alguém precisa saber qual foi o último (DC-14, mensagem 3.2). |
| **Pedido.formaDePagamento** e **Pedido.trocoPara** | O que o cliente escolheu no checkout: Pix ou Dinheiro e, no dinheiro, para quanto precisa de troco. | Entre `definirPagamento` e `confirmarPedido` o Pagamento ainda não existe, e a escolha precisava ficar em algum lugar. O Pagamento nasce na confirmação com esses valores ([CO-02](13-contratos-operacao.md)). |
| **Entrega.enviadaEm** e **Entrega.linkDaEntrega** | O momento em que a loja mandou a entrega ao WhatsApp do entregador e o link único que ele abre, sem login. | Entrega por link ([15 §2](15-casos-de-uso-reais.md), decisão 4). A Entrega passa a nascer no envio; `saiuEm` só é preenchido quando o entregador toca em "Saí para entrega". |
| **Entregador.telefone** = WhatsApp de envio | O número que recebe a mensagem da entrega. | Deixa de ser login por telefone e PIN no Ciclo 1. |

## 6. Revisão de 16/11/2026 — o que a construção revelou

Ao programar o preço do meio a meio (fase Construir, §23.2.1 do Larman: "serão descobertos e resolvidos problemas com os detalhes"), o modelo mostrou um furo. A opção "meio a meio" tinha um preço fixo para o 2º sabor, mas no cardápio real o preço do 2º sabor muda com o tamanho. Decisão do dono do produto: **o 2º sabor é outro item do cardápio**.

| Mudança | O que é, no mundo real | Por quê |
|---|---|---|
| **LinhaDeItem Combina-com ItemDeCardapio** (\* — 0..1) | O 2º sabor de uma pizza meio a meio: meia Calabresa, meia Guadalupe. | O preço do 2º sabor depende do tamanho e da faixa dele. Só o próprio item sabe esse preço. |
| **Cardapio.regraMeioAMeio** (`MaiorValor`/`Media`) | Como a loja cobra o meio a meio. A Forneria cobra o sabor mais caro. | Era um atributo de cada opção; é uma regra da loja. |
| **ItemDeCardapio.admiteMeioAMeio** | Se o item pode ser um dos sabores: pizza pode, bebida não. | Substitui a opção do tipo `MeioAMeio`. |
| **OpcaoDeCustomizacao.faixa**; tipo `MeioAMeio` e atributo `regraDePreco` saem | A faixa agrupa os tamanhos de uma linha de preço: Tradicionais (P 43, M 46, G 49) e Especiais (P 60, M 64, G 69). O tamanho dá o preço final; borda e extra somam. | O 2º sabor acha "o mesmo tamanho" na faixa dele pelo nome ("Média"). Sem regra própria por opção, o tipo já diz como aplicar o preço. |

Exemplo: meia Calabresa (Tradicionais) + meia Guadalupe (Especiais), tamanho Média, borda Catupiry: Calabresa M = R$ 46, Guadalupe M = R$ 64, vale o mais caro = R$ 64, + R$ 10 da borda = **R$ 74**.

> **Próximos artefatos que derivam deste:** [MER + Dicionário de Dados](11-mer-dicionario-dados.md) · [DSS](12-diagramas-sequencia-sistema.md) · [Contratos](13-contratos-operacao.md).
> Fonte do diagrama: [diagramas/src/MC-Ciclo1.puml](diagramas/src/MC-Ciclo1.puml).
