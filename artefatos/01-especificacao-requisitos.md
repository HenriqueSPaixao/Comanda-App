# Especificação de Requisitos — Forneria Guadalupe

> Artefato da fase **Planejar e Elaborar**. Estrutura conforme **Larman, _Utilizando UML e Padrões_ (1ª ed.), Cap. 5 — Compreendendo Requisitos (§5.2 a §5.7)**.
> Este documento reúne: Visão geral, Clientes, Objetivos, **Funções do sistema** e **Atributos do sistema**.
> O Glossário e o Relatório de Investigação Preliminar estão em arquivos separados (ver [00-indice-artefatos.md](00-indice-artefatos.md)).

---

## 1. Visão geral (§5.2)

**Contexto e problema.** Pizzarias e pequenos serviços de delivery operam pedidos de forma majoritariamente manual e fragmentada (telefone, WhatsApp, anotações), com erros de pedido, dificuldade de controlar taxas/entregas e queda de desempenho em pico. Cada negócio precisaria de um sistema próprio — caro e demorado de construir individualmente.

**Proposta.** Uma **plataforma de delivery white-label e multi-tenant** (Web/PWA, mobile-first) que **qualquer pizzaria ou serviço de delivery de comida adota sob a própria marca**, integrando e automatizando o ciclo completo do pedido — do cardápio à entrega — num só fluxo (consumidor → atendimento → cozinha/KDS → entregador), com pagamento online e notificações. Cada contratante é um **tenant** isolado, com cardápio, zonas, horários, pagamento e identidade visual próprios.

**Tenant-piloto.** A **Forneria Guadalupe** (pizzaria com delivery e retirada) é o **primeiro tenant e base de validação** da plataforma.

**Escopo (MVP).**
- *Operação por tenant:* gestão de cardápio; pedidos (web, manual e WhatsApp); clientes e endereços; taxa por zona e pedido mínimo; pagamento online e na entrega; ciclo do pedido (aceite/recusa, cancelamento, notificações); KDS com estimativa; visão do entregador; configuração da loja; dashboard.
- *Plataforma:* multi-tenancy com **isolamento de dados**, **configuração e branding por tenant** (white label) e **provisionamento de novos tenants**.

**Fora do escopo (MVP).** Aplicativo nativo; programa de fidelidade; emissão fiscal (NFC-e/NFe); integrações com marketplaces (iFood/99) e rastreamento por mapa; segmentos fora de **delivery de comida** (ex.: farmácia, mercado).

**Qualidades-chave.** Multi-tenancy com **isolamento**; **configurabilidade/branding** (white label); resiliência a internet instável (registro manual + KDS com sincronização); escalabilidade para picos; fluxo de pedido simples (sem triagem que bloqueie o consumidor); e conformidade com a **LGPD**.

## 2. Clientes (§5.4)

Com o modelo white-label, há **dois níveis de cliente**, mais o provedor da plataforma:

- **Contratante (tenant / lojista)** — pizzaria ou serviço de delivery de comida que **licencia a plataforma sob a própria marca**. É o **cliente pagante** do produto. Configura cardápio, zonas, horários, formas de pagamento e identidade visual.
- **Consumidor final** — pessoa que faz pedidos na loja de um contratante. **Não** é cliente do SaaS: é usuário da instância (tenant) daquele lojista.
- **Provedor da plataforma** — operador que **provisiona e administra** os tenants (stakeholder de operação; detalhado no [03-relatorio-investigacao-preliminar.md](03-relatorio-investigacao-preliminar.md)).

**Tenant de referência (piloto):** **Forneria Guadalupe** — pizzaria com delivery e retirada no local; primeiro contratante e base de validação.

## 3. Objetivos (§5.3 e §5.5)

**Objetivo geral:** oferecer uma **plataforma white-label de delivery** que permita a qualquer pizzaria ou serviço de delivery de comida operar todo o ciclo do pedido **sob a própria marca**, de forma **mais rápida, melhor e mais barata** do que construir um sistema próprio.

**Objetivos específicos — Plataforma (provedor):**
- Provisionar (onboarding) novos tenants com rapidez e configuração assistida.
- Isolar dados e personalizar (branding, cardápio, zonas, pagamento) por tenant, **sem alterar código**.
- Escalar para muitos tenants e sustentar picos de demanda sem degradação.

