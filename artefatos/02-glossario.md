# Glossário — Comanda / Forneria Guadalupe

> Artefato da fase **Planejar e Elaborar** (Larman, 1ª ed., §5.8), **consolidado na fase Analisar** conforme o **Cap. 12 (Registrando Termos no Glossário)**: termos que viraram conceitos/atributos no [Modelo Conceitual](10-modelo-conceitual.md) ganharam **formato e domínio de valores** (ver §Tipos de Dados, ao final).

| Termo | Definição |
|---|---|
| **Pedido** | Solicitação de itens feita por um cliente, com tipo (entrega/retirada), itens, forma de pagamento e, quando entrega, endereço. |
| **Item** | Produto do cardápio (pizza, bebida, sobremesa, acompanhamento). |
| **Combo** | Conjunto vendido por preço fechado, montado pela loja em grupos de escolha (ex.: 1 pizza grande tradicional à escolha + 1 refrigerante 2 L à escolha). |
| **Grupo de escolha** | Parte de um combo que diz quantos itens o cliente escolhe e de onde (uma categoria ou uma lista), com acréscimo opcional por item. |
| **Promoção** | Desconto cadastrado pela loja, com a regra de quando vale: de/por com período, dia da semana e horário, 2ª pizza com desconto ou entrega grátis acima de um valor. Entra e sai sozinha. |
| **Etiqueta** | Marca criada pela loja e posta nos itens (Vegetariana, Picante, Novidade). Cada etiqueta em uso vira um filtro do cardápio. |
| **Meio a meio** | Pizza com dois sabores. O 2º sabor é outro item do cardápio, no mesmo tamanho; o preço segue a regra do meio a meio da loja (**maior valor** ou **média**). |
| **Borda recheada** | Customização que adiciona recheio à borda da pizza, com custo adicional. |
| **Bairro / Zona** | Unidade geográfica usada na tabela de taxa de entrega. |
| **Ponto de entrega** | Latitude e longitude do local de entrega, com a precisão em metros. Vem da localização do aparelho do cliente ou de um link do Google Maps. Completa o endereço, não o substitui. |
| **Localização aproximada** | Ponto que veio do aparelho com precisão pior que 100 m. A tela sugere colar o link do Maps, e a mensagem pede ao entregador que confirme com o cliente. |
| **Link curto do Maps** | Link `maps.app.goo.gl/…` que o app do Google Maps gera ao compartilhar. Não traz as coordenadas: o servidor abre o link, seguindo só endereços do Google, até o link longo. |
| **Link de rota** | Endereço do Google Maps ou do Waze que abre a navegação até o ponto de entrega (ou até o endereço, quando não há ponto). Vai na mensagem do entregador. |
| **Taxa de entrega (frete)** | Valor cobrado pela entrega, definido por bairro/zona. |
| **Pedido mínimo** | Valor mínimo de subtotal para que um pedido de entrega seja aceito. Um só para a loja (decisão de 26/11/2026). |
| **Retirada no local** | Tipo de pedido em que o cliente busca na loja; não aplica taxa de entrega. |
| **KDS (Kitchen Display System)** | Painel de produção da cozinha, em tempo real, com a fila de pedidos. |
| **SLA de cozinha** | Tempo de preparo previsto; ultrapassá-lo gera alerta no KDS. |
| **Comanda** | (1) Documento de produção do pedido, impresso por setor. (2) No salão (PDV), conta aberta de um cliente ou de uma mesa, que recebe lançamentos até ser paga. |
| **Setor de produção** | Área da loja que prepara parte dos itens (cozinha, bar, balcão); define onde cada item aparece no KDS e em qual impressora sai. |
| **Baixa de pagamento** | Registro, na entrega, de que o pedido foi pago (online) ou recebido (dinheiro/troco), para reconciliação. |
| **Reconciliação financeira** | Conferência entre os pagamentos esperados e os efetivamente recebidos. |
| **Flag de risco** | Marcação no pedido (ex.: 1º pedido, pagamento na entrega) que apoia a decisão de aceite/recusa. |
| **Gateway de pagamento** | Serviço externo que processa Pix, cartão de crédito e débito. Cobra um percentual por venda, sem mensalidade nos planos básicos. |
| **Adquirente (credenciadora)** | Empresa autorizada pelas bandeiras a processar cartão e pagar a loja (ex.: Cielo, Rede, Stone, Getnet). |
| **Prazo de recebimento** | Quantos dias o dinheiro de uma venda no cartão leva para cair na conta (na hora, 14 ou 30 dias). Quanto menor o prazo, maior a taxa. |
| **Chargeback (contestação)** | Devolução de uma compra no cartão contestada pelo titular. A loja perde o valor da venda e pode pagar tarifa. |
| **PCI DSS** | Norma de segurança das bandeiras para quem guarda, processa ou transmite número de cartão. Com o formulário do gateway, o número nunca passa pelo servidor da loja, que fica no nível mais simples da norma. |
| **Cartão na entrega** | Pagamento com cartão de crédito ou débito na maquininha que o entregador leva ou no balcão. Não usa gateway; o pagamento é dado como recebido na baixa. |
| **Webhook** | Chamada automática do gateway que confirma o pagamento; fonte da verdade para o Pix automático. |
| **Pix automático** | Pix cobrado pelo gateway; o pedido é confirmado sozinho quando chega o webhook. |
| **Pix expirado** | Pix automático que venceu (30 min) sem pagamento. O pedido é cancelado sozinho e o cliente pode fazer o pedido de novo com um toque. |
| **Pix divergente** | Pix automático pago com valor diferente do pedido. Não vai à cozinha sozinho: o gestor confere no gateway e libera, e fica registrado quem liberou. |
| **Link do pedido** | Endereço da LJ-04 que o cliente recebe. Não pede login: mostra tudo enquanto o pedido anda e esconde os dados pessoais quando ele termina (ou 12 h depois). |
| **Mensagem com falha** | Evento entre módulos que falhou 10 vezes seguidas e ficou parado. Aparece no console do provedor, com o último erro, para mandar de novo depois de corrigir a causa. |
| **App instalável** | A loja, o painel ou a cozinha posto na tela de início do celular, com nome e ícone próprios. Abre sem internet, com o aviso, mas só atualiza com a conexão. |
| **Certificado sob demanda** | O HTTPS de cada endereço de loja sai na primeira visita, depois de a API confirmar que a loja existe. Loja nova no console já sai com HTTPS. |
| **Cancelamento pela loja** | O gestor ou o balcão cancela o pedido até ele sair para entrega, com o motivo; fica registrado quem. Com o dinheiro dentro, a loja escolhe devolver (estorno ou à mão) ou compensar o cliente. |
| **Compensação** | Em vez de devolver o dinheiro do pedido cancelado, a loja combina outra coisa com o cliente (crédito, brinde, refazer); o combinado fica escrito no pedido. |
| **Fechamento do dia** | Relatório do gestor (PN-10): vendas por forma e por canal, o que está em aberto, o acerto com cada entregador, o caixa e os cancelados. |
| **Acerto do entregador** | No fechamento: o entregador fica com a taxa do bairro de cada corrida e devolve à loja o dinheiro que recebeu; o saldo diz quem paga quem. |
| **Conferência dos Pix** | Tarefa do servidor que, de minuto em minuto, pergunta ao gateway pelos Pix pendentes de cada loja. É a rede de segurança do webhook. |
| **Pix manual (Pix já pago na chave da loja)** | Pix feito direto na chave da loja, sem gateway. No lançamento manual (Ciclo 1), o cliente manda o comprovante pelo WhatsApp e o atendente confere no extrato **antes** de lançar: o pagamento já nasce aprovado e o pedido vai direto à cozinha. No site (depois), o cliente anexa o comprovante e a loja confere antes de liberar a produção. |
| **Cashback** | Parte do valor da compra devolvida como saldo para usar em pedidos futuros na mesma loja. |
| **Tokenização** | Substituição dos dados de cartão por um token, evitando armazenar o cartão. |
| **Idempotência** | Garantia de que reprocessar a mesma mensagem não duplica pedido nem cobrança. |
| **EDA (Arquitetura Orientada a Eventos)** | Estilo em que mudanças de status disparam eventos, usados para notificações instantâneas. |
| **PWA (Progressive Web App)** | Aplicação web instalável, mobile-first; plataforma-alvo do MVP. |
| **Despacho** | Ato de atribuir e enviar um pedido pronto a um entregador. |
| **Agendamento de pedido** | Pedido programado para preparo/entrega em horário futuro. |
| **Troco** | Valor em dinheiro a ser devolvido no pagamento em espécie. |
| **Marketplace** | Plataforma externa de pedidos (iFood, 99) integrada de forma secundária. |
| **Fila de pedidos** | Sequência única dos pedidos aptos de uma loja, de todos os canais, na ordem em que serão preparados. Começa pela ordem de chegada; quem tem permissão pode mudar a ordem. Aparece no KDS e no painel da loja. |
| **Canal de origem** | Por onde o pedido entrou: site/app, atendimento do WhatsApp, marketplace ou lançamento manual. Aparece no ticket da cozinha e na fila do balcão. |
| **Lançamento manual** | Pedido registrado pelo atendente no painel (PN-07, UC06), para quem pediu pelo telefone, no balcão ou numa conversa do WhatsApp. Segue as mesmas regras do site (cotação, promoções, pedido mínimo, taxa do bairro) e entra na mesma fila. |
| **Lançamento fora do horário** | Lançamento manual feito com a loja fechada. O sistema avisa e só confirma depois que o atendente aceita o aviso; o pedido fica marcado. Pelo site, loja fechada não recebe pedido. |
| **Modalidade do cartão** | Crédito ou débito, informado no lançamento quando a forma é cartão na entrega, para o entregador levar a maquininha certa e para a reconciliação. |
| **Fase de produção** | Etapa da cozinha configurada pela loja, com nome, ordem e tempo previsto (na Forneria: Preparo, 15 min, e Forno, 12 min). Cada fase tem uma fila única e a sua tela. |
| **Estação** | A tela (tablet) de uma fase, onde quem trabalha nela vê os tickets e toca em "Começar" e depois em "Enviar para…" ou "Pronto". A loja escolhe qual estação **envia ao entregador** (na Forneria, o forno); o balcão também pode enviar. |
| **Permissão** | Ação que o gestor libera para um usuário da loja (ex.: mudar a ordem da fila, alterar o tempo estimado). |
| **Trilha de auditoria** | Registro de quem fez cada alteração, quando, e o valor de antes e de depois. |
| **Saída (envio agrupado)** | Os pedidos prontos que o mesmo entregador leva de uma vez. Vão numa mensagem só, com um link por pedido; cada pedido tem a sua entrega e a sua baixa. |
| **Entregador guardado** | Nome e WhatsApp de quem já recebeu uma entrega da loja. Vira botão no envio; pode trocar de número ou sair da lista sem apagar o histórico. |
| **Entrega não feita** | Resultado de "Não consegui entregar", com o motivo. A entrega fecha sem baixa e o pedido volta à fila como Pronto, para ser reenviado. |
| **Papel (na loja)** | O que uma pessoa pode fazer no painel: *Gestor* (tudo) ou *Balcão* (a operação: fila, novo pedido, retirada, envio). O tablet da cozinha tem o papel *Cozinha*. |
| **Senha temporária** | Senha sorteada (ex.: `K7Q2-M9XA`) que o gestor passa à pessoa nova ou a quem esqueceu a própria. Vale só até o primeiro acesso, quando é trocada. |
| **Sessão** | O acesso aberto depois do login, guardado no servidor e lembrado por um cookie. Sair, desconectar ou tirar a pessoa da equipe encerram a sessão na hora. |
| **Tablet conectado** | Tablet da cozinha que digitou o código de conexão. Entra só nas telas da cozinha, sem senha, até o gestor desconectar. |
| **Código de conexão** | Seis dígitos que o gestor gera no painel para conectar um tablet. Vale 10 minutos e uma vez só. |
| **Console do provedor** | Área de quem opera a plataforma, em `console.<domínio>`: cadastrar lojas e gestores, senha nova do gestor, suspender e reativar lojas. |
| **App autenticador** | App do celular (Google Authenticator, Microsoft Authenticator…) que mostra um código de 6 dígitos que muda a cada 30 segundos (TOTP). O console pede esse código além da senha. |
| **Contratante** | Quem contrata a plataforma (razão social e CPF/CNPJ); pode ser diferente do nome da loja que o cliente vê. |
| **Pausa (dos pedidos)** | O gestor ou o balcão param os pedidos do site por 30 min, 1 h, 2 h ou até o próximo turno; no fim, a loja reabre sozinha. O site mostra "Pausada · volta às 20:30". Diferente da loja suspensa, que é do provedor. |
| **Tempo até o bairro** | Minutos que a entrega leva da loja ao bairro. Somados ao preparo, dão o tempo prometido ao cliente (ex.: 40 + 15 = 55 min). |
| **Bairro parado** | Bairro que a loja deixou de atender: sai da sacola, mas fica guardado, porque os pedidos antigos apontam para ele. Pode voltar a ser atendido. |
| **Loja suspensa** | Loja tirada do ar pelo provedor (UC22): site e painel mostram "fora do ar", e os dados ficam guardados até reativar. |
| **Link da entrega** | Endereço único enviado ao WhatsApp do entregador; abre a página daquela entrega sem login e expira quando ela fecha. |
| **Modo de envio** | Como a entrega chega ao WhatsApp do entregador: link (o operador toca em enviar), API oficial ou cliente não oficial (os dois últimos enviam sozinhos). |
| **Janela de 24 h** | Período depois que o contato manda mensagem à loja. Dentro dele, a loja responde com mensagens de serviço, mais baratas que as que ela inicia; as primeiras 1.000 do mês são grátis. |
| **Cliente não oficial** | Biblioteca que imita o WhatsApp Web para enviar mensagens sem a API da Meta. Não tem custo, mas viola os termos do WhatsApp e pode levar ao bloqueio do número. |

