# Requisitos do Projeto: Forneria Guadalupe

## Visão Geral
O sistema "Requisitos da Forneria Guadalupe" será uma interface de pedidos de clientes integrada e automatizada com os fluxos internos da pizzaria.

O objetivo é permitir o registro de pedidos, gestão de cardápio, controle financeiro e operação integrada com atendimento via WhatsApp e marketplaces, garantindo escalabilidade e disponibilidade para horários de pico.

---

## Funcionalidades Principais

- Gravar pedidos de clientes
- Cálculo automático de taxa (frete, adicionais)
- Cadastro e identificação do cliente com endereços salvos (pré-configurados e editáveis) e histórico de pedidos
- Status da loja (aberta/fechada) e horário de funcionamento
- Pedido mínimo e taxa de entrega por bairro/zona
- Observações no pedido (gerais e por item) e campo de troco para pagamento em dinheiro
- Cancelamento de pedido com registro de motivo
- Notificações de status do pedido ao cliente via WhatsApp
- CRUD de valores, sabores, combinações, bebidas e demais acompanhamentos
- Cardápio em categorias com foto, descrição, preço, combos e destaques
- Marcação de item esgotado/indisponível
- Carrinho com resumo e comprovante de confirmação do pedido
- Tipos de pedido: entrega e retirada no local (retirada configurável on/off)
- Aceite/recusa do pedido pelo estabelecimento
- CRUD de pedidos de forma manual
- Página de apresentação da pizzaria
- Cadastro de entregadores da pizzaria
- Escalabilidade e chamada automática de entregador do iFood ou 99, se possível
- Agendamento de pedidos
- Cadastro de formas de pagamento
- Encaminhamento para atendimento via WhatsApp
- Envio automático do link do site quando o cliente chama no WhatsApp
- Flags de risco no pedido (primeiro pedido, pagamento na entrega) e bloqueio de número
- Confirmação de pagamento Pix via gateway (sem confiar em comprovante)
- Visão do entregador (pedido, itens/bebida, pagamento com baixa, contato com cliente) com rota via link Waze/Maps
- Exportação de dados de pedidos e controle financeiro para dashboard
- Dashboard de atividade
- Lista de compras e demandas recorrentes de ingredientes e insumos
- Agenda de compras
- Integração com WhatsApp para pedidos do bot (requisito secundário)
- Painel de Produção KDS (Kitchen Display System)
- Controle de tempo de preparo e estimativa de entrega ao cliente
- Integração com Google Maps para acompanhamento de entrega (requisito secundário/melhor esforço)

---

## 1. Requisitos Funcionais Críticos

Estes requisitos impactam diretamente o design dos microsserviços ou módulos da arquitetura.

### 1.1 Gestão de Cardápio Dinâmico
- Organização do cardápio em categorias (pizzas, bebidas, sobremesas, etc.), com nome, foto, descrição e preço por item.
- Cadastro de combos e itens em destaque.
- Marcação de disponibilidade do item ("esgotado hoje") para evitar venda de item indisponível, sem depender do controle de estoque completo.
- Permitir customização de itens, como borda recheada.
- Suportar sabores meio a meio com cálculo de preço com base no maior valor ou média.
- Permitir remoção de ingredientes e customização de pizzas.

### 1.2 Múltiplos Canais de Entrada (Omnichannel)
- Centralizar pedidos de Web/Mobile próprio.
- Incluir pedidos de entrada manual (telefone/atendente) e de retirada no local (quando ativada).
- Integrar com marketplaces como iFood e WhatsApp Business.
- Atendimento via WhatsApp com envio automático do link do site para o cliente fazer o pedido de forma estruturada, sem triagem que bloqueie o cliente.

### 1.3 Geolocalização e Entrega
- Integração com APIs de mapas para cálculo dinâmico de raio de entrega e taxa de frete.
- Suporte para despacho e acompanhamento de entregadores.

### 1.4 Painel de Produção KDS
- Tela em tempo real para a cozinha gerenciar a fila de pizzas.
- Status de pedido: Preparando → No Forno → Pronto/Despachado.
- Atualizações rápidas para reduzir tempos de espera.
- Impressão de comanda de produção como opção/backup, caso a tela do KDS fique indisponível (opcional).

### 1.5 Controle de Tempo de Preparo e Estimativa de Entrega
- Definição de tempo de preparo padrão por item ou categoria (ex: pizza, bebida, sobremesa).
- Ajuste dinâmico do tempo estimado conforme a fila de produção e o horário de pico.
- Cálculo da estimativa total ao cliente (tempo de preparo + tempo de deslocamento da entrega).
- Exibição do tempo estimado no momento da confirmação do pedido e atualização durante o acompanhamento.
- Registro de tempos reais por etapa (Preparando → No Forno → Pronto → Despachado) para histórico e indicadores.
- Alertas no KDS para pedidos que ultrapassarem o tempo previsto (SLA de cozinha).

