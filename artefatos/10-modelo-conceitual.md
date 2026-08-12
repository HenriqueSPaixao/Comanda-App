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
| Catálogos | **Cardapio**, **CategoriaDeCardapio** |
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
| ItemDeCardapio **Admite** OpcaoDeCustomizacao | \* — \* | A é capaz de usar B |
| Cliente **Faz** Pedido | 1 — \* | A é transação de B |
| Cliente **Possui** EnderecoDeEntrega | 1 — \* | A possui B |
| Pedido **Contém** LinhaDeItem | 1 — 1..\* | A está contido em B (composição lógica) |
| LinhaDeItem **Registra-venda-de** ItemDeCardapio | \* — 1 | A é descrição de B (§9.9) |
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
| **Loja** | nome, telefone, pedidoMinimo: Quantia, tempoPreparoPadraoMin, horarioFuncionamento |
| **ZonaDeEntrega** | nome (bairro/zona), taxa: Quantia |
| **Cardapio** | *(sem atributos — válido, §9.4: papel estrutural)* |
| **CategoriaDeCardapio** | nome, ordemExibicao |
| **ItemDeCardapio** | nome, descricao, preco: Quantia, foto, disponivel: Booleano |
| **Combo** | nome, precoPromocional: Quantia |
| **OpcaoDeCustomizacao** | nome, tipo (`Borda`/`MeioAMeio`/`Extra`), precoAdicional: Quantia, regraDePreco (`MaiorValor`/`Media`/`Fixo`) |
| **Cliente** | nome, telefone |
| **EnderecoDeEntrega** | logradouro, numero, complemento, bairro, referencia |
| **Pedido** | numero, dataHoraCriacao, tipo (`Entrega`/`Retirada`), status, tempoEstimadoMin, taxaEntrega: Quantia *(congelada)*, observacao, /subtotal, /total |
| **LinhaDeItem** | quantidade, precoUnitario: Quantia *(congelado)*, observacao, /subtotalLinha |
| **Pagamento** | forma (`Pix`/`Dinheiro`/`Cartao`), valor: Quantia, status (`Pendente`/`Aprovado`/`PendenteRecebimento`/`Recebido`), trocoPara: Quantia, idTransacaoExterna |
| **EtapaDeProducao** | etapa (`Preparando`/`NoForno`/`Pronto`), iniciadaEm, concluidaEm, tempoPrevistoMin, /estourouSLA |
| **Entrega** | saiuEm, entregueEm, resultado (`Sucesso`/`Insucesso`), motivoInsucesso, linkRota |
| **Entregador** | nome, telefone |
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

> **Próximos artefatos que derivam deste:** [MER + Dicionário de Dados](11-mer-dicionario-dados.md) · [DSS](12-diagramas-sequencia-sistema.md) · [Contratos](13-contratos-operacao.md).
> Fonte do diagrama: [diagramas/src/MC-Ciclo1.puml](diagramas/src/MC-Ciclo1.puml).