**Objetivos específicos — Operação do contratante (tenant):**
- Registrar pedidos rápido e com poucos passos (web, WhatsApp e entrada manual).
- Calcular automática e corretamente a taxa de entrega e o total do pedido.
- Reduzir o tempo de espera com controle de produção (KDS) e estimativas.
- Controlar o caixa e a operação (dashboard, relatórios, reconciliação de entregas).
- Operar mesmo com internet instável (registro manual + cozinha).

**Objetivos específicos — Consumidor final:**
- Fluxo de pedido simples, sem triagem que o bloqueie.
- Identificação rápida e reuso de endereços/histórico; acompanhamento de status.

---

## 4. Funções do sistema (§5.6)

> Teste de função (§5.6): *"O sistema deveria fazer ⟨X⟩."*
> Categorias (§5.6.1): **Evidente** · **Oculta** · **Enfeite**. Lista representativa, não exaustiva (como no próprio estudo de caso do livro).
> **Escopo:** R1–R12 são funções executadas **no contexto de um tenant**; **R13** são funções da **plataforma** (multi-tenant / white-label).

### R1 — Cardápio
| Ref# | Função | Categoria |
|---|---|---|
| R1.1 | Exibir cardápio por categorias (foto, descrição, preço, combos) | Evidente |
| R1.2 | CRUD de itens, valores, sabores, bebidas e acompanhamentos | Evidente |
| R1.3 | Marcar item como esgotado/indisponível | Evidente |
| R1.4 | Customizar item (meio a meio, borda recheada, remover ingrediente) e calcular preço (maior valor ou média) | Evidente |
| R1.5 | Persistir o cardápio em armazenamento | **Oculta** |
| R1.6 | Destacar itens em vitrine | Enfeite |
| R1.7 | Definir preço promocional (de/por) por item | Evidente |
| R1.8 | Controlar estoque de produtos e adicionais; esgotar automaticamente ao zerar | Evidente |
| R1.9 | Cadastrar combos com escolhas: a loja define grupos (ex.: 1 pizza grande tradicional à escolha + 1 refrigerante 2 L à escolha), o preço fechado e a validade | Evidente |
| R1.10 | Cadastrar promoções da loja (de/por com período, dia da semana e horário, 2ª pizza com desconto, entrega grátis acima de um valor), que entram e saem sozinhas | Evidente |
| R1.11 | Buscar no cardápio por nome ou ingrediente e filtrar por "Promoções e combos" e por etiqueta | Evidente |
| R1.12 | Marcar itens com etiquetas criadas pela loja (ex.: Vegetariana, Picante, Novidade) | Evidente |

> **Combos, promoções e filtros (18/11/2026).** Pedido do dono do produto: a loja cadastra os próprios combos e promoções, e o cliente filtra o cardápio. Os combos têm escolhas por grupo. As regras estão na SRS ([06 §3.2.1.5](06-especificacao-requisitos-ieee830.md)).

### R2 — Pedido e Carrinho
| Ref# | Função | Categoria |
|---|---|---|
| R2.1 | Registrar pedido (web, manual/atendente, retirada) | Evidente |
| R2.2 | Gerir carrinho (adicionar/remover/quantidade) e resumo (subtotal + taxa + total) | Evidente |
| R2.3 | Emitir comprovante de confirmação (nº, itens, total, endereço, pagamento, tempo estimado) | Evidente |
| R2.4 | Registrar observações gerais/por item e troco | Evidente |
| R2.5 | Agendar pedido | Evidente |
| R2.6 | Registrar/persistir pedidos completados (histórico) | **Oculta** |

### R3 — Cliente
| Ref# | Função | Categoria |
|---|---|---|
| R3.1 | Identificar cliente (telefone/nome) e manter histórico | Evidente |
| R3.2 | Manter múltiplos endereços; padrão pré-preenchido; editar/cadastrar novo | Evidente |
| R3.3 | Persistir dados do cliente conforme LGPD | **Oculta** |
| R3.4 | Guardar o ponto de entrega com o endereço do cliente e sugeri-lo no próximo pedido | Evidente |