### 1.6 Processamento de Pagamentos Online
- Integração segura com gateway para Pix, cartões de crédito e débito.
- Suporte também a pagamento na entrega.

### 1.7 Status da Loja e Horário de Funcionamento
- Configuração de horários de funcionamento por dia da semana.
- Indicação de loja aberta/fechada e bloqueio de novos pedidos fora do expediente.
- Fechamento manual temporário (ex: alta demanda ou falta de insumo).

### 1.8 Cadastro e Identificação do Cliente
- Identificação do cliente por telefone/nome e manutenção do histórico de pedidos.
- Armazenamento de múltiplos endereços por cliente.
- Endereço padrão pré-configurado e pré-preenchido no momento do pedido.
- Opção de alterar, escolher outro ou cadastrar novo endereço a qualquer momento.
- Tratamento dos dados conforme LGPD (ver 2.3).

### 1.9 Regras de Entrega: Pedido Mínimo e Taxa por Zona
- Definição de valor de pedido mínimo (global ou por região).
- Tabela de taxa de entrega por bairro/zona, complementando o cálculo por raio/distância (ver 1.3).
- Validação do endereço dentro da área de cobertura antes de confirmar o pedido.

> **Nota:** Iniciar de forma simples com tabela de CEP/bairro → taxa, sem necessidade de mapa ou geocodificação. A evolução para raio dinâmico via geolocalização (ver 1.3) fica como etapa posterior, evitando elevar a complexidade no MVP.

### 1.10 Detalhes e Personalização do Pedido
- Campo de observações gerais do pedido e observações por item (ex: "sem cebola").
- Campo de troco para pagamento em dinheiro ("troco para R$X").
- Reaproveitamento das customizações de cardápio (ver 1.1).

### 1.11 Ciclo de Vida do Pedido
- Aceite ou recusa do pedido recebido pelo estabelecimento (com motivo da recusa) antes de enviá-lo à produção/KDS.
- Cancelamento de pedido com registro obrigatório do motivo.
- Notificações automáticas de status ao cliente via WhatsApp (Confirmado → Em preparo → Saiu para entrega → Entregue).
- Reuso da arquitetura orientada a eventos (ver 2.1) para o disparo das notificações.

### 1.12 Carrinho e Confirmação do Pedido
- Carrinho com adição/remoção de itens e ajuste de quantidade.
- Resumo do pedido com subtotal, taxa de entrega e total antes da confirmação.
- Comprovante de confirmação ao cliente com número do pedido, itens, total, endereço, forma de pagamento e tempo estimado.

### 1.13 Tipo de Pedido: Entrega e Retirada no Local
- Suporte aos tipos de pedido "entrega" e "retirada no local (buscar na loja)".
- A opção de retirada no local deve ser configurável (ligada/desligada) pela loja.
- Quando a retirada estiver ativa, não aplicar taxa de entrega e exibir endereço/instruções de retirada.

### 1.14 Validação de Pedido e Prevenção de Fraude (leve)
- Vínculo do pedido ao número de WhatsApp de origem, como verificação implícita do cliente.
- Confirmação de pagamento Pix exclusivamente via gateway/webhook — nunca por comprovante/print enviado pelo cliente.
- Flags de risco no painel de pedidos: primeiro pedido do cliente e pagamento na entrega (dinheiro).
- Manutenção e gestão dessas flags para apoiar a decisão de aceite/recusa (ver 1.11).
- Bloqueio de número de telefone em caso de trote reincidente.
- Sem triagem que bloqueie o cliente: as verificações ocorrem do lado da loja, preservando o fluxo simples de pedido (ver 2.4).

### 1.15 Visão do Entregador
- Acesso do entregador por login simples (telefone + PIN) ou link por turno.
- Atribuição manual do pedido a um entregador pela loja (atribuição automática fica como evolução futura do módulo).
- Visualização dos pedidos atribuídos ao entregador.
- Detalhes da entrega: itens do pedido (incluindo indicação de bebida), endereço e forma de pagamento (com destaque para pagamento na entrega e valor/troco).
- Contato rápido com o cliente por link direto de ligação/WhatsApp (tel:/wa.me).
- Atualização do status da entrega (Saiu para entrega → Entregue).
- Baixa de pagamento ao confirmar a entrega: registrar se já estava pago (Pix/cartão online) ou recebido em dinheiro (com troco), para reconciliação financeira.
- Registro de insucesso de entrega com motivo (cliente ausente, endereço incorreto, recusa do pedido).
- Navegação por link externo: geração de rota para abrir no Waze ou Google Maps ao iniciar a entrega (sem mapa embarcado).
- Notificação ao entregador quando um pedido é atribuído a ele, reutilizando a arquitetura orientada a eventos (ver 2.1) — opcional.
- Fechamento por entregador ao fim do turno (nº de entregas e dinheiro a acertar), exportável ao Dashboard — opcional.
- Mapa/rastreamento embarcado é complexidade dispensável — implementar apenas se for de baixo esforço (ver 3).

