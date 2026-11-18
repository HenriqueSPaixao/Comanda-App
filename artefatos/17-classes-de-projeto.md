# Visibilidade e Classes de Projeto — Ciclo 1 (Comanda / Forneria Guadalupe)

> Artefato dos **Capítulos 20 e 21 (Larman, 1ª ed.)**: Determinando a Visibilidade · Diagramas de Classes de Projeto. Cobre o item **2.7b** (diagrama de classes para cada componente) do [Plano de Artefatos](04-plano-de-artefatos.md). Cada serviço do Ciclo 1 é um componente.
> Entradas (§21.2): [diagramas de colaboração](16-diagramas-colaboracao.md), de onde saem as classes e os métodos, e [modelo conceitual](10-modelo-conceitual.md), de onde saem os atributos.

## 1. Visibilidade (cap. 20)

"Para um objeto A enviar uma mensagem a um objeto B, B deve ser visível para A" (§20.3). O livro dá quatro formas de A enxergar B:

| Tipo | Quando existe | Duração |
|---|---|---|
| **Atributo** | B é atributo de A | enquanto A e B existirem |
| **Parâmetro** | B chega como parâmetro de um método de A | durante o método |
| **Local** | B é variável local de um método de A: criado ali ou recebido como retorno de outra mensagem | durante o método |
| **Global** | B é visível de qualquer lugar | permanente |

**Decisões**
- **Nenhuma visibilidade global.** O §20.3.4 a chama de "menos desejável". Repositórios, serviços remotos, publicador de eventos e canais entram no controlador do serviço quando ele é construído. Isso dá visibilidade **por atributo**.
- **Parâmetro que vira atributo** (Figura 20.4): o EnderecoDeEntrega recebe a ZonaDeEntrega na criação e a guarda; a Entrega faz o mesmo com o Entregador.
- **Local por retorno** (§20.3.3, item 2): é como o controlador alcança os objetos que pede aos repositórios.

### 1.1 Visibilidade de cada ligação dos diagramas de colaboração

A coluna "No diagrama de classes" aplica os passos 6 a 8 do §21.6: visibilidade por atributo vira **associação com seta de navegação**, e as demais viram **dependência** (linha tracejada).

