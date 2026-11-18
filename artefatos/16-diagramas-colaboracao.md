# Diagramas de Colaboração — Ciclo 1 (Comanda / Forneria Guadalupe)

> Artefato do **Capítulo 17 (Larman, 1ª ed.)**: Diagramas de Colaboração. Cobre o item **2.7c** (diagrama de interação por operação) do [Plano de Artefatos](04-plano-de-artefatos.md). O §17.3 trata colaboração e sequência como formas equivalentes de diagrama de interação; o livro usa colaboração por ser mais compacta.
> Entradas (§17.2): [modelo conceitual](10-modelo-conceitual.md), [contratos](13-contratos-operacao.md) e [casos de uso reais](15-casos-de-uso-reais.md).
> Escopo: todas as operações do sistema do **Ciclo 1** e os eventos trocados entre serviços.

## 1. Como os diagramas foram feitos

Regras do §17.8:

1. **Um diagrama por operação do sistema.** A mensagem inicial, sem número, é a própria operação.
2. **Diagrama grande demais é dividido.** Por isso o tratamento de eventos tem diagramas próprios.
3. **O ponto de partida são as pós-condições do contrato e a descrição do caso de uso.** O título de cada diagrama aponta o caso de uso, o contrato e o *widget* da tela que dispara a operação.

**Sem GRASP por enquanto.** O §17.8 manda usar os padrões GRASP (cap. 18) para escolher quem faz o quê. Por decisão do dono do produto (14/11/2026), o cap. 18 não é aplicado agora. As responsabilidades seguem quatro regras simples:
- quem tem o dado faz o cálculo;
- quem contém ou registra um objeto o cria;
- cada serviço recebe as suas mensagens num único objeto de entrada;
- integração com outro serviço passa por um objeto próprio.

A revisão com GRASP pode vir depois, sem mudar a notação.

## 2. Notação usada (§17.9)

| Elemento | Como aparece | Seção |
|---|---|---|
| Instância | nome sublinhado com `:` (`:Pedido`) ou nomeado (`p : Pedido`) | §17.9.1 |
| Ligação | linha entre instâncias; a seta indica o sentido das mensagens | §17.9.2 |
| Mensagem | `número: mensagem(parâmetros)` sobre a ligação | §17.9.3–17.9.4 |
| Valor de retorno | `p := obter(id) : Pedido` | §17.9.5–17.9.6 |
| Mensagem para si mesmo | ligação em laço sobre a própria instância | §17.9.7 |
| Iteração | `*` depois do número, com a cláusula entre colchetes | §17.9.8 |
| Criação | `«create» criar(…)` | §17.9.9 |
| Sequência e aninhamento | `1`, `1.1`, `1.2`, `2`… (a mensagem inicial não tem número) | §17.9.10 |
| Condição | `[condição]` depois do número | §17.9.11 |
| Caminhos exclusivos | mesma posição com letras: `2a`, `2b` | §17.9.12 |
| Multiobjeto (coleção) | caixa empilhada | §17.9.13–17.9.14 |

## 3. Convenções de projeto

A figura de atividades da fase Projetar (p. 168) põe o refinamento da arquitetura em paralelo com os diagramas de interação. As fronteiras abaixo são lógicas e não dependem de tecnologia: a stack é escolhida no cap. 22.

### 3.1 Serviços do Ciclo 1

Cada diagrama vive dentro de **um único serviço**. As fronteiras seguem os módulos dos [requisitos §4](../requisitos_forneria_guadalupe.md) (*bounded contexts*):

| Serviço | Classes de domínio no Ciclo 1 | Diagramas |
|---|---|---|
| **Plataforma** | Tenant, ContaDeAcesso | DC-01, DC-02 |
| **Cardápio** | Cardapio, CategoriaDeCardapio, ItemDeCardapio, OpcaoDeCustomizacao | DC-03 a DC-08 |
| **Pedidos** | Loja, ZonaDeEntrega, Pedido, LinhaDeItem, Cliente, EnderecoDeEntrega | DC-09 a DC-15 |
| **Pagamentos** | Pagamento | DC-16 a DC-18 |
| **Cozinha** | FilaDeProducao, ComandaDeProducao, EtapaDeProducao | DC-19 a DC-21 |
| **Entregas** | Entrega, Entregador, BaixaDePagamento | DC-22 a DC-26 |