### R4 — Entrega e Taxa
| Ref# | Função | Categoria |
|---|---|---|
| R4.1 | Calcular taxa de entrega por taxa única ou por bairro/zona (tabela) | Evidente |
| R4.2 | Validar pedido mínimo (global ou por região) | Evidente |
| R4.3 | Validar endereço dentro da área de cobertura | Evidente |
| R4.4 | Suportar tipos entrega, retirada e consumo no local (cada um configurável on/off; sem taxa na retirada e no consumo no local) | Evidente |
| R4.5 | Calcular taxa por cidade ou por distância (km) via geolocalização (evolução pós-MVP) | Enfeite |
| R4.6 | Gerar QR Code do cardápio para delivery e para consumo no local (mesa) | Evidente |
| R4.7 | Pedir o ponto de entrega no mapa: localização atual do aparelho (com permissão do cliente) ou link do Google Maps colado por ele; opcional, mas oferecido em destaque | Evidente |
| R4.8 | Proteger o ponto de entrega: pontos salvos só aparecem para o próprio cliente, e o entregador vê só o da entrega dele, até ela fechar | **Oculta** |

> **Localização do cliente (18/11/2026).** Pedido do dono do produto: na entrega, o sistema pede a localização do cliente para o entregador chegar certo. É opcional, mas fica em destaque, e o ponto fica salvo e é sugerido no próximo pedido. Regras e privacidade na SRS ([06 §3.2.1.4](06-especificacao-requisitos-ieee830.md)).

### R5 — Pagamento
| Ref# | Função | Categoria |
|---|---|---|
| R5.1 | Cadastrar formas de pagamento | Evidente |
| R5.2 | Processar Pix/cartão via gateway | Evidente |
| R5.3 | Confirmar **Pix automático** via **webhook** do gateway (o comprovante nunca substitui o webhook) | **Oculta** |
| R5.4 | Tratar pagamento na entrega (dinheiro/troco) | Evidente |
| R5.5 | Tokenizar e **não** armazenar dados completos de cartão | **Oculta** |
| R5.6 | Aceitar **Pix manual**: exibir a chave/QR da loja, receber o comprovante anexado ao pedido e registrar a conferência feita pela loja | Evidente |
| R5.7 | Aplicar taxa ou desconto conforme a forma de pagamento escolhida | Evidente |
| R5.8 | Aceitar cartão na entrega (crédito ou débito na maquininha levada pelo entregador) | Evidente |

> **Cartão (18/11/2026).** Decisão do dono do produto: no lançamento, cartão só na entrega, com a maquininha que a loja já tem. O cartão online (R5.2) vem depois, pelo mesmo gateway do Pix. A SRS ([06 §3.2.1.6](06-especificacao-requisitos-ieee830.md)) explica como um gateway cobra e por que não vale montar um próprio.

### R6 — Ciclo do Pedido
| Ref# | Função | Categoria |
|---|---|---|
| R6.1 | Aceitar/recusar pedido (com motivo) antes da produção | Evidente |
| R6.2 | Cancelar pedido com motivo obrigatório | Evidente |
| R6.3 | Notificar status ao cliente via WhatsApp (Confirmado → Em preparo → Saiu → Entregue) | Evidente |
| R6.4 | Disparar eventos de mudança de status (EDA) | **Oculta** |
| R6.5 | Encaminhar para atendimento no WhatsApp e enviar link do site | Evidente |
| R6.6 | Aceitar e despachar pedidos automaticamente (configurável por tempo) | Evidente |
| R6.7 | Personalizar as mensagens de status enviadas ao cliente | Evidente |

### R7 — Produção / KDS / Tempo
| Ref# | Função | Categoria |
|---|---|---|
| R7.1 | Exibir fila da cozinha em tempo real (Preparando → No Forno → Pronto/Despachado) | Evidente |
| R7.2 | Definir tempo de preparo por item/categoria | Evidente |
| R7.3 | Calcular e exibir estimativa total (preparo + deslocamento) | Evidente |
| R7.4 | Registrar tempos reais por etapa (histórico/indicadores) | **Oculta** |
| R7.5 | Alertar SLA de cozinha (pedido atrasado) | Evidente |
| R7.6 | Imprimir pedidos automaticamente em impressora térmica (58/80 mm), por setor, em formato completo ou reduzido | Evidente |
| R7.7 | Cadastrar setores de produção (cozinha, bar, balcão) e rotear os itens por setor no KDS e na impressão | Evidente |
| R7.8 | Manter uma fila única de pedidos por loja, alimentada automaticamente pelo site/app, pelo atendimento do WhatsApp e pelo marketplace, e também pelos pedidos lançados à mão | Evidente |
| R7.9 | Preservar a sequência da fila: pedido novo entra no fim, na ordem de chegada, sem desfazer as mudanças manuais | Evidente |
| R7.10 | Permitir que usuário com permissão mude a ordem da fila | Evidente |
| R7.11 | Sincronizar a fila (entradas, ordem e tempos) em tempo real em todas as telas e aparelhos | **Oculta** |
| R7.12 | Registrar automaticamente o tempo estimado de cada pedido ao entrar na fila e permitir que usuário com permissão o altere | Evidente |