| Serviço | De → Para | Visibilidade | No diagrama de classes | Diagramas |
|---|---|---|---|---|
| Plataforma | ControladorDaPlataforma → RepositorioDeTenants, PublicadorDeEventos | atributo | associação | DC-01, DC-02 |
| | ControladorDaPlataforma → Tenant | local (criado ou devolvido por `obter`) | dependência | DC-01, DC-02 |
| | Tenant → ContaDeAcesso | atributo (o tenant cria e guarda) | associação | DC-02 |
| Cardápio | ControladorDoCardapio → RepositorioDeCardapios | atributo | associação | DC-03 a DC-08 |
| | ControladorDoCardapio → Cardapio, ItemDeCardapio | local | dependência | DC-03 a DC-08 |
| | Cardapio → CategoriaDeCardapio | atributo (coleção) | associação | DC-04 a DC-07 |
| | Cardapio → OpcaoDeCustomizacao | atributo (catálogo de opções) | associação | DC-06 |
| | CategoriaDeCardapio → ItemDeCardapio | atributo (coleção) | associação | DC-04, DC-06, DC-07 |
| | ItemDeCardapio → OpcaoDeCustomizacao | atributo (opções admitidas) | associação | DC-06, DC-08 |
| | ItemDeCardapio → ItemCotado | local (cria e devolve) | dependência | DC-08 |
| Pedidos | ControladorDePedidos → os dois repositórios, CardapioRemoto, PagamentosRemoto, PublicadorDeEventos, CanalTempoReal | atributo | associação | DC-09 a DC-15 |
| | ControladorDePedidos → Loja, Pedido | local | dependência | DC-09 a DC-15 |
| | Loja → ZonaDeEntrega | atributo (coleção) | associação | DC-12 |
| | Loja → Pedido | local (`novoPedido`) e parâmetro (`confirmar`, `faltaParaMinimo`, `tempoEstimado`) | dependência | DC-10, DC-12 a DC-14 |
| | Pedido → LinhaDeItem, Cliente, EnderecoDeEntrega | atributo | associação | DC-11 a DC-14 |
| | EnderecoDeEntrega → ZonaDeEntrega | parâmetro que vira atributo | associação | DC-12 a DC-14 |
| | Pedido → ItemCotado, Cobranca · LinhaDeItem → ItemCotado | parâmetro | dependência | DC-11, DC-14 |
| Pagamentos | ControladorDePagamentos → RepositorioDePagamentos, AdaptadorDoGateway, PublicadorDeEventos | atributo | associação | DC-16 a DC-18 |
| | ControladorDePagamentos → Pagamento, TransacaoPix, Cobranca | local | dependência | DC-16, DC-17 |
| Cozinha | ControladorDaCozinha → RepositorioDeFilas, CanalTempoReal, PublicadorDeEventos | atributo | associação | DC-19 a DC-21 |
| | ControladorDaCozinha → FilaDeProducao | local | dependência | DC-19 a DC-21 |
| | FilaDeProducao → ComandaDeProducao | atributo (lista ordenada) | associação | DC-19 a DC-21 |
| | ComandaDeProducao → EtapaDeProducao | atributo (coleção; a corrente é a última aberta) | associação | DC-20, DC-21 |
| Entregas | ControladorDeEntregas → PedidosRemoto, os dois repositórios, CanalDeEnvio, PublicadorDeEventos | atributo | associação | DC-22 a DC-26 |
| | ControladorDeEntregas → Entrega, Entregador, ResumoParaEntrega | local | dependência | DC-22 a DC-26 |
| | Entrega → Entregador | parâmetro que vira atributo | associação | DC-22 |
| | Entrega → BaixaDePagamento | atributo (a entrega cria e guarda) | associação | DC-25 |
| | Entrega → ResumoParaEntrega | parâmetro (copia os dados) | dependência | DC-22 |

### 1.2 Lacunas encontradas e corrigidas

A verificação achou três mensagens enviadas sem visibilidade. Os diagramas foram corrigidos e regerados:

| Diagrama | Problema | Correção |
|---|---|---|
| **DC-21** avancarEtapa | A comanda cria a nova etapa com o tempo previsto da configuração, mas nada lhe dava acesso a essa configuração. | A mensagem 2.2 passa `temposPrevistos` como parâmetro. |
| **DC-06** salvarItem | O item precisa se ligar às opções admitidas, mas nenhum objeto do diagrama alcançava as opções. | O Cardápio guarda o catálogo de opções. A mensagem 2.2 busca as opções e as passa à categoria e ao item. |
| **DC-07** marcarEsgotado | Usava um índice de itens no Cardápio que o DC-06 nunca atualizava. | `item(idItem)` percorre as categorias (2.1\*, 2.2\*); o índice saiu. |

## 2. Como os diagramas de classes foram feitos (§21.6)

| Passo | Aplicação |
|---|---|
| 1. Identificar as classes nos diagramas de interação | todas as classes que aparecem em DC-01 a DC-26 |
| 2. Desenhá-las | um diagrama por serviço (§3) |
| 3. Copiar os atributos do modelo conceitual | atributos do [10 §3](10-modelo-conceitual.md), mais os que o projeto exigiu (§4) |
| 4. Acrescentar os métodos | toda mensagem recebida por uma classe nos DCs vira método dela (§21.8.2) |
| 5. Acrescentar tipos | tipos do [glossário](02-glossario.md) e as enumerações do §5 |
| 6–7. Associações com navegação | as visibilidades por atributo do §1.1 |
| 8. Dependências | as visibilidades por parâmetro e locais do §1.1 |