## Termos do Modelo Conceitual (cap. 12 — adicionados na fase Analisar)

| Termo | Definição |
|---|---|
| **Linha de Item** | Registro de um item vendido dentro de um pedido: quantidade, preço unitário **congelado** e customizações aplicadas. |
| **Item de Cardápio (especificação)** | Descrição vendável de um produto (nome, descrição, preço, foto); existe independentemente de haver pedidos (padrão *Especificação de Produto*, Larman §9.9). |
| **Opção de Customização** | Modificação admitida por um item (borda, meio a meio, extra), com preço adicional ou regra de cálculo. |
| **Zona de Entrega** | Conceito que materializa "bairro/zona": área com taxa própria; determina cobertura e frete do endereço. |
| **Etapa de Produção** | Registro de um estágio da cozinha (Preparando → No Forno → Pronto) com horários reais e tempo previsto; alimenta o KDS e os alertas de SLA. |
| **Baixa de Pagamento (registro)** | Registro criado na entrega ligando Entrega e Pagamento: o que foi recebido, troco e quando — insumo da reconciliação. |
| **Preço congelado (snapshot)** | Cópia do preço vigente no momento da compra (linha de item, taxa de entrega); mudanças futuras no cardápio não alteram pedidos passados. |
| **Tempo estimado** | Previsão (min) informada ao cliente; calculada sozinha quando o pedido entra na fila (tempo de preparo + deslocamento da zona). Quem tem permissão pode alterá-la, e o valor alterado à mão não é recalculado. |