> **Fila de pedidos (12/11/2026).** Requisito do dono do produto: todos os canais caem na mesma fila, a fila mantém a sequência, e quem tiver permissão muda a ordem e os tempos. As regras estão na SRS ([06 §3.2.1.2](06-especificacao-requisitos-ieee830.md)).

### R8 — Entregador
| Ref# | Função | Categoria |
|---|---|---|
| R8.1 | Cadastrar entregadores | Evidente |
| R8.2 | Login simples (telefone + PIN) ou link por turno | Evidente |
| R8.3 | Atribuir pedido manualmente a um entregador | Evidente |
| R8.4 | Exibir pedidos atribuídos e detalhes (itens/bebida, endereço, pagamento/troco) | Evidente |
| R8.5 | Acionar contato com o cliente (tel:/wa.me) | Evidente |
| R8.6 | Atualizar status (Saiu → Entregue) e dar baixa de pagamento | Evidente |
| R8.7 | Registrar insucesso de entrega com motivo | Evidente |
| R8.8 | Gerar rota Waze/Google Maps (link externo) | Evidente |
| R8.9 | Reconciliar financeiramente as baixas de pagamento | **Oculta** |
| R8.10 | Notificar entregador na atribuição / fechamento de turno | Enfeite |
| R8.11 | Gerar relatório de acerto com os entregadores (entregas, taxas, dinheiro recebido) | Evidente |
| R8.12 | Enviar a entrega para o WhatsApp do entregador (endereço, itens, pagamento/troco, rota), com um link para ele confirmar saída, entrega e recebimento sem instalar app | Evidente |
| R8.13 | Escolher o modo de envio ao entregador (link, API oficial ou cliente não oficial) e voltar para o link quando o modo automático falha | Evidente |

> **Entregador sem app (13/11/2026).** No início, a entrega vai para o WhatsApp do entregador; o app com login (R8.2) fica para depois. Como enviar e quanto custa: SRS ([06 §3.2.1.3](06-especificacao-requisitos-ieee830.md)).

### R9 — Loja / Operação
| Ref# | Função | Categoria |
|---|---|---|
| R9.1 | Configurar horário por dia; indicar aberta/fechada; bloquear pedidos fora do expediente | Evidente |
| R9.2 | Fechar manualmente em caráter temporário | Evidente |
| R9.3 | Exibir página de apresentação da pizzaria | Evidente |
| R9.4 | Cadastrar os usuários da loja e definir o que cada um pode fazer (permissões, ex.: mudar a ordem da fila, alterar tempos) | Evidente |
| R9.5 | Registrar quem fez cada alteração e quando (trilha de auditoria) | **Oculta** |

### R10 — Gestão / Relatórios / Compras
| Ref# | Função | Categoria |
|---|---|---|
| R10.1 | Exibir dashboard de atividade | Evidente |
| R10.2 | Gerar relatórios (vendas, mais vendidos, ticket médio, picos) | Evidente |
| R10.3 | Exportar dados de pedidos e financeiro | **Oculta** |
| R10.4 | Manter lista de compras/insumos recorrentes e agenda de compras | Evidente |
| R10.5 | Registrar compras e gastos fixos e variáveis por categoria | Evidente |
| R10.6 | Planejar o orçamento do mês e as contas a pagar, comparando planejado e realizado | Evidente |
| R10.7 | Exibir o balanço do período (vendas, descontos, taxas, gastos e resultado) | Evidente |
| R10.8 | Projetar as vendas a partir do histórico da loja | Evidente |

### R11 — Validação e Antifraude Leve
| Ref# | Função | Categoria |
|---|---|---|
| R11.1 | Vincular pedido ao número de WhatsApp de origem | **Oculta** |
| R11.2 | Exibir flags de risco (1º pedido, pagamento na entrega) no painel | Evidente |
| R11.3 | Bloquear número de telefone reincidente (trote) | Evidente |
| R11.4 | Denunciar cliente que lesou a loja e alertar as demais lojas da plataforma (sinal compartilhado, sem expor dados pessoais — LGPD) | Evidente |