**Convenções de notação**
- Atributos privados (`-`) e métodos públicos (`+`), como na Figura 21.13 (§21.9).
- Ficam fora dos diagramas:
  - **construtores e `criar`**, como recomenda o §21.8.4;
  - **métodos de acesso** (o §21.8.5), por exemplo a taxa da zona;
  - **métodos das coleções** (`buscar`, `adicionar`, `proxima`), que pertencem à coleção e não à classe do elemento (§21.8.6).
- `«dado»` marca um objeto de valor: só dados, sem comportamento, que pode viajar entre serviços.
- As visões e resumos devolvidos às telas (`VisaoDoCardapio`, `VisaoDaFila`, `VisaoDaEntrega` e outros) e os dados de entrada (`DadosDoItem`, `DadosDoEndereco` e outros) aparecem só como tipos, para não poluir os diagramas. A lista está no §5.

## 3. Diagramas de classes por serviço

### 3.1 Plataforma

![Classes — Plataforma](diagramas/CLS-01-plataforma.png)

### 3.2 Cardápio

O tamanho (P/M/G) foi resolvido no projeto como uma `OpcaoDeCustomizacao` do tipo `Tamanho`, com a regra `PrecoFinal`, que troca o preço base. `ItemDeCardapio.preco` é o preço "a partir de".

![Classes — Cardápio](diagramas/CLS-02-cardapio.png)

### 3.3 Pedidos

![Classes — Pedidos](diagramas/CLS-03-pedidos.png)

### 3.4 Pagamentos

![Classes — Pagamentos](diagramas/CLS-04-pagamentos.png)

### 3.5 Cozinha

![Classes — Cozinha](diagramas/CLS-05-cozinha.png)

### 3.6 Entregas

![Classes — Entregas](diagramas/CLS-06-entregas.png)

## 4. Modelo conceitual × classes de projeto (§21.7)

O modelo conceitual descreve o domínio; o diagrama de classes de projeto descreve o software. O §21.8.9 manda escolher as associações por um critério "espartano": só as que os diagramas de interação exigem. Por isso as diferenças abaixo são esperadas.

| No modelo conceitual | No projeto | Motivo |
|---|---|---|
| Loja *Recebe* Pedido | dependência Loja → Pedido | A Loja cria e valida pedidos, mas não precisa guardá-los; quem guarda é o repositório. |
| Cliente *Faz* Pedido | Pedido *Feito-por* Cliente | Só o pedido precisa chegar ao cliente (captura mínima). |
| — | Cardapio *Cataloga* OpcaoDeCustomizacao | Catálogo de opções exigido pelo DC-06 (§1.2). Levado ao modelo conceitual em 14/11 ([10 §5](10-modelo-conceitual.md)). |
| Pedido *Pago-por* Pagamento · *Avança-por* EtapaDeProducao · *Cumprido-por* Entrega · BaixaDePagamento *Dá-baixa-em* Pagamento | ids (`idPagamento`, `idPedido`) e cópias de dados | As pontas estão em serviços diferentes; objetos não atravessam a rede ([16 §3.3](16-diagramas-colaboracao.md)). |
| EtapaDeProducao ligada ao Pedido | EtapaDeProducao ligada à ComandaDeProducao | A Cozinha tem a sua própria representação do pedido. |
| GatewayDePagamento (conceito) | `AdaptadorDoGateway` + atributo `Pagamento.gateway` | O gateway é sistema externo; no software ele é o adaptador. |
| Combo | fora do Ciclo 1 | Combos não entram na versão 1 do UC09. |
| OpcaoDeCustomizacao: tipos Borda, MeioAMeio, Extra; `regraDePreco` | tipos `Tamanho`, `Borda`, `Extra` + `faixa`; sem `regraDePreco` | Cardápio real tem P/M/G em faixas de preço. Revisado na construção (16/11): o meio a meio é um 2º item e a regra dele fica no `Cardapio` ([10 §6](10-modelo-conceitual.md)). |
| Pedido | + `forma`, `trocoPara`, `idPagamento` | A forma escolhida fica no pedido até o Pagamento nascer (DC-13, DC-14). |
| Loja | + `ultimoNumeroDoDia`, `dataUltimoNumero` | Numeração diária do pedido (DC-14, 3.2). |
| Entrega | + `enviadaEm`, `token`, cópia do resumo do pedido; `saiuEm` passa a ser opcional | Entrega por link ([15 §2](15-casos-de-uso-reais.md), decisão 4). |
| — | ContaDeAcesso, FilaDeProducao, ComandaDeProducao | Classes de domínio novas, vindas do projeto. |