Os módulos Clientes, Entregadores, Relatórios, Compras e Integrações não têm serviço no Ciclo 1. Cliente é a captura mínima dentro de Pedidos, e Entregador é o registro mínimo dentro de Entregas.

### 3.2 Objetos que se repetem

| Objeto | Papel |
|---|---|
| `:ControladorDe…` | Recebe as operações do sistema e os eventos que chegam ao serviço. |
| `:RepositorioDe…` | Obtém e salva objetos pelo id. Só enxerga os dados do tenant da requisição, resolvido pelo domínio (RF-38, RF-39), por isso o tenant não aparece em cada mensagem. A persistência é desenhada no cap. 38. |
| `«serviço remoto» :…Remoto` | Representa outro serviço numa chamada síncrona. Devolve **dados** (objetos de valor), nunca objetos do outro serviço. |
| `«mensageria» :PublicadorDeEventos` | Publica um evento para os serviços interessados. |
| `«push» :CanalTempoReal` | Empurra mudanças para as telas abertas (KDS, painel, comprovante) em até 2 s (RNF-01). |
| `«sistema externo» :AdaptadorDoGateway` | Único objeto que conhece o gateway de pagamento. |
| `«interface» :CanalDeEnvio` | Envio ao entregador com modos trocáveis (RF-77). No Ciclo 1 só existe o modo link (`wa.me`). |

### 3.3 Associações que cruzam serviços

Objetos não atravessam a rede. Quando uma associação do [modelo conceitual](10-modelo-conceitual.md) liga conceitos de serviços diferentes, ela vira um **id**, às vezes com uma **cópia** dos dados necessários:

| Associação no modelo conceitual | Como fica no projeto |
|---|---|
| LinhaDeItem *Registra-venda-de* ItemDeCardapio | a linha guarda o `idItem` e cópias de nome, preço e opções |
| Pedido *Pago-por* Pagamento | Pedido guarda `idPagamento`; Pagamento guarda `idPedido` |
| Pedido *Avança-por* EtapaDeProducao | a ComandaDeProducao da Cozinha guarda o `idPedido` e uma cópia dos itens; as etapas pertencem à comanda |
| Pedido *Cumprido-por* Entrega | Entrega guarda o `idPedido` e um resumo do pedido |
| BaixaDePagamento *Dá-baixa-em* Pagamento | a baixa guarda o `idPagamento` |
| Tenant *Opera* Loja · Loja *Publica* Cardapio | Loja e Cardápio guardam o `idTenant` |

### 3.4 Eventos

Consumidores são **idempotentes**: conferem o estado antes de mudar, e um evento repetido não muda nada.

| Evento | Publicado por | Consumido por |
|---|---|---|
| `TenantProvisionado` | Plataforma (DC-01) | Cardápio (DC-03), Pedidos (DC-09) |
| `PedidoAptoParaProducao` | Pedidos (DC-14, DC-15) | Cozinha (DC-19) |
| `PagamentoAprovado` | Pagamentos (DC-17) | Pedidos (DC-15, 2a) |
| `PedidoPronto` | Cozinha (DC-21) | Pedidos (DC-15, 2b) |
| `EntregaIniciada` | Entregas (DC-24) | Pedidos (DC-15, 2c), Cozinha (DC-29) |
| `EntregaConcluida` | Entregas (DC-25) | Pedidos (DC-15, 2d), Pagamentos (DC-18) |
| `EntregaMalSucedida` | Entregas (DC-26) | painel (aviso ao operador) |
| `PedidoRetirado` | Pedidos (DC-28) | Cozinha (DC-29), Pagamentos (DC-18, retirada em dinheiro) |

Chamadas síncronas entre serviços: `cotar` (Pedidos → Cardápio, DC-08), `solicitarCobranca` (Pedidos → Pagamentos, DC-16) e `obterResumoParaEntrega` (Entregas → Pedidos). Esta última é só leitura e não tem diagrama.

## 4. Mapa dos diagramas