### R12 — Integrações (em geral secundárias)
| Ref# | Função | Categoria |
|---|---|---|
| R12.1 | Receber pedidos do bot do WhatsApp | Enfeite |
| R12.2 | Acionar entregador de iFood/99 automaticamente | Enfeite |
| R12.3 | Acompanhar trajeto do motoboy (Google Maps) | Enfeite |
| R12.4 | Emitir nota fiscal (NFC-e/NFe) | Enfeite |
| R12.5 | Integrar Pixel do Facebook e Google Ads (conversão de campanhas) | Enfeite |

### R13 — Plataforma (Multi-tenant / White-label)
| Ref# | Função | Categoria |
|---|---|---|
| R13.1 | Provisionar/cadastrar novo tenant (onboarding) | Evidente |
| R13.2 | Configurar branding por tenant (logo, cores, domínio/subdomínio) | Evidente |
| R13.3 | Isolar os dados por tenant (cada tenant acessa apenas os seus) | **Oculta** |
| R13.4 | Resolver o tenant da requisição (por domínio/subdomínio) e rotear | **Oculta** |
| R13.5 | Suspender/reativar um tenant | Evidente |
| R13.6 | Gerenciar assinatura/plano do tenant (billing) | Enfeite |
| R13.7 | Agrupar lojas do mesmo dono (matriz/filiais, franquias) compartilhando clientes e fidelidade | Evidente |

> **Paridade com a Bigdim (12/11/2026).** O dono do produto decidiu que o Comanda incorpora os requisitos do análogo primário, a Bigdim ([08](08-analise-sistema-analogo.md) §3.1). Daí vêm R1.7, R1.8, R4.4–R4.6 (ampliados), R5.6, R5.7, R6.6, R6.7, R7.6 (promovido de Enfeite), R7.7, R8.11, R11.4, R12.5, R13.7 e os grupos R14–R16 abaixo. A fase de cada um (MVP, 2 ou 3) está na SRS ([06 §3.2.1.1](06-especificacao-requisitos-ieee830.md)).

### R14 — Marketing e Relacionamento (WhatsApp)
| Ref# | Função | Categoria |
|---|---|---|
| R14.1 | Disparar mensagens em massa via WhatsApp para um público | Evidente |
| R14.2 | Agendar disparos (dia, hora e frequência) | Evidente |
| R14.3 | Criar públicos (idade, sexo, tempo desde a última compra etc.) | Evidente |
| R14.4 | Recuperar automaticamente clientes inativos | Evidente |
| R14.5 | Manter lista de quem não quer receber marketing e descadastro por link (opt-out, LGPD) | Evidente |
| R14.6 | Enviar pesquisa de satisfação após o pedido | Evidente |
| R14.7 | Executar os disparos no servidor, sem depender de computador ligado na loja | **Oculta** |

### R15 — Fidelização, Cupons e Promoções
| Ref# | Função | Categoria |
|---|---|---|
| R15.1 | Programa de fidelidade com cashback ou pontos (por unidade ou por valor), identificado só pelo telefone | Evidente |
| R15.2 | Cartão fidelidade digital e área do cliente com saldo e pontos | Evidente |
| R15.3 | Notificar saldo e pontos via WhatsApp | Evidente |
| R15.4 | Loja de prêmios com resgate online | Evidente |
| R15.5 | Cupons de desconto online e impressos (por código/palavra-chave, link ou WhatsApp) | Evidente |
| R15.6 | Promoções automáticas: entrega grátis e desconto na primeira compra | Evidente |
| R15.7 | Indicação de clientes e sorteios | Enfeite |
| R15.8 | Cartão presente, cortesia e pré-pago | Enfeite |
| R15.9 | Relatório de pontos e resgates para o fechamento de caixa | Evidente |

### R16 — PDV e Salão (mesas e comandas)
| Ref# | Função | Categoria |
|---|---|---|
| R16.1 | Abrir e fechar mesas; várias comandas na mesma mesa; comandas sem mesa | Evidente |
| R16.2 | Reservar mesas | Evidente |
| R16.3 | App web do garçom para lançar pedidos da mesa | Evidente |
| R16.4 | Painel de lançamento de pedidos locais (balcão) e de delivery | Evidente |
| R16.5 | Pagamento parcial ou total da mesa ou da comanda | Evidente |
| R16.6 | Lançar produtos por peso e por leitor de código de barras | Enfeite |
| R16.7 | Gerar senha sequencial por pedido (chamada no balcão) | Evidente |
| R16.8 | Abrir e fechar caixa | Evidente |
| R16.9 | Baixar o estoque nas vendas do PDV | **Oculta** |