## 5. Tipos, enumerações e objetos de valor

| Tipo | Valores ou conteúdo |
|---|---|
| Tipos simples | `Inteiro`, `Texto`, `Booleano`, `URL`, `Lista<T>`, `Mapa<K, V>` e, do glossário, `Quantia`, `Telefone`, `Documento`, `DataHora` |
| `TipoDePedido` | `Entrega`, `Retirada` |
| `StatusDoPedido` | `EmMontagem`, `AguardandoPagamento`, `EmProducao`, `Pronto`, `SaiuParaEntrega`, `Entregue`, `Cancelado` |
| `FormaDePagamento` | Ciclo 1: `Pix`, `Dinheiro` |
| `StatusDoPagamento` | `Pendente`, `Aprovado`, `PendenteRecebimento`, `Recebido`, `Expirado` |
| `Etapa` | `Preparando`, `NoForno`, `Pronto` |
| `TipoDeOpcao` | `Tamanho`, `Borda`, `Extra` |
| `RegraMeioAMeio` | `MaiorValor`, `Media` (atributo do `Cardapio`) |
| `ResultadoDaEntrega` | `Sucesso`, `Insucesso` |
| `TipoDeBaixa` | `JaPagoOnline`, `RecebidoDinheiro` |
| `StatusDoTenant` | `Ativo`, `Suspenso` |
| `Papel` | Ciclo 1: `Gestor` |
| Objetos de valor `«dado»` | `ItemCotado`, `OpcaoAplicada`, `Cobranca`, `TransacaoPix`, `ResumoDoPedido`, `ResumoParaEntrega`, `Comprovante`, `ItemDaComanda` |
| Visões para as telas | `VisaoDoCardapio`, `VisaoDaCategoria`, `ResumoDoItem`, `VisaoDaFila`, `ResumoDaComanda`, `VisaoDaEntrega` |
| Dados de entrada | `DadosDoContratante`, `DadosDoItem`, `DadosDoEndereco`, `DadosDoContato`, `DadosDaComanda` |
| Eventos | `TenantProvisionado`, `PedidoAptoParaProducao`, `PagamentoAprovado`, `PedidoPronto`, `EntregaIniciada`, `EntregaConcluida`, `EntregaMalSucedida` ([16 §3.4](16-diagramas-colaboracao.md)) |

## 6. Pendências

| Pendência | Onde resolver |
|---|---|
| ~~Levar ao modelo conceitual e ao MER o que o projeto revelou~~ | feito em 14/11: [10 §5](10-modelo-conceitual.md) e [11 §4](11-mer-dicionario-dados.md) |
| ~~Camadas, pacotes, implantação e escolha da stack~~ | feito: [18](18-arquitetura-camadas-implantacao.md) |
| Esquema físico do banco a partir destas classes. | cap. 38 e esquema físico (item 2.7) |
| Revisão das responsabilidades com GRASP. | caps. 18–19, adiados |

> Fontes: `diagramas/src/CLS-*.puml`, com estilo comum em `diagramas/src/_estilo-classes.iuml`. Próximo capítulo: **22 — Questões no Projeto de Sistemas** (camadas, pacotes, implantação).