| DC | Mensagem inicial | Serviço | Caso de uso | Contrato | Origem |
|---|---|---|---|---|---|
| DC-01 | `provisionarTenant` | Plataforma | UC20 | CO-07 | CP-01 · E |
| DC-02 | `definirAcessoInicial` | Plataforma | UC20 | — | CP-02 · B |
| DC-03 | `aoReceber(TenantProvisionado)` | Cardápio | UC20 | CO-07 | evento |
| DC-04 | `consultarCardapio` | Cardápio | UC01, UC09 | — | abrir LJ-01 / PN-01 |
| DC-05 | `salvarCategoria` | Cardápio | UC09 | — | PN-01 · F |
| DC-06 | `salvarItem` | Cardápio | UC09 | — | PN-02 · H |
| DC-07 | `marcarEsgotado` | Cardápio | UC09 | CO-04 | PN-01 · C |
| DC-08 | `cotar` (API) | Cardápio | UC01 | CO-01 | chamada de DC-11 |
| DC-09 | `aoReceber(TenantProvisionado)` | Pedidos | UC20 | CO-07 | evento |
| DC-10 | `iniciarPedido` | Pedidos | UC01 | — | abrir LJ-01 |
| DC-11 | `adicionarItem` | Pedidos | UC01 | CO-01 | LJ-02 · G |
| DC-12 | `definirEntrega` | Pedidos | UC01 | — | LJ-03 · A–E |
| DC-13 | `definirPagamento` | Pedidos | UC01, UC04 | — | LJ-03 · F, G |
| DC-14 | `confirmarPedido` | Pedidos | UC01 | CO-02 | LJ-03 · I |
| DC-15 | `aoReceber(evento de status)` | Pedidos | UC04, UC16, UC17 | CO-03, CO-05, CO-06 | eventos |
| DC-16 | `solicitarCobranca` (API) | Pagamentos | UC04 | CO-02 | chamada de DC-14 |
| DC-17 | `confirmarPagamento` (webhook) | Pagamentos | UC04 | CO-03 | gateway |
| DC-18 | `aoReceber(EntregaConcluida \| PedidoRetirado)` | Pagamentos | UC17, UC16 (retirada) | CO-06 | eventos |
| DC-19 | `aoReceber(PedidoAptoParaProducao)` | Cozinha | UC16 | — | evento |
| DC-20 | `consultarFilaDeProducao` | Cozinha | UC16 | — | abrir KD-01 / PN-03 |
| DC-21 | `avancarEtapa` | Cozinha | UC16 | CO-05 | KD-01 · D |
| DC-22 | `enviarEntrega` | Entregas | UC17 | — | PN-04 · D |
| DC-23 | `abrirEntrega` | Entregas | UC17 | — | link (EN-01) |
| DC-24 | `iniciarEntrega` | Entregas | UC17 | — | EN-01 · F |
| DC-25 | `registrarBaixa` | Entregas | UC17 | CO-06 | EN-01 · J |
| DC-26 | `registrarInsucesso` | Entregas | UC17 | — | EN-01 · M |
| DC-27 | `removerItem` | Pedidos | UC01 (RF-06) | — | LJ-03 · K |
| DC-28 | `registrarRetirada` | Pedidos | UC16 (retirada) | — | PN-03 · E |
| DC-29 | `aoReceber(EntregaIniciada \| PedidoRetirado)` | Cozinha | UC16 | — | eventos |

## 5. Diagramas

### 5.1 Plataforma

O tenant nasce na Plataforma, que publica `TenantProvisionado`. Cada serviço cria a sua parte isolada ao receber o evento (DC-03 e DC-09).

![DC-01](diagramas/COL-01-provisionarTenant.png)

![DC-02](diagramas/COL-02-definirAcessoInicial.png)

### 5.2 Cardápio

O Cardápio responde à loja do cliente e ao painel com a mesma consulta (DC-04). Ele calcula o preço cotado para o serviço Pedidos (DC-08), porque é quem conhece preços e regras das opções.

![DC-03](diagramas/COL-03-cardapioAoReceberTenant.png)

![DC-04](diagramas/COL-04-consultarCardapio.png)

![DC-05](diagramas/COL-05-salvarCategoria.png)

![DC-06](diagramas/COL-06-salvarItem.png)

![DC-07](diagramas/COL-07-marcarEsgotado.png)

![DC-08](diagramas/COL-08-cotar.png)

### 5.3 Pedidos

O pedido nasce em montagem (DC-10), recebe linhas com preço congelado (DC-11), entrega (DC-12) e pagamento (DC-13). A Loja valida e numera a confirmação (DC-14). O serviço Pedidos é o único que muda o status do pedido, inclusive quando a mudança vem de outro serviço (DC-15).

![DC-09](diagramas/COL-09-pedidosAoReceberTenant.png)

