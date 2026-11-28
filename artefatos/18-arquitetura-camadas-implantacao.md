# Arquitetura: Camadas, Pacotes e Disposição Física — Ciclo 1 (Comanda / Forneria Guadalupe)

> Artefato do **Capítulo 22 (Larman, 1ª ed.)**: Questões no Projeto de Sistemas. É a atividade 3 da fase Projetar, "Refinar a arquitetura do sistema" (figura da p. 268).
> Serve de base para os itens **2.4** (nível C1: implantação e relações externas) e **2.5** (nível C2: pacotes) do [Plano de Artefatos](04-plano-de-artefatos.md).
> Entradas: [diagramas de colaboração](16-diagramas-colaboracao.md) e [classes de projeto](17-classes-de-projeto.md). As classes e as fronteiras já existem; este artefato decide **onde cada uma mora** e **onde tudo roda**.

## 1. Decisões de arquitetura

Registradas em 15 e 16/11/2026, depois de comparar as alternativas com o dono do produto.

| # | Decisão | Alternativas consideradas | Motivo |
|---|---|---|---|
| **DA-01** | **TypeScript ponta a ponta:** back em Node.js + NestJS; front React (PWA, Vite); PostgreSQL; tempo real por WebSocket (Socket.IO); SDK do Mercado Pago para o Pix | Java + Spring Boot; C# + .NET | Uma linguagem só para quem desenvolve sozinho. O design system já é React e o protótipo de envio ao entregador já é Node. O app de celular futuro sai na mesma língua (Capacitor ou React Native). |
| **DA-02** | **Monólito modular no Ciclo 1**, com os 6 serviços como módulos isolados. A implantação distribuída fica documentada como **alvo** (§8.2). | 6 serviços separados desde já; 2 a 3 processos | Custo e operação muito menores para uma pessoa só, antes de ter receita. O requisito pede um sistema "preparado para futura divisão em microsserviços **ou módulos claros**" ([requisitos](../requisitos_forneria_guadalupe.md#L231)). Com as regras da DA-03, separar depois custa dias a semanas por módulo, não uma reescrita. |
| **DA-03** | **Regras de fronteira entre módulos** (§3.2), checadas por ferramenta no build e por permissão no banco | Fronteiras só por convenção | São elas que mantêm a migração barata. Sem elas, o monólito modular vira um monólito comum. |
| **DA-04** | **Containers OCI sem root:** Caddy na frente (HTTPS automático), aplicação e PostgreSQL. Segredos só em variáveis de ambiente. Hospedagem em **VPS Linux ou PaaS, na região de São Paulo**. | Uma VM por parte da aplicação; containers com root | Menos privilégio (um escape de container cai como usuário comum), imagens portáveis para Kubernetes no futuro e baixa latência para clientes no Brasil. O provedor fica em aberto (§10). |
| **DA-05** | **PostgreSQL com um schema e um usuário por módulo**, isolamento por tenant em cada linha (*row-level security*), **sem chave estrangeira entre schemas** e uma outbox por módulo | Um schema único; um banco por módulo já no início | O banco recusa a consulta que cruza fronteira. Mover um schema para outro banco é um dump e um restore. |

**Efeito sobre a decisão anterior.** O plano registrava "sistema distribuído por serviços". Ela continua valendo no nível **lógico**: são serviços com fronteira por *bounded context*, internamente OO, integrados só por Fachada e eventos. O refinamento é físico: no início, esses serviços rodam como módulos de **um** processo.

## 2. Camadas (§22.2–22.5)

O livro parte das três camadas clássicas (apresentação, lógica da aplicação, armazenamento). Depois decompõe a lógica em camadas mais finas (§22.3): objetos do domínio e serviços. O Comanda segue essa decomposição e acrescenta duas camadas que o desenho distribuído pede: a **interface da API** e a **aplicação**.

![Camadas da arquitetura](diagramas/ARQ-01-camadas.png)

| Camada | Responsabilidade | No Comanda |
|---|---|---|
| **Apresentação** | Telas: mostram e coletam dados, sem regra de negócio | As 5 PWAs React: Loja (LJ), Painel (PN), KDS (KD), Entregador (EN) e Console (CP), com o design system |
| **Interface da API** | Traduz HTTP, WebSocket, webhook e eventos recebidos em operações do sistema; valida a entrada; resolve o tenant | `Rotas…` (classes `@Controller` do NestJS), gateway WebSocket, rota do webhook do Pix, `Assinante…` de eventos |
| **Aplicação** | Recebe a operação do sistema, coordena domínio e serviços técnicos, define a transação | Os `Controlador…` dos [diagramas de colaboração](16-diagramas-colaboracao.md). Cada um é a **Fachada** do seu módulo (§3) |
| **Domínio** | Regras de negócio | As classes de domínio do [17](17-classes-de-projeto.md): Pedido, Loja, Cardapio, Pagamento, FilaDeProducao, Entrega… |
| **Serviços técnicos** | Persistência, eventos, tempo real, integrações externas, segurança | Repositórios, outbox e distribuidor, `CanalTempoReal`, `AdaptadorDoGateway`, `CanalDeEnvio`, resolução do tenant e login |
| **Armazenamento** | Guardar os dados | PostgreSQL, um schema por módulo |

**Um cuidado com os nomes.** No NestJS, a classe que recebe HTTP leva o decorador `@Controller`. Para não confundir com o `Controlador` dos diagramas (a Fachada de aplicação), as classes HTTP se chamam `Rotas…`, por exemplo `RotasDePedidos`.

**Camadas "relaxadas"** (§22.6.1): a aplicação usa tanto o domínio quanto os serviços técnicos, como na Figura 22.5 do livro. A regra que **não** se relaxa é a do domínio: ele não depende de nenhuma outra camada.

## 3. Partições: os módulos (§22.6–22.8)

As camadas cortam o sistema na vertical; as **partições** cortam na horizontal (§22.6). Cada módulo é uma partição que atravessa as camadas de API, aplicação, domínio e serviços técnicos.

![Módulos e como conversam](diagramas/ARQ-02-modulos.png)

### 3.1 Visibilidade entre pacotes (§22.7) e Fachada (§22.8)

O livro dá três regras de visibilidade entre pacotes. Aplicadas ao Comanda:

| Regra do livro | No Comanda |
|---|---|
| Outros pacotes veem **muitas** classes do Domínio | Só **dentro** do próprio módulo. Para outro módulo, as classes de domínio são invisíveis: ele vê apenas a Fachada e os contratos. É o que permite separar o módulo depois. |
| Outros pacotes veem **uma** classe de cada pacote de Serviço: a **Fachada** | Cada módulo tem uma Fachada: o seu `Controlador…`. Ela é a única porta de entrada, seja para a API, para os eventos ou para outro módulo. Exemplos: `cotar` do Cardápio, `solicitarCobranca` de Pagamentos, `obterResumoParaEntrega` de Pedidos. |
| Ninguém vê a **Apresentação** diretamente; a comunicação é indireta (Observer) | O domínio não conhece as telas. As mudanças chegam a elas pelo canal de tempo real (§5). |

### 3.2 Regras de fronteira (DA-03)

| # | Regra | Como é garantida |
|---|---|---|
| R1 | Um módulo só chama outro pela **Fachada** dele, através de um objeto `…Remoto` | Verificação de dependências no build (`eslint-plugin-boundaries` ou `dependency-cruiser`). O build quebra se um módulo importar o interior de outro. |
| R2 | O que atravessa a Fachada são **dados** (`«dado»`), nunca objetos de domínio ou entidades do banco | Tipos no pacote `contratos` |
| R3 | Entre módulos, **ids** em vez de referências a objetos | Desenho das classes ([16 §3.3](16-diagramas-colaboracao.md)) |
| R4 | Avisos entre módulos só por **eventos**, tratados como se pudessem chegar atrasados ou repetidos | Consumidores idempotentes ([16 §3.4](16-diagramas-colaboracao.md)) |
| R5 | Cada módulo só lê e grava **no próprio schema**; não há JOIN nem chave estrangeira entre schemas | Um usuário do PostgreSQL por módulo, com permissão só no seu schema |
| R6 | Nenhuma transação de banco abrange dois módulos | Revisão de código; o desenho já não pede isso (por exemplo, `confirmarPedido` chama Pagamentos e depois salva) |
| R7 | Nada de estado compartilhado na memória do processo entre módulos | Revisão de código. O WebSocket usa um adaptador trocável (Redis quando houver mais de uma cópia) |
| R8 | Relatórios que juntam dados de vários módulos (UC14) são alimentados por **eventos** numa tabela própria, nunca por SQL entre schemas | A desenhar junto com o UC14 (Ciclo 3). O fechamento do dia (27/11/2026) lê pelas Fachadas, na hora, no módulo `relatorios`, sem SQL entre schemas ([20 §27, CO-D90](20-construcao-dominio.md)) |

## 4. Estrutura interna de um módulo (§22.5)

Diretriz do §22.5: agrupar num pacote o que colabora muito, para que o acoplamento entre pacotes seja pequeno. Todo módulo tem o mesmo esqueleto, com quatro subpacotes: `api`, `aplicacao`, `dominio` e `infra`.

![Estrutura do módulo Pedidos](diagramas/ARQ-03-modulo-pedidos.png)

Onde cada classe de projeto ([17](17-classes-de-projeto.md)) mora:

| Módulo | `api` | `aplicacao` (Fachada) | `dominio` | `infra` |
|---|---|---|---|---|
| **plataforma** | RotasDaPlataforma | ControladorDaPlataforma | Tenant, ContaDeAcesso | RepositorioDeTenants, PublicadorDeEventos |
| **cardapio** | RotasDoCardapio, AssinanteDoCardapio | ControladorDoCardapio | Cardapio, CategoriaDeCardapio, ItemDeCardapio, OpcaoDeCustomizacao | RepositorioDeCardapios |
| **pedidos** | RotasDePedidos, RotasDaLoja, AssinanteDePedidos | ControladorDePedidos, ControladorDaLoja (UC10) | Loja, ZonaDeEntrega, Pedido, LinhaDeItem, Cliente, EnderecoDeEntrega | RepositorioDePedidos, RepositorioDeLojas, CardapioRemoto, PagamentosRemoto, PublicadorDeEventos, CanalTempoReal |
| **pagamentos** | RotaDoWebhookPix, AssinanteDePagamentos | ControladorDePagamentos | Pagamento | RepositorioDePagamentos, AdaptadorDoGateway, PublicadorDeEventos |
| **cozinha** | RotasDaCozinha, GatewayDaFila (WebSocket), AssinanteDaCozinha | ControladorDaCozinha | FilaDeProducao, ComandaDeProducao, EtapaDeProducao | RepositorioDeFilas, CanalTempoReal, PublicadorDeEventos |
| **entregas** | RotasDeEntregas | ControladorDeEntregas | Entrega, Entregador, BaixaDePagamento | RepositorioDeEntregas, RepositorioDeEntregadores, PedidosRemoto, CanalDeEnvio, EnvioPorLink, PublicadorDeEventos |
| **contratos** (compartilhado) | — | — | — | tipos `«dado»` e eventos: ItemCotado, Cobranca, ResumoParaEntrega, TenantProvisionado, PedidoAptoParaProducao… |
| **comum** (compartilhado) | — | — | — | contexto do tenant, outbox e distribuidor, adaptador do WebSocket, logs |

Dependências dentro do módulo: `api` → `aplicacao` → `dominio`; `aplicacao` → `infra`; `infra` → `dominio`. O `dominio` não importa nada de fora dele.

## 5. Separação Modelo-Visão e comunicação indireta (§22.9–22.10)

**Separação Modelo-Visão** (§22.9): as classes de domínio não conhecem as telas. As telas chamam a API; a API nunca "chama a tela".

As telas recebem informação de dois jeitos, como descreve o §22.9.2:

| Modo | Quando | No Comanda |
|---|---|---|
| **Consulta** (*pull-from-above*) | A tela pede quando abre ou quando o usuário age | `consultarCardapio` (LJ-01, PN-01), `consultarFilaDeProducao` (KD-01, PN-03), `abrirEntrega` (EN-01) |
| **Empurrar de baixo** (*push-from-below*) | O estado muda no servidor e a tela precisa mostrar na hora | A fila do KDS e do painel (`FilaAtualizada`) e o "Pagamento confirmado" do cliente (`StatusDoPedido`), em até 2 s (RNF-01) |

O empurrar segue o padrão **Publicar-Assinar** (§22.10.1), em dois níveis:

- **Para as telas.** O controlador publica no `CanalTempoReal`, que tem o papel do "GerenciadorDeEventos" do livro. O gateway WebSocket assina o canal e entrega a mensagem às telas conectadas, separadas em salas por loja (a fila) e por pedido (o comprovante do cliente). O domínio não sabe que existe WebSocket.
- **Entre módulos.** O controlador grava o evento na outbox do seu módulo. O distribuidor lê a outbox e entrega o evento aos `Assinante…` dos outros módulos. Cada assinante funciona como o *callback* do §22.10.2.

## 6. Coordenadores de aplicação (§22.11)

O §22.11 descreve o **coordenador de aplicação**: a peça entre as telas e o domínio, que mapeia dados, responde a eventos da interface e avisa as telas dependentes quando algo muda. No Comanda, esse papel fica em dois lugares:

- **No front.** Cada tela tem um coordenador (um *hook* ou *store* do React). Ele chama a API, guarda o estado da tela e assina o canal de tempo real. Exemplo: o coordenador da KD-01 carrega a fila na abertura, recebe `FilaAtualizada` e redesenha o trilho. Os componentes visuais do design system só recebem dados prontos.
- **No back.** Os `Controlador…` coordenam a operação do sistema e a transação, como nos diagramas de colaboração.

## 7. Armazenamento e persistência (§22.12)

O PostgreSQL é relacional, então é preciso um subsistema que mapeie objetos para tabelas (§22.12). O desenho dele é o cap. 38. Decidido agora (DA-05):

- **Um schema por módulo:** `plataforma`, `cardapio`, `pedidos`, `pagamentos`, `cozinha`, `entregas`. Cada um tem um usuário próprio, com permissão só no seu schema.
- **Isolamento por tenant em cada tabela** com *row-level security*. A camada de segurança resolve o tenant pelo domínio da requisição e o informa à conexão, e o banco só devolve as linhas daquele tenant (RF-38, RF-39).
- **Uma tabela `outbox` em cada schema.** No monólito, gravar a mudança e o evento na **mesma transação** resolve a pendência "salvar e publicar juntos" ([16 §9](16-diagramas-colaboracao.md)).
- **A biblioteca de persistência** (ORM ou *query builder*) e o esquema físico das tabelas ficam para o próximo passo (§10).

## 8. Disposição física

### 8.1 Atual: monólito modular (Ciclo 1)

![Disposição física atual](diagramas/IMP-01-implantacao-atual.png)

| Nó | O que roda | Comunica com |
|---|---|---|
| Celular do cliente, tablet da cozinha, computador do balcão, celular do entregador, computador do provedor | Navegador com a PWA correspondente; o entregador também usa o WhatsApp | Servidor, por HTTPS e WSS na porta 443 |
| **Servidor Linux** (VPS ou PaaS, região São Paulo) | 3 containers sem root: `caddy` (HTTPS e arquivos das PWAs), `comanda-app` (NestJS com os 6 módulos, WebSocket e distribuidor de eventos), `postgres` | Mercado Pago (cobrança e webhook), backup externo |
| Mercado Pago | Gateway de pagamento (sistema externo) | Recebe a cobrança e chama o webhook |
| WhatsApp (`wa.me`) | Leva a mensagem da entrega da loja ao entregador | — |
| Google Maps | Abre a rota a partir do link | — |
| Armazenamento externo | Recebe o dump diário do banco | — |

O roteiro de operação desta disposição (servidor, HTTPS sob demanda, backup e atualização) está no [artefato 21](21-implantacao-do-piloto.md).

**Segurança da implantação:**
- só as portas 80 e 443 ficam abertas para a internet;
- o PostgreSQL fica só na rede interna;
- o SSH aceita só chave;
- as atualizações de segurança do sistema são automáticas;
- as imagens rodam com usuário não-root e são varridas por vulnerabilidades;
- os segredos ficam fora da imagem e fora do repositório (`.env.example` sem valores).

### 8.2 Alvo: serviços separados

![Disposição física alvo](diagramas/IMP-02-implantacao-alvo.png)

São as **mesmas imagens**; muda onde e como rodam:
- cada módulo vira um serviço com N cópias atrás de um *ingress*;
- os eventos passam a ir pelo RabbitMQ;
- o WebSocket entre cópias usa Redis;
- cada serviço ganha o próprio banco;
- entra observabilidade com rastreamento entre serviços.

**Sinais que justificam separar um módulo** (nenhum se aplica ao Ciclo 1):
- o tempo real da cozinha, com muitas lojas conectadas, passa a atrasar o resto;
- os picos de webhook de pagamento não podem esperar;
- uma equipe nova assume uma parte;
- um cliente grande exige isolamento;
- é preciso tolerar a queda de uma parte sem derrubar o todo.

## 9. Como migrar um módulo

Exemplo: Cozinha.

1. Criar um segundo ponto de entrada que sobe **só** o módulo Cozinha, com o mesmo código.
2. Mover o schema `cozinha` para um banco próprio, ou só usar credenciais separadas no mesmo servidor no começo.
3. Trocar o distribuidor interno de eventos pelo RabbitMQ nos dois lados. A outbox continua igual.
4. No proxy ou *ingress*, mandar `/api/cozinha/*` e o WebSocket do KDS para o novo serviço.
5. Propagar um id de correlação nos logs, para seguir um pedido entre os dois processos.

Os objetos `…Remoto` de quem chamava a Cozinha trocam a chamada interna por HTTP. O domínio e os controladores não mudam.

## 10. Pendências e próximo passo

| Pendência | Onde resolver |
|---|---|
| ~~Esquema físico do banco~~ | feito: [19](19-esquema-fisico-banco.md); a biblioteca de persistência fica para o início da fase Construir |
| Escolha do provedor: VPS ou PaaS, região São Paulo | antes do primeiro deploy |
| ~~Autenticação do painel e do KDS (sessão, expiração, troca de senha da `ContaDeAcesso`)~~ | feito na rodada 6 ([20 §19 e §20](20-construcao-dominio.md)): sessão no servidor, papéis Gestor e Balcão, tablets por código; console do provedor com app autenticador |
| Pipeline de build e deploy, monitoramento básico (aplicação no ar, erros) | antes do piloto |
| Revisão das responsabilidades com GRASP | caps. 18–19, adiados |

> Fontes dos diagramas: `diagramas/src/ARQ-*.puml` e `diagramas/src/IMP-*.puml`, com estilo comum em `diagramas/src/_estilo-arquitetura.iuml`.