## Tipos de Dados e Formatos (cap. 11/12 — domínios dos atributos)

| Tipo / Atributo | Formato / Domínio de valores |
|---|---|
| **Quantia** | Valor monetário em R$; decimal com 2 casas; ≥ 0; separador ponto (ex.: `49.90`). |
| **Telefone** | Só dígitos, DDI+DDD+número (ex.: `5561999998888`); 12–13 dígitos. |
| **Documento** | CPF (11 dígitos) ou CNPJ (14 caracteres), sem máscara. O CNPJ pode ser alfanumérico (Receita Federal, desde julho de 2026): 12 caracteres [0-9A-Z] + 2 dígitos verificadores. |
| **CEP** | 8 dígitos sem hífen (uso futuro; Ciclo 1 localiza por bairro/zona). |
| **Data/Hora** | ISO 8601 com fuso (ex.: `2026-07-08T19:30:00-03:00`). |
| **Status do Pedido** | `EmMontagem → AguardandoPagamento → EmProducao → Pronto → SaiuParaEntrega → Entregue` (+ `Cancelado` de qualquer estado ativo). Ciclo 1 sem aceite manual. |
| **Status do Pagamento** | `Pendente → Aprovado` (Pix automático/cartão, **só via webhook**) · `Aprovado` desde a criação (Pix manual lançado no balcão, comprovante já conferido) · `AguardandoConferencia → Aprovado` ou `Recusado` (Pix manual pelo site, depois) · `PendenteRecebimento → Recebido` (dinheiro e cartão na entrega, na baixa) · `Expirado`. |
| **Etapa de produção** | `Preparando`, `NoForno`, `Pronto`. |
| **Modalidade do cartão** | `Credito` ou `Debito`; obrigatória quando a forma é `CartaoNaEntrega`. |
| **Tipo de baixa** | `JaPagoOnline` (Pix ou Pix na chave da loja, sem valor), `RecebidoDinheiro` (com o troco) ou `RecebidoCartao` (o valor do pedido, sem troco). |
| **Tipo de opção** | `Tamanho`, `Borda`, `Extra` (catálogo de opções do cardápio). O tamanho dá o preço final; borda e extra somam. |
| **Faixa de tamanhos** | Grupo de tamanhos de uma linha de preço: Tradicionais (P 43, M 46, G 49), Especiais (P 60, M 64, G 69). |
| **Regra do meio a meio** | `MaiorValor` (vale o sabor mais caro, como na Forneria) ou `Media`. Configuração do cardápio. |
| **Forma de pagamento** | `Pix` (automático), `PixManual`, `Dinheiro`, `CartaoNaEntrega` (crédito ou débito, na maquininha), `Cartao` (online, pelo gateway). Ciclo 1: Pix e Dinheiro no site; no lançamento manual também `PixManual` (RF-42) e `CartaoNaEntrega` (RF-84). `PixManual` não é aceito em pedido do site enquanto não houver o anexo do comprovante. `Cartao` online vem depois. |
| **Tipo de pedido** | `Entrega`, `Retirada`, `ConsumoNoLocal` (Fase 2, RF-50). |
| **Canal de origem** | `Site`, `Balcão`, `Telefone`, `WhatsApp` (RF-69). Os três últimos são o lançamento manual; `Marketplace` vem com a integração. |
| **Domínio do tenant** | Subdomínio (`{tenant}.comanda.app`) ou domínio próprio; minúsculo, DNS-válido, único na plataforma. |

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