![DC-10](diagramas/COL-10-iniciarPedido.png)

![DC-11](diagramas/COL-11-adicionarItem.png)

![DC-12](diagramas/COL-12-definirEntrega.png)

![DC-13](diagramas/COL-13-definirPagamento.png)

![DC-14](diagramas/COL-14-confirmarPedido.png)

![DC-15](diagramas/COL-15-pedidosAoReceberStatus.png)

Acrescentados na construção (16/11/2026), por decisão do dono do produto: remover item do carrinho (RF-06) e o balcão marcar a retirada.

![DC-27](diagramas/COL-27-removerItem.png)

![DC-28](diagramas/COL-28-registrarRetirada.png)

### 5.4 Pagamentos

O Pagamento nasce a pedido do serviço Pedidos (DC-16). O Pix só é aprovado pelo webhook, depois de conferido no gateway (DC-17). O dinheiro é recebido na baixa da entrega (DC-18).

![DC-16](diagramas/COL-16-solicitarCobranca.png)

![DC-17](diagramas/COL-17-confirmarPagamento.png)

![DC-18](diagramas/COL-18-pagamentosAoReceberEntrega.png)

### 5.5 Cozinha

A Cozinha mantém a fila única com uma cópia dos itens de cada pedido. Assim o KDS não depende do serviço Pedidos para mostrar a fila (DC-19 e DC-20).

![DC-19](diagramas/COL-19-cozinhaAoReceberPedido.png)

![DC-20](diagramas/COL-20-consultarFilaDeProducao.png)

![DC-21](diagramas/COL-21-avancarEtapa.png)

O pronto sai da faixa de prontos quando o pedido sai para entrega ou é retirado (decisão de 16/11/2026):

![DC-29](diagramas/COL-29-cozinhaAoDespachar.png)

### 5.6 Entregas

A Entrega nasce no envio ao entregador (DC-22) e é acessada só pelo link único (DC-23 a DC-26).

![DC-22](diagramas/COL-22-enviarEntrega.png)

![DC-23](diagramas/COL-23-abrirEntrega.png)

![DC-24](diagramas/COL-24-iniciarEntrega.png)

![DC-25](diagramas/COL-25-registrarBaixa.png)

![DC-26](diagramas/COL-26-registrarInsucesso.png)

## 6. Verificação: as pós-condições dos contratos são atendidas

O §17.3 diz que o ponto de partida das interações é satisfazer as pós-condições dos contratos. Cada pós-condição do [artefato 13](13-contratos-operacao.md) e a mensagem que a cumpre:

| Contrato | Pós-condição | Onde é cumprida |
|---|---|---|
| **CO-01** adicionarItem | LinhaDeItem criada | DC-11 · 3.1 |
| | associada ao Pedido e ao ItemDeCardapio | DC-11 · 3.2; o item vira `idItem` (§3.3) |
| | quantidade, observação e preço congelado definidos | DC-11 · 3.1, com o preço cotado em DC-08 · 3 |
| | customizações aplicadas com preço congelado | DC-08 · 3.1–3.2 e DC-11 · 3.1 |
| **CO-02** confirmarPedido | número, data/hora e tempo definidos; taxa congelada | DC-14 · 3.2–3.4 e 3.4.1 |
| | Pagamento criado e associado, valor = total | DC-16 · 2, chamado por DC-14 · 4 |
| | Pix: Processado-por gateway, Pendente, pedido AguardandoPagamento | DC-16 · 3–4 e DC-14 · 5 |
| | Dinheiro: PendenteRecebimento, trocoPara, pedido EmProducao | DC-16 · 2 e DC-14 · 5, 7 |
| **CO-03** confirmarPagamento | Pagamento Aprovado | DC-17 · 3 |
| | Pedido EmProducao | DC-15 · 2a |
| | evento de status disparado | DC-17 · 5, DC-15 · 4–5 |
| **CO-04** marcarEsgotado | disponivel = falso | DC-07 · 3 |
| **CO-05** avancarEtapa | etapa corrente concluída | DC-21 · 2.2.1 |
| | nova EtapaDeProducao criada e associada | DC-21 · 2.2.2–2.2.3 |
| | último avanço: Pedido Pronto | DC-21 · 5 e DC-15 · 2b |
| | evento publicado | DC-21 · 4–5 |
| **CO-06** registrarBaixa | BaixaDePagamento criada e associada à Entrega e ao Pagamento | DC-25 · 2.1; o Pagamento vira `idPagamento` |
| | dinheiro: Pagamento Recebido | DC-18 · 2 |
| | entregueEm definido, resultado Sucesso | DC-25 · 2 |
| | Pedido Entregue e evento publicado | DC-25 · 4 e DC-15 · 2d |
| **CO-07** provisionarTenant | Tenant criado com nome, documento, domínio, Ativo, dataCadastro | DC-01 · 2 |
| | Loja criada e associada | DC-09 · 2 |
| | Cardápio vazio criado e associado | DC-03 · 2 |
| | espaço de dados isolado | DC-03 e DC-09 gravam sob o `idTenant`; repositórios filtram por tenant (§3.2) |

