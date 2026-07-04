# Glossário — Forneria Guadalupe

> Artefato da fase **Planejar e Elaborar** (Larman, 1ª ed., §5.8 — listado entre os artefatos da fase de requisitos).
> Início da definição dos termos relevantes. Larman aprofunda o Glossário no **Cap. 12 (Registrando Termos no Glossário)**; aqui temos a versão inicial, a ser expandida.

| Termo | Definição |
|---|---|
| **Pedido** | Solicitação de itens feita por um cliente, com tipo (entrega/retirada), itens, forma de pagamento e, quando entrega, endereço. |
| **Item** | Produto do cardápio (pizza, bebida, sobremesa, acompanhamento). |
| **Combo** | Agrupamento de itens vendido como conjunto, possivelmente com preço promocional. |
| **Meio a meio** | Pizza com dois sabores; preço calculado pelo **maior valor** ou pela **média** dos sabores. |
| **Borda recheada** | Customização que adiciona recheio à borda da pizza, com custo adicional. |
| **Bairro / Zona** | Unidade geográfica usada na tabela de taxa de entrega. |
| **Taxa de entrega (frete)** | Valor cobrado pela entrega, definido por bairro/zona. |
| **Pedido mínimo** | Valor mínimo de subtotal para que um pedido de entrega seja aceito (global ou por região). |
| **Retirada no local** | Tipo de pedido em que o cliente busca na loja; não aplica taxa de entrega. |
| **KDS (Kitchen Display System)** | Painel de produção da cozinha, em tempo real, com a fila de pedidos. |
| **SLA de cozinha** | Tempo de preparo previsto; ultrapassá-lo gera alerta no KDS. |
| **Comanda** | Documento de produção do pedido, impresso como backup do KDS. |
| **Baixa de pagamento** | Registro, na entrega, de que o pedido foi pago (online) ou recebido (dinheiro/troco), para reconciliação. |
| **Reconciliação financeira** | Conferência entre os pagamentos esperados e os efetivamente recebidos. |
| **Flag de risco** | Marcação no pedido (ex.: 1º pedido, pagamento na entrega) que apoia a decisão de aceite/recusa. |
| **Gateway de pagamento** | Serviço externo que processa Pix, cartão de crédito e débito. |
| **Webhook** | Chamada automática do gateway que confirma o pagamento; fonte da verdade para o Pix. |
| **Tokenização** | Substituição dos dados de cartão por um token, evitando armazenar o cartão. |
| **Idempotência** | Garantia de que reprocessar a mesma mensagem não duplica pedido nem cobrança. |
| **EDA (Arquitetura Orientada a Eventos)** | Estilo em que mudanças de status disparam eventos, usados para notificações instantâneas. |
| **PWA (Progressive Web App)** | Aplicação web instalável, mobile-first; plataforma-alvo do MVP. |
| **Despacho** | Ato de atribuir e enviar um pedido pronto a um entregador. |
| **Agendamento de pedido** | Pedido programado para preparo/entrega em horário futuro. |
| **Troco** | Valor em dinheiro a ser devolvido no pagamento em espécie. |
| **Marketplace** | Plataforma externa de pedidos (iFood, 99) integrada de forma secundária. |

> **Termos a detalhar em iterações futuras** (com tipo de dado/formato, quando virarem atributos no Modelo Conceitual — Cap. 11/12): valores monetários, telefone, CEP, status do pedido.

---

## Termos de Multi-tenancy / White-label

| Termo | Definição |
|---|---|
| **Tenant (contratante)** | Pizzaria ou serviço de delivery que licencia a plataforma e opera sob a própria marca; cada tenant tem dados e configuração isolados. |
| **Multi-tenancy** | Capacidade de a plataforma servir múltiplos tenants, isolados entre si, numa mesma instância. |
| **White label** | Modelo em que cada tenant opera sob a própria identidade (logo, cores, domínio), sem expor a marca da plataforma. |
| **Provedor da plataforma** | Operador (SaaS) que provisiona, configura e administra os tenants. |
| **Consumidor final** | Pessoa que faz pedidos na loja de um tenant; usuário da instância do tenant, não cliente do SaaS. |
| **Isolamento de dados** | Garantia de que um tenant nunca acessa dados de outro. |
| **Onboarding (provisionamento de tenant)** | Processo de cadastrar e disponibilizar um novo tenant na plataforma. |
| **Branding** | Identidade visual configurável por tenant (logo, cores, domínio/subdomínio). |
| **Domínio/subdomínio do tenant** | Endereço próprio pelo qual o tenant é acessado; usado para rotear a requisição ao tenant correto. |

---

## Termos de Engenharia de Requisitos e Arquitetura (IEEE 830 / ISO 42010 / C4)

> Ver detalhamento e esqueletos de documento em [05-referencia-ieee830-42010.md](05-referencia-ieee830-42010.md).

| Termo | Definição |
|---|---|
| **SRS (Especificação de Requisitos de Software)** | Documento que descreve o que o sistema deve fazer e suas qualidades; aqui no formato IEEE 830. |
| **IEEE 830** | Prática recomendada para escrita da SRS; define a estrutura do documento e 8 características de qualidade (correto, não-ambíguo, completo, consistente, priorizado, verificável, modificável, rastreável). |
| **ISO/IEC/IEEE 29148** | Norma de Engenharia de Requisitos que **substituiu** a IEEE 830-1998. |
| **ISO/IEC/IEEE 42010** | Norma de **descrição de arquitetura**; define o vocabulário stakeholder/concern/viewpoint/view/rationale. |
| **EOR** | Formato alternativo de especificação de requisitos aceito pela disciplina (confirmar sigla/modelo com o professor). |
| **Requisito Funcional (RF)** | O que o sistema deve **fazer** (equivale à *função do sistema* do Larman, §5.6). |
| **Requisito Não Funcional (RNF)** | Qualidade/restrição do sistema (equivale ao *atributo do sistema* do Larman, §5.7); no 42010 é um **concern**. |
| **Stakeholder** | Parte interessada no sistema (ex.: proprietário, atendente, cozinha, entregador, cliente). |
| **Concern (interesse)** | O que importa a um stakeholder (ex.: desempenho em pico, segurança/LGPD, disponibilidade offline). |
| **Viewpoint (ponto de vista)** | Convenção que governa **como** se constrói uma vista da arquitetura. |
| **View (vista)** | Representação da arquitetura que **responde** a concerns; cada nível C1–C4 é uma vista. |
| **Rationale (racional)** | Justificativa de uma decisão de arquitetura. |
| **Correspondência** | Ligação de consistência/rastreabilidade entre vistas (C1↔C2↔C3↔C4). |
| **Modelo C4** | Framework de arquitetura em 4 níveis — **C**ontexto, **C**ontêiner, **C**omponente, **C**ódigo — usado como C1–C4. |
| **Matriz de Rastreabilidade** | Tabela que liga requisitos a artefatos; **horizontal** (requisito↔CdU↔tela↔classe) e **vertical** (entre níveis de arquitetura). |
| **Contrato de operação** | Descrição de pré/pós-condições de uma operação do sistema (Larman **cap. 14** nesta edição; cap. 11 na 3ª ed.). |