---

## 2. Requisitos Não Funcionais

### 2.1 Desempenho e Escalabilidade
- Elasticidade para horários de pico (ex: sextas e domingos, 19h-22h).
- Suportar aumento repentino de acessos sem degradação.
- Baixa latência no KDS: atualização menor que 2 segundos desde a finalização do pedido.
- Arquitetura orientada a eventos (EDA) para notificação instantânea de mudanças de status.

### 2.2 Disponibilidade e Confiabilidade
- Operação offline parcial: registro manual de pedidos e cozinha (KDS) devem continuar com internet instável.
- Sincronização local dos dados e envio para a nuvem após retorno da conexão.
- Garantia de entrega de mensagens e idempotência para evitar duplicidade de pedidos ou cobranças.

### 2.3 Segurança e Conformidade
- Criptografia em trânsito (HTTPS/TLS) e em repouso.
- Conformidade com LGPD para armazenamento de dados de clientes (endereços, telefones, histórico de compras).
- Isolamento de dados sensíveis de pagamento: não armazenar dados completos de cartão de crédito.
- Uso de tokenização via gateway de pagamento.

### 2.4 Usabilidade e Compatibilidade
- Interface responsiva e mobile-first, já que a maioria dos pedidos vem pelo celular (Web/PWA).
- Fluxo de pedido simples e com poucos passos, do cardápio à confirmação.

---

## 3. Requisitos de Escopo Secundário

Itens planejados como extensões, após a entrega das funcionalidades essenciais (web-first).

- Integração com WhatsApp para pedidos enviados pelo bot, com roteamento desses pedidos para o sistema interno.
- Chamada automática de entregador de marketplaces como iFood ou 99, se houver suporte via API.
- Acompanhamento do trajeto do motoboy em tempo real (Google Maps), apenas se for sem custo ou de baixo custo. Não é impeditivo — fica entre os últimos itens a serem implementados.
- Emissão de nota fiscal (NFC-e/NFe): totalmente secundário; tratar como compliance a ser planejado fora do MVP.
- Mapa/navegação embarcada na visão do entregador (em vez de link externo para Waze/Google Maps): apenas se for de baixo esforço.

### 3.1 Fora do Escopo do MVP
- Aplicativo nativo (iOS/Android): a prioridade é a experiência Web/PWA, que cobre todo o fluxo de delivery sem o custo de manutenção e publicação em lojas de aplicativos. Será considerado apenas em fase futura.
- Programa de fidelidade/pontos: adiado por adicionar um módulo de regras próprio.

---

## 4. Módulos e Componentes Esperados

- Módulo de Pedidos (inclui aceite/recusa e validação antifraude leve)
- Módulo de Clientes (cadastro, endereços e histórico)
- Módulo de Cardápio e Customização
- Módulo de Pagamentos
- Módulo de Entregas e Geolocalização
- Módulo de Cozinha/KDS
- Módulo de Relatórios e Dashboard (vendas por período, itens/sabores mais vendidos, ticket médio, horários de pico)
- Módulo de Compras e Estoque
- Módulo de Entregadores (cadastro e visão de entregas)
- Módulo de Integrações (WhatsApp, iFood, 99, Google Maps)

---

## 5. Prioridades Iniciais

1. Registro de pedidos e cálculo de taxa (com pedido mínimo e taxa por zona)
2. Cadastro e identificação do cliente, com endereços pré-configurados e editáveis
3. CRUD de cardápio em categorias (foto, preço, combos), sabores e acompanhamentos, com marcação de item esgotado
4. Carrinho, resumo e comprovante do pedido; tipos de pedido (entrega/retirada configurável)
5. Status da loja e horário de funcionamento
6. Detalhes do pedido (observações e troco) e cadastro de formas de pagamento
7. Ciclo do pedido: aceite/recusa com flags de risco (1º pedido, pagamento na entrega), cancelamento com motivo e notificações de status via WhatsApp
8. Página de apresentação da pizzaria
9. Cadastro de entregadores
10. Agendamento de pedidos
11. Dashboard e relatórios (vendas, itens mais vendidos, ticket médio) e exportação de dados
12. KDS para cozinha, com controle de tempo de preparo e estimativa de entrega
13. Visão do entregador (pedido, itens, pagamento) com navegação via link Waze/Maps
14. Integração com WhatsApp e marketplaces (secundária)
15. Acompanhamento do trajeto do motoboy / Google Maps (secundária — entre os últimos)
16. Emissão de nota fiscal (secundária)

---

## 6. Observações

- O sistema deve ser preparado para futura divisão em microsserviços ou módulos claros.
- Requisitos secundários devem ser planejados como extensões depois da entrega das funcionalidades básicas.
- A arquitetura deve priorizar disponibilidade local e sincronização confiável para a operação da pizzaria.
- A entrega prioriza a plataforma Web/PWA; aplicativo nativo fica para fase futura.