Todas as pós-condições têm mensagem correspondente. Nas que cruzam serviços, a pós-condição é cumprida por **consistência eventual**: o contrato continua válido, mas o estado final aparece quando o evento é processado, em geral em menos de 2 s.

## 7. Classes de software que o projeto acrescentou

Entrada do cap. 21. Os diagramas de classes estão no [artefato 17](17-classes-de-projeto.md). Além dos conceitos do modelo conceitual, os diagramas usam:

| Tipo | Classes |
|---|---|
| Entrada dos serviços | ControladorDaPlataforma, ControladorDoCardapio, ControladorDePedidos, ControladorDePagamentos, ControladorDaCozinha, ControladorDeEntregas |
| Repositórios | RepositorioDeTenants, RepositorioDeCardapios, RepositorioDeLojas, RepositorioDePedidos, RepositorioDePagamentos, RepositorioDeFilas, RepositorioDeEntregas, RepositorioDeEntregadores |
| Integração | CardapioRemoto, PagamentosRemoto, PedidosRemoto, AdaptadorDoGateway, PublicadorDeEventos, CanalTempoReal, CanalDeEnvio |
| Domínio novo | **ContaDeAcesso** (acesso do gestor), **FilaDeProducao** e **ComandaDeProducao** (a fila única da Cozinha, RF-69/70) |
| Objetos de valor | ItemCotado, Cobranca, TransacaoPix, ResumoDoPedido, ResumoParaEntrega, VisaoDoCardapio, VisaoDaCategoria, ResumoDoItem, VisaoDaFila, ResumoDaComanda, VisaoDaEntrega |

Do modelo conceitual, **Combo** não aparece: combos ficaram fora da versão 1 do UC09. **GatewayDePagamento** virou o `AdaptadorDoGateway`.

## 8. Rastreabilidade

- Telas e *widgets* de origem: [15 §3 e §4](15-casos-de-uso-reais.md).
- Operações do sistema: [12 §2](12-diagramas-sequencia-sistema.md). Os DSS UC01, UC09 e UC17 foram sincronizados em 14/11/2026 ([15 §5](15-casos-de-uso-reais.md)).
- **Correções da verificação de visibilidade (cap. 20):** DC-06, DC-07 e DC-21 foram corrigidos e regerados. O detalhe está em [17 §1.2](17-classes-de-projeto.md).
- Fontes: `diagramas/src/COL-*.puml`, com estilo comum em `diagramas/src/_estilo-colaboracao.iuml`.

## 9. Pendências para os próximos capítulos

| Pendência | Onde resolver |
|---|---|
| ~~Salvar e publicar juntos~~ | resolvido: outbox no mesmo schema e na mesma transação ([18 §7](18-arquitetura-camadas-implantacao.md)) |
| ~~Resolução do tenant pelo domínio~~ | resolvido: partição Segurança + row-level security ([18 §7](18-arquitetura-camadas-implantacao.md)) |
| **Canal de tempo real:** desenho resolvido ([18 §5](18-arquitetura-camadas-implantacao.md)); falta medir a latência de 2 s. | testes do ciclo |
| **Aviso ao operador quando o webhook do Pix não chega no prazo** (UC04, linha 4 alternativa). | próxima versão do UC04, junto com o Pix manual (RF-42) |
| **Ajustes no modelo conceitual e no MER**: tamanho, atributos da Entrega, telefone do entregador. | [15 §5](15-casos-de-uso-reais.md) |
| **Revisão das responsabilidades com GRASP**, se e quando o cap. 18 for aplicado. | cap. 18–19 |
| ~~Visibilidade entre objetos~~ | feito: [17 §1](17-classes-de-projeto.md) |