> **Nota (Larman §5.6.1):** as funções **Ocultas** — persistência (R1.5, R2.6, R3.3), confirmação via webhook (R5.3), tokenização (R5.5), disparo de eventos (R6.4), tempos reais (R7.4), reconciliação (R8.9), exportação (R10.3), vínculo de origem (R11.1), **isolamento/roteamento de tenant (R13.3, R13.4)**, disparo no servidor (R14.7), baixa de estoque no PDV (R16.9), sincronização da fila (R7.11) e trilha de auditoria (R9.5) — são justamente as que tendem a ser esquecidas no levantamento e precisam ser explicitadas.

---

## 5. Atributos do sistema (§5.7)

> Cada atributo possui **detalhe** e, quando aplicável, **restrição de limites** (limite obrigatório). Classificação **obrigatório/desejado** conforme §5.7.1.

| Atributo | Detalhe | Restrição de limites | Categoria | Funções afetadas |
|---|---|---|---|---|
| Tempo de resposta | Atualização do KDS em tempo real | **≤ 2 s** desde a finalização do pedido | Obrigatório | R6, R7 |
| Tolerância a falhas | Operação offline parcial (registro manual + KDS); sincroniza ao reconectar | Sem perda ou duplicação (idempotência e garantia de entrega) | Obrigatório | R2, R5, R6, R7 |
| Escalabilidade | Elasticidade para picos (sex./dom., 19h–22h) **e crescimento do nº de tenants** | Sem degradação sob aumento repentino de acessos | Obrigatório | Todas |
| Facilidade de uso | Mobile-first; fluxo de poucos passos; sem triagem que bloqueie o cliente | Do cardápio à confirmação em poucos passos | Obrigatório | R1, R2, R3 |
| Metáfora de interface | Web/PWA, responsiva, baseada em cardápio visual (fotos) | — | Obrigatório | R1, R2 |
| Plataforma de software/hardware | Web/PWA; **sem** app nativo no MVP | Navegadores móveis modernos | Obrigatório | — |
| Segurança e conformidade | HTTPS/TLS em trânsito e em repouso; LGPD; tokenização via gateway | **Não** armazenar dados completos de cartão | Obrigatório | R3, R5, R11 |
| Manutenibilidade | Arquitetura modular preparada para microsserviços; orientada a eventos (EDA) | — | Desejado | Arquitetura |
| Custo (integrações) | Rastreamento via Maps / chamada automática de entregador | Implementar apenas se sem custo ou de baixo custo | Desejado | R12 |
| **Multi-tenancy / Isolamento** | Cada tenant com dados e configuração isolados | **Um tenant nunca acessa dados de outro** | Obrigatório | R13, todas |
| **Configurabilidade (white label)** | Branding, cardápio, zonas, pagamento e horários configuráveis por tenant **sem alterar código** | Mudança de configuração não exige novo deploy | Obrigatório | R13, R1, R4, R9 |

### 5.1 Atributos relacionados a funções (§5.7.1)

| Ref# | Função | Atributo | Detalhe / Restrição | Cat. atributo |
|---|---|---|---|---|
| R7.1 | Exibir fila da cozinha (KDS) | Tempo de resposta | Atualização em ≤ 2 s | Obrigatório |
| R7.11 | Sincronizar a fila de pedidos | Tempo de resposta | Entrada, mudança de ordem e de tempo visíveis em todas as telas em ≤ 2 s | Obrigatório |
| R7.10, R7.12 | Mudar a ordem e o tempo estimado | Segurança | Só usuário com permissão; toda mudança registrada (quem, quando, antes e depois) | Obrigatório |
| R5.3 | Confirmar Pix automático via webhook | Segurança | Pix automático só é confirmado pelo gateway | Obrigatório |
| R5.6 | Aceitar Pix manual | Segurança | Comprovante anexado ao pedido; produção só começa após a conferência da loja | Obrigatório |
| R5.5 | Tratar cartão | Segurança | Tokenizar; não armazenar cartão | Obrigatório |
| R13.3 | Isolar dados por tenant | Multi-tenancy | Um tenant nunca acessa dados de outro | Obrigatório |
| R2.1 | Registrar pedido | Tolerância a falhas | Continua offline; sincroniza ao reconectar | Obrigatório |
| R6.3 | Notificar status | Tempo de resposta | Notificação instantânea via EDA | Desejado |

---

> **Limite deste artefato:** Casos de Uso (Cap. 6) e Esboço do Modelo Conceitual (Cap. 9) ainda **não** foram produzidos, conforme combinado.
