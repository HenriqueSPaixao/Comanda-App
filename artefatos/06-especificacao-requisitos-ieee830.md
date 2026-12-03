# Especificação de Requisitos de Software (SRS) — Forneria Guadalupe

> **Padrão:** IEEE 830 (Recommended Practice for Software Requirements Specifications).
> **Documento 1** da entrega final. Versão 1.0 — 24/06/2026.
> Fonte analítica: [01-especificacao-requisitos.md](01-especificacao-requisitos.md) (classificação Larman) · Termos: [02-glossario.md](02-glossario.md) · Stakeholders/riscos: [03-relatorio-investigacao-preliminar.md](03-relatorio-investigacao-preliminar.md) · Estrutura: [05-referencia-ieee830-42010.md](05-referencia-ieee830-42010.md).

---

# 1. Introdução

## 1.1 Propósito
Especificar os requisitos funcionais e não funcionais do sistema **Forneria Guadalupe**, uma plataforma de pedidos integrada aos fluxos internos da pizzaria. Destina-se a desenvolvedores, analistas, professores avaliadores e aos representantes do cliente.

## 1.2 Escopo
O sistema cobre o ciclo completo de atendimento: cardápio, registro de pedido (Web/PWA, manual e WhatsApp), pagamento, produção na cozinha (KDS), entrega e gestão (dashboard, compras). Prioriza a plataforma **Web/PWA mobile-first**. Não inclui, no MVP, aplicativo nativo nem programa de fidelidade.

## 1.3 Definições, Acrônimos e Abreviações
Ver [02-glossario.md](02-glossario.md). Termos centrais: **RF** (Requisito Funcional), **RNF** (Requisito Não Funcional), **KDS** (Kitchen Display System), **PWA**, **EDA**, **gateway/webhook**, **idempotência**, **baixa de pagamento**.

## 1.4 Referências
- IEEE Std 830-1998 — *Recommended Practice for Software Requirements Specifications*.
- LARMAN, C. *Utilizando UML e Padrões*, 1ª ed., Bookman, 2000 (caps. 5 e 6).
- [requisitos_forneria_guadalupe.md](../requisitos_forneria_guadalupe.md) — levantamento bruto.

## 1.5 Visão Geral do Documento
A Seção 2 traz a descrição geral (perspectiva, usuários, restrições). A Seção 3 detalha os requisitos específicos: interfaces externas, **requisitos funcionais e casos de uso**, desempenho, restrições de projeto e atributos de qualidade.

---

# 2. Descrição Geral

## 2.1 Perspectiva do Produto
Sistema novo, baseado em nuvem, com front-ends Web/PWA (cliente, painel da loja, KDS) e acesso do entregador por link. Relaciona-se externamente com:

| Sistema externo | Papel |
|---|---|
| Gateway de pagamento | Processa Pix/cartão e confirma via webhook. |
| WhatsApp Business | Encaminhamento, envio de link e notificações de status. |
| Serviço de Mapas (Waze/Google) | Geração de rota por link para o entregador. |
| Marketplaces (iFood/99) | Recebimento de pedidos e despacho de entregador (secundário). |

## 2.2 Funções do Produto (resumo)
Gestão de cardápio; registro e carrinho de pedidos; cadastro de clientes e endereços; cálculo de taxa por zona e pedido mínimo; pagamento online e na entrega; ciclo do pedido (aceite/recusa, cancelamento, notificações); KDS e estimativas de tempo; visão e baixa do entregador; configuração da loja; dashboard, relatórios e compras; antifraude leve. Detalhe em 3.2.

## 2.3 Características dos Usuários
| Usuário | Perfil |
|---|---|
| Cliente | Consumidor final; usa o celular; baixa familiaridade técnica. |
| Atendente/Operador | Funcionário da loja; registra/gerencia pedidos. |
| Cozinha | Pizzaiolo; opera o KDS. |
| Entregador | Próprio ou de marketplace; usa o celular em deslocamento. |
| Gestor/Proprietário | Configura a loja, define o que cada usuário pode fazer e acompanha indicadores. |

## 2.4 Restrições
- Plataforma **Web/PWA**; **sem** app nativo no MVP.
- Conformidade com a **LGPD**; **não** armazenar dados completos de cartão (tokenização via gateway).
- Comunicação sob **HTTPS/TLS**.
- Arquitetura preparada para evolução em módulos/microsserviços.

## 2.5 Hipóteses e Dependências
Ver [03-relatorio-investigacao-preliminar.md](03-relatorio-investigacao-preliminar.md). Principais: maioria dos pedidos vem por celular; clientes usam WhatsApp; internet pode ser instável; gateway oferece webhook de Pix; tabela de taxa por bairro/zona é suficiente no MVP.

---

# 3. Requisitos Específicos

## 3.1 Interfaces Externas
- **3.1.1 Interfaces de usuário:** Web/PWA responsiva (cardápio, carrinho, acompanhamento); painel da loja; tela do KDS; visão do entregador por link.
- **3.1.2 Interfaces de hardware:** dispositivos móveis (clientes/entregadores); tela do KDS na cozinha; impressora de comanda (opcional, backup do KDS).
- **3.1.3 Interfaces de software:** gateway de pagamento; WhatsApp Business API; APIs de mapas; APIs de marketplaces (secundário).
- **3.1.4 Interfaces de comunicação:** HTTPS/TLS; **webhooks** (confirmação de pagamento); **eventos** (EDA) para notificações de status.

## 3.2 Requisitos Funcionais e Casos de Uso

### 3.2.1 Lista de Requisitos Funcionais (RF)

| RF | Descrição | Função (Larman) | Caso de uso |
|---|---|---|---|
| RF-01 | Exibir cardápio por categorias com foto, descrição, preço e combos | R1.1 | UC01 |
| RF-02 | Realizar CRUD de itens, sabores, bebidas e acompanhamentos (a exclusão, feita em 02/12/2026, é "tirar do cardápio": o item ou a categoria some da loja sem ser apagado, os pedidos feitos não mudam, e o gestor pode pôr de volta) | R1.2 | UC09 |
| RF-03 | Marcar item como esgotado/indisponível | R1.3 | UC09 |
| RF-04 | Customizar item (meio a meio, borda, remoção) e calcular preço (maior valor/média) | R1.4 | UC01 |
| RF-05 | Registrar pedido (Web, manual, retirada) com itens e observações | R2.1, R2.4 | UC01, UC06 |
| RF-06 | Gerir carrinho e exibir resumo (subtotal + taxa + total) | R2.2 | UC01 |
| RF-07 | Emitir comprovante de confirmação com nº e tempo estimado | R2.3 | UC01 |
| RF-08 | Agendar pedido para horário futuro | R2.5 | UC05 |
| RF-09 | Identificar cliente e manter histórico | R3.1 | UC02 |
| RF-10 | Manter múltiplos endereços (padrão pré-preenchido, editar/novo) | R3.2 | UC02 |
| RF-11 | Calcular taxa de entrega (taxa única ou por bairro/zona) | R4.1 | UC01 |
| RF-12 | Validar pedido mínimo e área de cobertura | R4.2, R4.3 | UC01 |
| RF-13 | Suportar tipos entrega e retirada (retirada configurável; consumo no local em RF-50) | R4.4 | UC01, UC10 |
| RF-14 | Cadastrar formas de pagamento | R5.1 | UC10 |
| RF-15 | Processar Pix automático/cartão via gateway e confirmar por webhook (cartão online depois do lançamento; no MVP, cartão na entrega, RF-84) | R5.2, R5.3 | UC04 |
| RF-16 | Tratar pagamento na entrega (dinheiro/troco) | R5.4 | UC04, UC17 |
| RF-17 | Aceitar/recusar pedido com motivo | R6.1 | UC07 |
| RF-18 | Cancelar pedido com motivo obrigatório | R6.2 | UC08 |
| RF-19 | Notificar status ao cliente via WhatsApp | R6.3, R6.4 | UC03 |
| RF-20 | Encaminhar atendimento WhatsApp e enviar link do site | R6.5 | UC19 |
| RF-21 | Exibir fila da cozinha em tempo real (KDS) | R7.1 | UC16 |
| RF-22 | Definir tempo de preparo e calcular estimativa total | R7.2, R7.3 | UC10, UC01 |
| RF-23 | Registrar tempos reais e alertar SLA de cozinha | R7.4, R7.5 | UC16 |
| RF-24 | Cadastrar entregadores e autenticar (tel+PIN/link) | R8.1, R8.2 | UC11, UC17 |
| RF-25 | Atribuir pedido a entregador | R8.3 | UC12 |
| RF-26 | Exibir detalhes da entrega e gerar rota (Waze/Maps) | R8.4, R8.8 | UC17 |
| RF-27 | Atualizar status e dar baixa de pagamento na entrega | R8.6, R8.9 | UC17 |
| RF-28 | Registrar insucesso de entrega com motivo | R8.7 | UC17 |
| RF-29 | Configurar horário, status aberto/fechado e fechamento manual | R9.1, R9.2 | UC10 |
| RF-30 | Exibir página de apresentação | R9.3 | — |
| RF-31 | Exibir dashboard e relatórios; exportar dados | R10.1–R10.3 | UC14 |
| RF-32 | Manter lista e agenda de compras | R10.4 | UC15 |
| RF-33 | Vincular pedido ao WhatsApp de origem e exibir flags de risco | R11.1, R11.2 | UC07, UC13 |
| RF-34 | Bloquear número reincidente | R11.3 | UC13 |
| RF-35 | Receber pedidos de marketplace (secundário) | R12.1 | UC18 |
| RF-36 | Provisionar/cadastrar novo tenant (onboarding) | R13.1 | UC20 |
| RF-37 | Configurar branding por tenant (logo, cores, domínio) | R13.2 | UC21 |
| RF-38 | Isolar dados por tenant | R13.3 | todos os UC (suporte) |
| RF-39 | Resolver/rotear o tenant por domínio/subdomínio | R13.4 | todos os UC (suporte) |
| RF-40 | Suspender/reativar tenant | R13.5 | UC22 |
| RF-41 | Gerenciar assinatura/plano do tenant (billing) | R13.6 | UC23 |

#### 3.2.1.1 RF incorporados do análogo (paridade com a Bigdim)

Decisão de 12/11/2026: o Comanda incorpora os requisitos da Bigdim, o sistema que a Forneria usa hoje ([08 §3.1](08-analise-sistema-analogo.md)). Cada RF recebe uma **fase**:

- **MVP:** o mínimo para a Forneria trocar a Bigdim pelo Comanda sem perder nada do dia a dia.
- **Fase 2:** vender mais para quem já é cliente (marketing, fidelidade, cupons).
- **Fase 3:** salão/PDV e redes de lojas.

A fase é provisória. Ela depende de quais recursos da Bigdim a Forneria usa de fato. "—" na coluna de caso de uso indica caso de uso a escrever quando a fase for escalonada.

| RF | Descrição | Função (Larman) | Caso de uso | Fase |
|---|---|---|---|---|
| RF-42 | Aceitar Pix manual (chave/QR da loja, comprovante anexado ao pedido, conferência pela loja) | R5.6 | UC04, UC07 | MVP |
| RF-43 | Aplicar taxa ou desconto por forma de pagamento | R5.7 | UC04, UC10 | Fase 2 |
| RF-44 | Definir preço promocional (de/por) por item (detalhado em RF-82) | R1.7 | UC09 | MVP |
| RF-45 | Controlar estoque de produtos e adicionais | R1.8, R16.9 | UC09 | Fase 2 |
| RF-46 | Imprimir pedidos automaticamente (térmica 58/80 mm, por setor, formato completo ou reduzido) (feito em 01/12/2026: o computador do balcão, com a Fila aberta no Chrome, imprime sozinho cada pedido que entra na cozinha, em 80 ou 58 mm, completa ou reduzida, e qualquer pedido pelo botão; sem setores por enquanto, uma impressora por balcão) | R7.6 | UC16 | MVP |
| RF-47 | Cadastrar setores de produção e rotear itens por setor (KDS e impressão) | R7.7 | UC10, UC16 | MVP |
| RF-48 | Aceitar e despachar pedidos automaticamente por tempo (configurável) | R6.6 | UC07, UC12 | Fase 2 |
| RF-49 | Personalizar as mensagens de status | R6.7 | UC03, UC10 | Fase 2 |
| RF-50 | Suportar consumo no local e gerar QR Code do cardápio | R4.4, R4.6 | UC01, UC10 | Fase 2 |
| RF-51 | Calcular taxa por cidade ou por distância (km) | R4.5 | UC01 | Fase 2 |
| RF-52 | Gerar relatório de acerto com os entregadores (feito em 27/11/2026 no fechamento do dia, PN-10: o entregador fica com a taxa de cada corrida e acerta o dinheiro e o cartão recebidos) | R8.9, R8.11 | UC14 | MVP |
| RF-53 | Denunciar cliente fraudador com alerta compartilhado entre lojas, sem expor dados pessoais | R11.4 | UC13 | Fase 2 |
| RF-54 | Integrar Pixel do Facebook e Google Ads | R12.5 | UC10 | Fase 2 |
| RF-55 | Disparar campanhas no WhatsApp para públicos segmentados, com agendamento, executadas no servidor | R14.1–R14.3, R14.7 | — | Fase 2 |
| RF-56 | Recuperar clientes inativos automaticamente | R14.4 | — | Fase 2 |
| RF-57 | Gerenciar opt-out de marketing (lista de não envio e descadastro por link) | R14.5 | — | Fase 2 |
| RF-58 | Enviar pesquisa de satisfação | R14.6 | — | Fase 2 |
| RF-59 | Manter programa de fidelidade (cashback ou pontos) pelo telefone, com cartão digital, área do cliente e aviso de saldo | R15.1–R15.3 | — | Fase 2 |
| RF-60 | Emitir cupons de desconto e a promoção de primeira compra (a entrega grátis acima de um valor passou para a RF-82, no MVP) | R15.5, R15.6 | — | Fase 2 |
| RF-61 | Manter loja de prêmios, indicação de clientes e sorteios | R15.4, R15.7 | — | Fase 3 |
| RF-62 | Emitir cartão presente, cortesia e pré-pago | R15.8 | — | Fase 3 |
| RF-63 | Gerar relatório de pontos e resgates para o fechamento de caixa | R15.9 | UC14 | Fase 2 |
| RF-64 | Gerir mesas e comandas (abrir/fechar, várias por mesa, sem mesa, reserva) | R16.1, R16.2 | — | Fase 3 |
| RF-65 | Lançar pedidos pelo app do garçom e pelo painel local/delivery | R16.3, R16.4 | UC06 | Fase 3 |
| RF-66 | Receber pagamento parcial ou total de mesa/comanda; abrir e fechar caixa | R16.5, R16.8 | — | Fase 3 |
| RF-67 | Gerar senha sequencial por pedido; lançar produto por peso e por código de barras | R16.6, R16.7 | — | Fase 3 |
| RF-68 | Agrupar lojas (matriz/filiais, franquias) compartilhando clientes e fidelidade | R13.7 | — | Fase 3 |

#### 3.2.1.2 Fila de pedidos

Decisão de 12/11/2026, do dono do produto: todo pedido entra sozinho numa fila única da loja, a fila mantém a sequência, e quem tiver permissão pode mudar a ordem e o tempo estimado.

| RF | Descrição | Função (Larman) | Caso de uso | Fase |
|---|---|---|---|---|
| RF-69 | Inserir automaticamente na fila da loja todo pedido apto, de qualquer canal (site/app, atendimento do WhatsApp, marketplace, lançamento manual), registrando o canal de origem | R7.8, R2.1 | UC01, UC06, UC18, UC19, UC16 | MVP |
| RF-70 | Manter a sequência da fila: pedido novo entra no fim, na ordem de chegada, sem desfazer mudanças manuais | R7.9 | UC16 | MVP |
| RF-71 | Permitir que usuário com permissão mude a posição de um pedido na fila (feito em 01/12/2026: o gestor e o balcão passam para o primeiro, sobem ou descem o pedido na fila da cozinha, pela PN-03) | R7.10 | UC16 | MVP |
| RF-72 | Calcular e registrar o tempo estimado de cada pedido ao entrar na fila e permitir que usuário com permissão o altere (feito em 01/12/2026: −10, +10 ou +20 min, de 5 a 240 min, até o pedido sair para entrega; o cliente vê quando a loja mudou) | R7.3, R7.12 | UC16, UC01, UC03 | MVP |
| RF-73 | Sincronizar a fila (entradas, ordem, tempos e etapas) em todas as telas em tempo real | R7.11 | UC16, UC07 | MVP |
| RF-74 | Cadastrar os usuários da loja com permissões por ação e registrar quem alterou o quê (registro feito em 01/12/2026: cada ação da equipe no painel, com a hora e quem, na tela PN-11 do gestor, sem poder mudar nem apagar; as permissões seguem por papel, Gestor e Balcão) | R9.4, R9.5 | UC10 | MVP |
| RF-89 | Configurar as fases da produção (nome, ordem e tempo previsto), cada uma com a sua tela de estação, mais uma visão geral | R7.1, R7.2 | UC16 | MVP |
| RF-90 | Escolher a fase que envia o pedido pronto ao entregador; o balcão também pode enviar | R8.1 | UC16, UC17 | MVP |
| RF-91 | Dividir o trabalho de uma fase de outros jeitos: separar por categoria entre estações ou atribuir o pedido a um preparador | R7.1 | UC16 | Fase 2 |

**Regras da fila**

1. **Uma fila por loja.** Site/app, atendimento do WhatsApp, marketplace e lançamento manual alimentam a mesma fila. Cada pedido mostra o canal de origem.
2. **Quando o pedido entra.** Quando fica apto para produção: Pix confirmado, Pix manual conferido ou pagamento na entrega registrado; com aceite manual ligado (UC07), depois do aceite. Pedido aguardando pagamento não ocupa lugar. Pedido agendado entra no horário de começar o preparo (horário marcado − tempo estimado).
3. **Sequência.** Pedido novo vai para o fim, na ordem de chegada. Uma entrada automática nunca desfaz uma mudança manual.
4. **Mudar a ordem.** Quem tem permissão sobe, desce ou arrasta um pedido para qualquer posição, enquanto ele não estiver *Pronto*. O sistema registra quem mudou, quando e de qual posição para qual.
5. **Tempo estimado.** Calculado sozinho na entrada (tempo de preparo + deslocamento da zona) e mostrado ao cliente. Quem tem permissão pode alterá-lo; o valor alterado à mão deixa de ser recalculado pelo sistema, e o cliente vê o novo tempo no acompanhamento.
6. **Sincronização.** Toda mudança (entrada, ordem, tempo, etapa) aparece em todas as telas abertas em até 2 s (RNF-01). Se duas pessoas mexem ao mesmo tempo, vale a última alteração e todos veem o mesmo resultado. Pedido lançado sem internet entra no fim da fila ao reconectar (RNF-03).
7. **Permissões.** O gestor decide quem pode mudar a ordem e quem pode alterar tempos. Padrão: gestor e operador podem; cozinha e entregador só se o gestor liberar. Quem não tem permissão não vê as ações.
8. **Fases e estações** *(decisão do dono do produto, 20/11/2026)*.
   - A loja define as fases da produção no painel: nome, ordem e tempo previsto.
   - Cada fase tem a sua tela de estação no tablet, com uma ação grande por pedido: "Começar" e depois "Enviar para (próxima fase)" ou "Pronto".
   - A Forneria começa com **Preparo** (preparador) e **Forno** (forneleiro).
   - O pedido guarda as fases que valiam quando entrou: mudar a configuração não mexe em quem já está na cozinha.
9. **Mais de uma pessoa na mesma fase.** No MVP, a fila é única por fase: todos os tablets da fase veem os mesmos pedidos, e quem toca "Começar" pega o pedido. Se dois tablets tocam no mesmo pedido, o segundo recebe um aviso em vez de avançar duas vezes. Separar por categoria ou atribuir a um preparador fica para a Fase 2 (RF-91).
10. **Quem envia ao entregador.** A loja marca a fase que envia o pedido pronto (na Forneria, o Forno). A tela dessa fase mostra os prontos; o balcão também pode enviar (RF-90, UC17).
11. **Canal de origem.** Pedido da loja online, do balcão, do telefone ou da conversa no WhatsApp entra na mesma fila, e o ticket mostra o canal quando não é o site. O lançamento manual (UC06) vem logo depois da cozinha; até o robô do WhatsApp existir, o atendente lança por ali o pedido da conversa.

#### 3.2.1.3 Entrega pelo WhatsApp do entregador

Decisão de 13/11/2026, do dono do produto: no início, o entregador não instala nada. A entrega chega no WhatsApp dele.

| RF | Descrição | Função (Larman) | Caso de uso | Fase |
|---|---|---|---|---|
| RF-75 | Enviar a entrega ao WhatsApp do entregador, com endereço, itens, pagamento/troco, link de rota e link da entrega | R8.12, R8.8 | UC12, UC17 | MVP |
| RF-76 | Oferecer a página da entrega por link, sem login nem instalação, onde o entregador marca saída, entrega, recebimento e insucesso | R8.2, R8.6, R8.7 | UC17 | MVP |
| RF-77 | Configurar por loja o modo de envio ao entregador (link, API oficial ou cliente não oficial), voltando sozinho para o link quando o modo automático falha | R8.13 | UC10, UC17 | MVP: link · Fase 2: automáticos |

**Regras**

1. **Envio pelo link do WhatsApp (custo zero).** O painel monta a mensagem e abre o WhatsApp da própria loja (`wa.me`) já com o número do entregador e o texto prontos; o operador só toca em enviar. Não usa a API paga da Meta nem precisa de modelo de mensagem aprovado.
2. **Link da entrega.** A mensagem leva um link único por entrega. Ele abre uma página simples onde o entregador toca em "Saí para entrega", "Entreguei" (com o valor recebido e o troco, se for dinheiro) ou "Não consegui entregar" (com o motivo). O link vale só para aquela entrega e expira quando ela fecha.
3. **Sem login no início.** O link substitui o login com telefone e PIN (R8.2), que fica para quando houver o app do entregador.
4. **Canal de envio trocável.** O envio ao entregador passa por uma interface única, com três modos configuráveis por loja (RF-77). Trocar de modo não muda o resto do sistema.

   | Modo | Como funciona | Custo | Risco |
   |---|---|---|---|
   | **Link** (padrão, MVP) | O painel abre o WhatsApp da loja com a mensagem pronta; o operador toca em enviar. | Zero | Nenhum |
   | **API oficial** | O sistema envia sozinho pela WhatsApp Business Platform. O entregador manda uma mensagem ao começar o turno, o que abre a janela de 24 h, e as entregas do turno saem como mensagens de serviço. | 1.000 mensagens de serviço grátis por mês por número (regra da Meta desde 01/10/2026); acima disso, cobrança por mensagem. | Nenhum |
   | **Cliente não oficial** | O sistema envia sozinho por uma biblioteca que imita o WhatsApp Web. | Zero com a Meta | Bloqueio do número sem aviso, mesmo sem denúncia; a biblioteca pode parar de funcionar quando o WhatsApp se atualiza. |

5. **Regras do modo não oficial.** Vem desligado; o dono da loja liga na configuração e aceita o risco registrado ali. Só com um **número exclusivo de entregas**, nunca o número de vendas. Só para entregadores cadastrados que já trocaram mensagem com esse número. Só mensagens de entrega, uma por pedido, no ritmo da operação: nunca marketing, aviso a cliente ou envio em massa (R14). O painel mostra se a conexão está ativa.
6. **Volta automática para o link.** Se o modo automático falhar (sessão caída, número bloqueado, API fora do ar), o painel volta na hora para o botão de link e avisa o operador. A entrega nunca fica parada esperando o canal.
7. **Vários pedidos numa mensagem** (decisão de 25/11/2026). O operador marca os pedidos prontos da mesma saída (até 8) e sai uma mensagem só, com um link por pedido. Cada pedido tem a sua entrega e a sua baixa. Uma página única com a saída inteira e a ordem das paradas pode vir depois.
8. **Entregadores guardados** (decisão de 25/11/2026). O primeiro envio pede nome e WhatsApp; depois o entregador vira botão de um toque. A loja troca o número ou tira o entregador da lista, sem apagar o histórico. Sem login do entregador até o UC11 (Ciclo 3).
9. **Não consegui entregar** (decisão de 25/11/2026). O entregador escolhe o motivo. A entrega fecha sem baixa e o pedido volta à fila como Pronto, com o motivo em destaque, para a loja falar com o cliente e reenviar ao mesmo ou a outro entregador. Cancelar com estorno é o UC08.
10. **Quem envia** (decisões de 20 e 25/11/2026). A estação que a loja escolhe (na Forneria, o forno) e o balcão. O link wa.me abre o WhatsApp do aparelho onde se toca, que precisa estar conectado ao número da loja; o WhatsApp Business aceita até 4 aparelhos conectados.

#### 3.2.1.4 Ponto de entrega (localização do cliente)

Decisão de 18/11/2026, do dono do produto: na entrega, o sistema pede a localização do cliente para o entregador chegar certo. É opcional, mas fica em destaque, e o ponto fica salvo e é sugerido no próximo pedido.

| RF | Descrição | Função (Larman) | Caso de uso | Fase |
|---|---|---|---|---|
| RF-78 | Pedir o ponto de entrega na sacola: botão "Usar minha localização" (localização do aparelho, com permissão) ou campo para colar o link do Google Maps | R4.7 | UC01 | MVP |
| RF-79 | Guardar o ponto de entrega com o endereço do cliente e sugeri-lo no próximo pedido | R3.4, R3.2 | UC01, UC02 | MVP |
| RF-80 | Mostrar o ponto no pedido do painel e mandá-lo ao entregador como link de rota (Google Maps e Waze) | R8.8, R4.8 | UC12, UC17 | MVP |

**Regras**

1. **Opcional, mas pedido.** Na entrega, a sacola mostra em destaque o botão "Usar minha localização" e, logo abaixo, "ou cole o link do Google Maps". Sem ponto, o pedido segue com o endereço digitado. Ninguém deixa de pedir por causa do GPS.
2. **O endereço continua obrigatório.** O ponto completa o endereço, não o substitui. Bairro, rua e número continuam obrigatórios, porque o bairro define a taxa e a cobertura (RF-11, RF-12). A taxa por distância é a RF-51, na Fase 2.
3. **Permissão só no toque.** O navegador pede a permissão de localização só quando o cliente toca no botão, nunca ao abrir a loja. Ela só funciona em HTTPS, exigência do navegador. Se o cliente negar ou o GPS falhar, a tela explica e oferece o link do Maps.
4. **Precisão.** O sistema guarda latitude, longitude e a precisão informada pelo aparelho. Se a precisão for pior que 100 m, a tela avisa "Localização aproximada (± 350 m)" e sugere colar o link do Maps.
5. **Link do Google Maps.** O campo aceita:
   - link com coordenadas (`…/maps/…@-19.92,-43.94…` ou `?q=-19.92,-43.94`);
   - link curto do app (`maps.app.goo.gl/…`);
   - coordenadas digitadas.

   O link curto é aberto pelo servidor, que segue só redirecionamentos para domínios do Google, com tempo limite. Link sem coordenadas, só com o nome de um lugar, é recusado com explicação.
6. **Salvo e sugerido.** O ponto fica salvo com o endereço do cliente (RF-10). No pedido seguinte, a sacola sugere "Entregar no mesmo lugar?" com o endereço e o ponto salvos, e o cliente confirma ou troca.
7. **Privacidade (LGPD).** Localização é dado pessoal.
   - Antes do login do cliente (Ciclo 1), a sugestão vem só do próprio aparelho. O servidor nunca devolve endereço ou ponto a quem só digitou um telefone.
   - Com login (código pelo WhatsApp), a sugestão vem do cadastro.
   - O entregador vê só o ponto da entrega dele, e só até ela fechar.
   - O ponto não é usado em marketing.
8. **Custo zero.** Os links de rota usam os endereços públicos do Google Maps (`https://www.google.com/maps/dir/?api=1&destination=LAT,LNG`) e do Waze (`https://waze.com/ul?ll=LAT,LNG&navigate=yes`), que não pedem chave de API. Mostrar um mapa para o cliente arrastar o pino fica para depois, porque exige escolher um provedor de mapas e avaliar o custo.
9. **No balcão** (decisão de 25/11/2026). O lançamento manual (UC06) aceita o link da localização que o cliente mandou pela conversa do WhatsApp, sem o botão "Usar minha localização" (o GPS ali seria o da loja). A busca pelo telefone traz o último ponto, só no painel.
10. **Vale para o mesmo endereço.** O ponto é marcado para um endereço; se a rua, o número ou o bairro mudarem, a tela descarta o ponto e pede de novo.
11. **Outros apps de mapa.** O campo aceita também os links do Waze e do Apple Mapas, que trazem as coordenadas.

#### 3.2.1.5 Combos, promoções e filtros do cardápio

Decisão de 18/11/2026, do dono do produto: a loja cadastra os próprios combos e promoções, e o cliente busca e filtra o cardápio. Na mesma data, o cabeçalho da loja deixou de mostrar o pedido mínimo e a taxa "entrega a partir de". A taxa aparece na sacola, quando o cliente escolhe o bairro.

| RF | Descrição | Função (Larman) | Caso de uso | Fase |
|---|---|---|---|---|
| RF-81 | Cadastrar combos com escolhas: grupos com quantidade e itens permitidos, preço fechado, foto e validade | R1.9, R1.1 | UC09, UC01 | MVP |
| RF-82 | Cadastrar promoções da loja: de/por com período, por dia da semana e horário, 2ª pizza com desconto e entrega grátis acima de um valor | R1.7, R1.10, R15.6 | UC09, UC01 | MVP |
| RF-83 | Buscar no cardápio por nome ou ingrediente e filtrar por "Promoções e combos" e pelas etiquetas da loja | R1.11, R1.12 | UC01, UC09 | MVP |

**Regras dos combos**

1. **Combo com escolhas.** A loja define nome, foto, descrição, preço fechado, validade e os grupos. Cada grupo diz quantos itens o cliente escolhe e de onde: uma categoria inteira ou uma lista de itens. Quando o grupo é de pizza, o grupo também fixa o tamanho. Exemplo: "1 pizza grande tradicional + 1 refrigerante 2 L por R$ 55".
2. **Acréscimo por item.** Um item do grupo pode custar a mais, por exemplo "+ R$ 15 se a pizza for Especial".
3. **Customização dentro do combo.** A pizza do combo aceita meio a meio e borda, como fora dele. O 2º sabor precisa estar entre os permitidos no grupo. Borda e extras somam ao preço fechado.
4. **Esgotado.** Item esgotado some das escolhas. Se um grupo fica sem nenhum item disponível, o combo sai do cardápio sozinho.
5. **Preço congelado.** O pedido guarda o preço do combo e as escolhas no momento da compra, como já faz com as linhas.
6. **Na cozinha.** A comanda e o KDS mostram o combo desmembrado nos itens, com o nome do combo junto ("Combo Família: Calabresa G + Coca 2 L").
7. **Detalhes fixados na construção** *(20/11/2026, artefato 20 §13)*:
   - A validade do combo usa a mesma vigência das promoções (dias, horário e período), e a loja pode pausar.
   - Grupo com pizza exige o tamanho.
   - No meio a meio, o acréscimo segue a regra da loja (o maior ou a média).
   - O combo não entra na 2ª pizza.
   - O de/por num combo vale só em promoção sem tamanho.
   - Os combos aparecem numa seção própria, no topo do cardápio.

**Regras das promoções**

1. **Tipos.**
   - **De/por:** num item, num tamanho ou num combo, com início e fim.
   - **Dia da semana:** com dias e horário (ex.: "Terça da pizza: grande tradicional por R$ 39, às terças, das 18h às 23h").
   - **2ª pizza com desconto:** percentual ou valor fixo, aplicado na mais barata de cada par. A meio a meio conta como uma pizza.
   - **Entrega grátis acima de um valor:** zera a taxa quando o subtotal passa do valor definido.
2. **Entram e saem sozinhas**, pelo relógio e pelo fuso da loja.
3. **Não acumulam no mesmo item, salvo escolha da loja.** Quando duas promoções valem para o mesmo item, vale a que dá o menor preço ao cliente. A entrega grátis acumula com as outras, porque age sobre a taxa. Nas **opções avançadas** do cadastro, a loja pode marcar que uma promoção acumula com as outras; aí os descontos se aplicam um depois do outro. *(Decisão do dono do produto, 20/11/2026.)*
4. **O cliente vê a oferta.** O cardápio mostra o preço antigo riscado e o selo "Promoção". A sacola mostra quanto o cliente economizou.
5. **O preço vem do servidor.** A promoção entra na cotação do cardápio (`cotar`), nunca no navegador. O pedido guarda o preço com desconto e o nome da promoção.
6. **Detalhes fixados na construção** *(20/11/2026, artefato 20 §12)*:
   - "De/por" e "dia da semana" são o mesmo tipo de promoção, com dias, horário e período.
   - O preço promocional vale por sabor, antes do meio a meio, da borda e dos extras.
   - Na 2ª pizza sem acúmulo, a pizza que já tem preço promocional fica com ele ou entra nos pares sem ele, o que der o menor total ao cliente.
   - A borda e os extras não entram na conta do desconto da 2ª pizza. Com mais de uma 2ª pizza valendo, vale a de menor total.
   - O pedido mínimo e a entrega grátis olham o valor dos itens já com os descontos.

**Regras dos filtros**

1. **Busca** por nome e descrição, que inclui os ingredientes. Não diferencia acento nem maiúscula: "catupiry" acha "Catupiry". A busca roda no aparelho, sobre o cardápio já carregado.
2. **"Promoções e combos"** só aparece quando há promoção ou combo valendo naquele momento.
3. **Etiquetas** são criadas pela loja (Vegetariana, Picante, Novidade…) e marcadas nos itens. Cada etiqueta em uso vira um filtro; etiqueta sem item não aparece.
4. **Busca, filtros e abas de categoria se combinam.** Sem resultado, a tela diz "Nenhum item encontrado" e oferece "Limpar filtros".

#### 3.2.1.6 Cartão: na entrega agora, online depois

Decisão de 18/11/2026, do dono do produto: no lançamento, o cartão é pago na entrega, na maquininha que a loja já tem. O cartão online (RF-15) vem depois, pelo mesmo gateway do Pix.

| RF | Descrição | Função (Larman) | Caso de uso | Fase |
|---|---|---|---|---|
| RF-84 | Aceitar cartão na entrega (crédito ou débito na maquininha levada pelo entregador ou passada no balcão), com baixa no recebimento | R5.8, R5.4 | UC04, UC17 | MVP |

**Regras**

1. **Forma de pagamento "Cartão na entrega".** O cliente escolhe crédito ou débito. O pedido e a mensagem do entregador dizem "Levar maquininha · crédito". Não há integração nem taxa nova: vale a taxa da maquininha que a loja já paga.
2. **Recebimento.** Funciona como o dinheiro: o pagamento fica *Pendente de recebimento* e vira *Recebido* na baixa (UC17), quando o entregador marca "Recebido no cartão". A flag de risco de pagamento na entrega (R11.2) vale igual.
3. **Retirada.** O balcão passa o cartão e marca o pedido como retirado e recebido, como no dinheiro (CO-D14).
4. **Cartão online, depois.**
   - Entra pelo mesmo gateway do Pix, com o formulário seguro do próprio gateway.
   - O número do cartão nunca passa pelo servidor do Comanda: tokenização (R5.5) e o nível mais simples do PCI DSS.
   - O pagamento só é confirmado por webhook (R5.3).

**Por que não montar um gateway próprio.** Processar cartão exige:
- credenciamento com as bandeiras e com uma credenciadora (adquirente);
- certificação PCI DSS do ambiente que toca no número do cartão;
- as regras do Banco Central para instituições de pagamento.

Para uma loja ou um SaaS pequeno, o caminho é usar um gateway pronto. O código já isola o gateway num adaptador (`AdaptadorDoGateway`), então trocar de gateway mexe só nesse ponto.

**Não existe gateway grátis por transação.** Os principais não cobram mensalidade nem adesão. Cobram um percentual por venda, menor quanto mais a loja espera para receber.

Valores anunciados em novembro de 2026, de páginas dos gateways e de comparativos. As fontes divergem em alguns pontos e os valores mudam ou são negociados, então devem ser conferidos na contratação.

| Gateway | Pix online | Crédito à vista | Observação |
|---|---|---|---|
| Mercado Pago | 0,99% | 4,98% na hora · 3,98% em 30 dias | Já escolhido para o Pix (rodada 3); sandbox grátis; o "na hora" depende de análise da conta |
| PagBank | varia conforme a fonte | 4,99% na hora · 3,19% em 30 dias (+ R$ 0,40) | — |
| Pagar.me (Stone) | 0,99% | 4,19%, recebe em 1 dia | Oferta "Essencial" |
| Efí | 1,19% | 3,49% | — |
| Asaas | valor fixo por Pix, com cota grátis | 2,99% + R$ 0,49 | Só pessoa jurídica |

Num pedido de R$ 60, cada forma custa à loja:
- crédito a 4,98%: R$ 2,99;
- crédito a 3,98%: R$ 2,39;
- Pix a 0,99%: R$ 0,59;
- Pix manual na chave da loja (RF-42): R$ 0, mas a loja confere cada comprovante.

Antes de contratar, vale comparar com a maquininha que a Forneria já usa. Concentrar as vendas num só fornecedor costuma render taxa melhor.

#### 3.2.1.7 Gestão da loja: compras, gastos, balanço e projeção de vendas

Pedido do dono do produto em 20/11/2026: a loja precisa controlar o que gasta e planejar as compras, e ver o balanço do que vendeu junto com uma projeção das vendas. A SRS já previa o dashboard e os relatórios de vendas (RF-31, UC14) e a lista e agenda de compras (RF-32, UC15). Estes requisitos completam essa parte com os gastos, o orçamento, o balanço e a projeção.

| RF | Descrição | Função (Larman) | Caso de uso | Fase |
|---|---|---|---|---|
| RF-85 | Registrar compras (fornecedor, itens, valor, data, forma de pagamento e vencimento) e gastos fixos e variáveis por categoria, com os recorrentes lançados sozinhos todo mês | R10.5 | UC15 | Fase 2 *(proposta)* |
| RF-86 | Planejar o mês: orçamento por categoria de gasto, contas a pagar com aviso de vencimento e comparação entre o planejado e o realizado | R10.6 | UC15 | Fase 2 *(proposta)* |
| RF-87 | Exibir o balanço do período: vendas, taxas, descontos, gastos e resultado, com comparação ao período anterior | R10.7 | UC14 | Fase 2 *(proposta)* |
| RF-88 | Projetar as vendas dos próximos dias e semanas a partir do histórico da loja, com faixa de valores e comparação com o realizado | R10.8 | UC14 | Fase 2 *(proposta)* |

**Regras propostas** *(a confirmar com o dono do produto)*

1. **Uma compra lança um gasto.** A compra registrada já entra como gasto na categoria dela, com o vencimento. A loja não lança duas vezes.
2. **Categorias de gasto.** A loja parte de uma lista pronta e pode criar as suas:
   - insumos (ingredientes, bebidas para revenda, embalagens);
   - lenha e gás;
   - pessoal (salários, diárias, entregadores);
   - aluguel e contas (luz, água, internet);
   - taxas (gateway, maquininha, plataforma);
   - outros.
3. **Planejado × realizado.** Cada categoria pode ter um orçamento no mês. O painel mostra quanto já foi gasto e avisa quando passa de 80% e de 100%.
4. **O balanço sai dos pedidos, sem digitação.**
   - **Vendas:** pedidos entregues ou retirados, por forma de pagamento.
   - **Descontos:** promoções e cupons dados (RF-82).
   - **Taxas:** do gateway e da maquininha, pela tabela que a loja informa.
   - **Repasse aos entregadores:** pelo acerto (RF-52).
   - **Resultado:** o que sobra depois de descontos, taxas, repasse e gastos.
   - Pedido cancelado ou estornado não conta.
5. **É balanço gerencial, não contábil.** Serve para o dono decidir. Não substitui o contador, não é balanço patrimonial nem DRE oficial e não emite nota fiscal.
6. **Projeção simples e explicável.**
   - Usa a média das últimas semanas no mesmo dia da semana, com peso maior nas mais recentes e ajuste pela tendência.
   - Mostra uma faixa (mínimo e máximo esperados), não um número exato.
   - Com menos de 4 semanas de vendas, mostra "dados insuficientes" em vez de inventar.
   - Depois, a loja pode marcar datas especiais (feriado, jogo, Dia dos Namorados) para a projeção levar em conta.
7. **Projeção ligada às compras (depois).** Com a ficha técnica de cada item (quanto de cada insumo ele usa), a projeção sugere a lista de compras da semana. A ficha técnica fica para uma fase seguinte.
8. **Acesso restrito.** Gastos, balanço e projeção só aparecem para o gestor (permissões de R9.4). O operador do balcão não vê.

**Na arquitetura.** Os dois módulos já estavam previstos sem serviço no Ciclo 1 (artefato 16): **Compras** (que passa a cuidar também dos gastos e do orçamento) e **Relatórios** (balanço e projeção). Relatórios não lê as tabelas dos outros módulos. Ele recebe os eventos que já saem pela outbox (pedido entregue, pagamento aprovado, pedido cancelado) e monta a sua própria visão de leitura. Assim cada módulo continua isolado e pode ser implantado à parte depois.

#### 3.2.1.8 Acesso da equipe e dos tablets (login)

Decisões de 25/11/2026, do dono do produto, para a rodada 6. Completam o RF-74 no que vale para o MVP; as permissões ação por ação e o registro de quem alterou o quê ficam para o Ciclo 2. O registro foi feito em 01/12/2026 ([20 §29](20-construcao-dominio.md)).

**Regras**

1. **E-mail e senha por pessoa.** O gestor cadastra a pessoa com nome, e-mail e papel; a senha temporária aparece uma vez, para ele passar à pessoa, que a troca no primeiro acesso.
2. **Papéis.** *Gestor*: tudo, inclusive cardápio, promoções, combos, fases da cozinha e a equipe. *Balcão*: fila, novo pedido, retirada, envio ao entregador e a cozinha pelo detalhe do pedido. A tela mostra só o que o papel pode.
3. **Senha.** Pelo menos 8 caracteres, diferente da temporária e não fácil de adivinhar. Cinco erradas seguidas bloqueiam a conta por 15 minutos. Quem esquece pede ao gestor uma senha nova; não há envio por e-mail.
4. **Sessão.** Vale 12 horas desde o último uso, no máximo 7 dias. Sair, gerar senha nova ou tirar a pessoa da equipe derrubam o acesso na hora. A loja nunca fica sem gestor ativo.
5. **Tablets da cozinha.** O gestor gera no painel um código de 6 dígitos, que vale 10 minutos e uma vez só; o tablet digita o código e fica conectado só à cozinha (e ao envio ao entregador, na estação que envia), até o gestor desconectar. Sem uso por 90 dias, pede o código de novo.
6. **Login do cliente.** Fica para depois: o pedido funciona sem conta, e o código por WhatsApp tem custo por mensagem.
7. **Console do provedor** (decisões de 25/11/2026). Em `console.<domínio da plataforma>`, quem opera a plataforma entra com e-mail, senha e o código do app autenticador (TOTP, sem custo). Lá cadastra a loja e o gestor (UC20), vê a lista das lojas, gera senha nova para o gestor e suspende ou reativa a loja (UC22). A conta do provedor nasce e é redefinida só pelo terminal do servidor.
8. **Loja nova.** Nasce fechada, sem bairros e com o cardápio vazio, até o gestor configurar (UC10, logo depois do console).

#### 3.2.1.9 Configurações da loja (UC10)

Decisões de 26/11/2026, do dono do produto. Completam o RF-22 e o RF-29 e cobrem, do UC10, o horário, os bairros, o pedido mínimo, o preparo e a pausa.

**Regras**

1. **Pausar pedidos.** Por 30 minutos, 1 hora, 2 horas ou até o próximo turno do horário. No fim, a loja reabre sozinha; dá para reabrir antes. O site mostra "Pausada · volta às 20:30" e recusa pedidos; o balcão ainda lança, depois do aviso.
2. **Quem pausa.** O gestor e o balcão. Configurar o resto é só do gestor. *(Confirmado pelo dono do produto em 26/11/2026.)*
3. **Horário.** Por dia da semana, com um ou mais turnos; o turno que passa da meia-noite conta no dia em que abre. Turnos que se sobrepõem são recusados. Sem horário cadastrado, a loja recebe a qualquer hora.
4. **Pedido mínimo.** Um só para a loja, só na entrega; 0 é sem mínimo.
5. **Tempo prometido.** O tempo de preparo (5 a 180 min) mais o tempo até o bairro (0 a 180 min). Ex.: 40 + 15 = 55 min. Na retirada, só o preparo. O cabeçalho mostra a faixa, do bairro mais perto ao mais longe.
6. **Bairros.** Nome (único na loja), taxa e tempo até lá. Parar de atender tira o bairro da sacola sem apagá-lo; pode voltar.

### 3.2.2 Diagrama de Casos de Uso (modularizado)

**Atores:** Cliente · Operador (loja) · Cozinha · Entregador · Gestor · **Provedor/Admin da plataforma** · *(externos)* Gateway de Pagamento, WhatsApp, Serviço de Mapas, Marketplace.

> Para legibilidade, o diagrama é dividido em **1 visão geral por pacotes + 5 diagramas por pacote**, alinhados aos módulos do sistema (o que também prepara o Diagrama de Pacotes do Nível C2). Cada bloco PlantUML gera uma imagem; renderizar e inserir no documento impresso.
>
> **Contexto multi-tenant:** os casos de uso **UC01–UC19** executam no contexto de um **tenant** (loja); **UC20–UC23** são da **administração da plataforma** (white-label).

#### Visão Geral (pacotes × atores)
```plantuml
@startuml CdU-VisaoGeral
left to right direction
skinparam packageStyle rectangle
skinparam shadowing false
title Plataforma de Delivery (white-label) — Casos de Uso (visão geral por pacotes)

actor Cliente
actor Operador
actor Gestor
actor Cozinha
actor Entregador
actor Provedor
actor "Gateway Pagamento" as Gateway
actor WhatsApp
actor "Serviço de Mapas" as Mapas
actor Marketplace

rectangle "Plataforma de Delivery (white-label)" {
  package "P1 Cliente, Pedido & Pagamento" as P1
  package "P2 Operação da Loja & Cardápio" as P2
  package "P3 Produção & Entregas" as P3
  package "P4 Gestão & Integrações" as P4
  package "P5 Administração da Plataforma" as P5
}

Cliente --> P1
WhatsApp -- P1
Gateway -- P1
Operador --> P2
Gestor --> P2
Operador --> P3
Cozinha --> P3
Entregador --> P3
Mapas -- P3
Gestor --> P4
Operador --> P4
Marketplace -- P4
Provedor --> P5
Gestor --> P5
@enduml
```

#### P1 — Cliente, Pedido & Pagamento
```plantuml
@startuml CdU-P1
left to right direction
skinparam shadowing false
title P1 — Cliente, Pedido & Pagamento

actor Cliente
actor WhatsApp
actor "Gateway Pagamento" as Gateway

rectangle "P1 Cliente, Pedido & Pagamento" {
  usecase "UC01 Fazer Pedido" as UC01
  usecase "UC02 Gerenciar\nCliente/Endereços" as UC02
  usecase "UC03 Acompanhar Status" as UC03
  usecase "UC04 Pagar Pedido" as UC04
  usecase "UC05 Agendar Pedido" as UC05
  usecase "UC19 Atendimento WhatsApp" as UC19
}

Cliente --> UC01
Cliente --> UC02
Cliente --> UC03
Cliente --> UC05
Cliente --> UC19
UC01 ..> UC02 : <<include>>
UC01 ..> UC04 : <<include>>
UC05 ..> UC01 : <<extend>>
UC04 ..> Gateway
UC03 ..> WhatsApp
UC19 ..> WhatsApp
@enduml
```

#### P2 — Operação da Loja & Cardápio
```plantuml
@startuml CdU-P2
left to right direction
skinparam shadowing false
title P2 — Operação da Loja & Cardápio

actor Operador
actor Gestor

rectangle "P2 Operação da Loja & Cardápio" {
  usecase "UC06 Registrar\nPedido Manual" as UC06
  usecase "UC07 Aceitar/Recusar\nPedido" as UC07
  usecase "UC08 Cancelar Pedido" as UC08
  usecase "UC09 Gerenciar Cardápio" as UC09
  usecase "UC10 Configurar Loja" as UC10
  usecase "UC13 Gerenciar\nFlags/Bloqueio" as UC13
}

Operador --> UC06
Operador --> UC07
Operador --> UC08
Operador --> UC09
Gestor --> UC10
Operador --> UC13
UC07 ..> UC13 : <<include>>
@enduml
```
*Relações entre pacotes:* UC06 reaproveita o fluxo de **UC01** (P1); UC08 atua sobre pedidos do fluxo de **UC07**.

#### P3 — Produção & Entregas
```plantuml
@startuml CdU-P3
left to right direction
skinparam shadowing false
title P3 — Produção & Entregas

actor Operador
actor Cozinha
actor Entregador
actor "Serviço de Mapas" as Mapas

rectangle "P3 Produção & Entregas" {
  usecase "UC16 Acompanhar\nProdução (KDS)" as UC16
  usecase "UC11 Gerenciar\nEntregadores" as UC11
  usecase "UC12 Atribuir Pedido" as UC12
  usecase "UC17 Realizar Entrega" as UC17
}

Cozinha --> UC16
Operador --> UC11
Operador --> UC12
Entregador --> UC17
UC17 ..> Mapas
UC12 ..> UC17 : <<include>>
@enduml
```
*Relações entre pacotes:* UC17 dá **baixa de pagamento** reusando **UC04** (P1); UC16 recebe pedidos aceitos em **UC07** (P2).

#### P4 — Gestão & Integrações
```plantuml
@startuml CdU-P4
left to right direction
skinparam shadowing false
title P4 — Gestão & Integrações

actor Gestor
actor Operador
actor Marketplace

rectangle "P4 Gestão & Integrações" {
  usecase "UC14 Consultar\nDashboard" as UC14
  usecase "UC15 Gerenciar Compras" as UC15
  usecase "UC18 Receber Pedido\nde Marketplace" as UC18
}

Gestor --> UC14
Operador --> UC15
Marketplace --> UC18
@enduml
```
*Relações entre pacotes:* UC18 encaminha o pedido ao fluxo de **UC07** (P2).

#### P5 — Administração da Plataforma (multi-tenant / white-label)
```plantuml
@startuml CdU-P5
left to right direction
skinparam shadowing false
title P5 — Administração da Plataforma (multi-tenant / white-label)

actor Provedor
actor Gestor

rectangle "P5 Administração da Plataforma" {
  usecase "UC20 Provisionar Tenant" as UC20
  usecase "UC21 Configurar\nBranding do Tenant" as UC21
  usecase "UC22 Suspender/\nReativar Tenant" as UC22
  usecase "UC23 Gerenciar\nAssinatura/Plano" as UC23
}

Provedor --> UC20
Provedor --> UC22
Provedor --> UC23
Gestor --> UC21
UC20 ..> UC21 : <<include>>
@enduml
```
*Nota multi-tenant:* o **isolamento de dados (RF-38)** e o **roteamento de tenant (RF-39)** são funções **Ocultas** que sustentam **todos** os casos de uso — não são casos de uso iniciados por ator.

### 3.2.3 Casos de Uso — Formato Completo (expandido)

> Formato Larman (cap. 6): Atores · Propósito · Visão geral · Tipo · Referências cruzadas · Curso típico de eventos · Cursos alternativos.

#### UC01 — Fazer Pedido
- **Atores:** Cliente (iniciador); Gateway de Pagamento; WhatsApp.
- **Propósito:** Permitir que o cliente monte e confirme um pedido de entrega ou retirada.
- **Visão geral:** O cliente navega no cardápio, adiciona itens ao carrinho, informa endereço e forma de pagamento e confirma; o sistema valida cobertura/mínimo, calcula total e tempo estimado e registra o pedido.
- **Tipo:** Primário; essencial.
- **Referências cruzadas:** RF-01, RF-04, RF-05, RF-06, RF-07, RF-11, RF-12, RF-13, RF-22, RF-78, RF-79, RF-81 a RF-83; UC02, UC04, UC03.

| # | Ação do Ator | Resposta do Sistema |
|---|---|---|
| 1 | O cliente abre o cardápio. | 2. Exibe categorias e itens disponíveis (oculta esgotados). |
| 3 | Seleciona itens e customizações (meio a meio, borda, observações). | 4. Adiciona ao carrinho e atualiza o subtotal. |
| 5 | Escolhe tipo (entrega/retirada) e o endereço. | 6. Valida a cobertura, calcula a taxa por zona e verifica o pedido mínimo. |
| 7 | Escolhe a forma de pagamento e informa troco (se dinheiro). | 8. Exibe o resumo (subtotal, taxa, total) e o tempo estimado. |
| 9 | Confirma o pedido. | 10. Registra o pedido, dispara a confirmação e exibe o comprovante com o nº. |

- **Cursos alternativos:**
  - *Linha 6:* endereço fora da área de cobertura → informar e solicitar outro endereço.
  - *Linha 6:* subtotal abaixo do pedido mínimo → bloquear a confirmação e informar o valor faltante.
  - *Linha 2:* item esgotado → exibir como indisponível, sem permitir adição.
  - *Linha 2:* o cliente busca por nome ou ingrediente, ou filtra por "Promoções e combos" ou por etiqueta → mostrar só os itens que atendem (§3.2.1.5).
  - *Linha 3:* o cliente escolhe um combo → pedir uma escolha em cada grupo e somar ao preço fechado só os acréscimos, a borda e os extras (§3.2.1.5).
  - *Linha 5:* entrega → oferecer "Usar minha localização" ou o link do Google Maps; com ponto salvo neste aparelho, sugerir "Entregar no mesmo lugar?" (§3.2.1.4).
  - *Linha 10:* pagamento Pix → o pedido fica **pendente** até a confirmação do gateway (ver UC04).

#### UC04 — Pagar Pedido
- **Atores:** Cliente (iniciador); Gateway de Pagamento.
- **Propósito:** Receber o pagamento de forma segura, confirmando-o pela fonte correta.
- **Visão geral:** Para Pix automático/cartão, o sistema integra-se ao gateway e só confirma o pedido com o **webhook**. Para Pix manual, exibe a chave da loja, recebe o comprovante e aguarda a conferência da loja. Para dinheiro, registra como pagamento na entrega.
- **Tipo:** Primário; essencial.
- **Referências cruzadas:** RF-14, RF-15, RF-16, RF-42, RF-84; UC01, UC07, UC17.

| # | Ação do Ator | Resposta do Sistema |
|---|---|---|
| 1 | O cliente escolhe a forma de pagamento. | 2. Se online, solicita ao gateway a cobrança e exibe instruções (QR Pix/checkout). |
| 3 | O cliente efetua o pagamento no gateway. | 4. Ao receber o **webhook** de confirmação, marca o pagamento como aprovado. |
| — | — | 5. Libera o pedido para aceite/produção (ver UC07). |

- **Cursos alternativos:**
  - *Linha 1:* pagamento na entrega (dinheiro) → registrar como pendente de recebimento; sinalizar flag de risco (ver UC13); confirmar na baixa (UC17).
  - *Linha 1:* cartão na entrega (crédito ou débito) → igual ao dinheiro, sem troco; a mensagem do entregador diz para levar a maquininha (§3.2.1.6).
  - *Linha 4:* webhook não recebido no prazo → manter pendente e não liberar produção. A cada minuto o sistema confere no gateway os Pix pendentes: pago, aprova como o webhook faria (decisão de 26/11/2026).
  - *Linha 4:* o Pix vence (30 min) sem pagamento → o sistema confere no gateway, cancela o pedido sozinho (a cozinha não o viu) e mostra ao cliente "Fazer o pedido de novo", que volta a sacola com os mesmos itens e dados (decisão de 26/11/2026).
  - *Linha 4:* o Pix entra com valor diferente do pedido → o pedido não vai à cozinha; a fila do painel avisa em vermelho, com o valor que entrou, e só o gestor libera, depois de conferir no gateway; fica registrado quem liberou (decisão de 26/11/2026).
  - *Linha 1:* Pix manual (chave da loja) → exibir a chave e o QR da loja com botão de copiar; o cliente anexa o comprovante no próprio pedido; o pagamento fica *Aguardando conferência* e o pedido não entra em produção até a loja confirmar no painel (UC07). Comprovante ausente ou divergente → a loja recusa com motivo (RF-17).
  - *Pix automático:* o comprovante enviado pelo cliente **nunca** substitui o webhook (regra de negócio).

#### UC07 — Aceitar/Recusar Pedido
- **Atores:** Operador (iniciador).
- **Propósito:** Permitir que a loja valide e aceite, ou recuse, um pedido antes de enviá-lo à produção.
- **Visão geral:** O operador analisa o pedido recebido (com flags de risco) e decide aceitá-lo (segue ao KDS) ou recusá-lo com motivo.
- **Tipo:** Primário; essencial.
- **Referências cruzadas:** RF-17, RF-33; UC01, UC16, UC08.

| # | Ação do Ator | Resposta do Sistema |
|---|---|---|
| 1 | O operador abre a fila de pedidos pendentes. | 2. Exibe os pedidos com itens, pagamento e flags de risco (1º pedido, pagamento na entrega). |
| 3 | O operador aceita o pedido. | 4. Marca como aceito, envia ao KDS e dispara notificação "Confirmado" ao cliente. |

- **Cursos alternativos:**
  - *Linha 3:* o operador recusa → solicitar motivo (obrigatório), registrar e notificar o cliente.
  - *Linha 2:* pagamento Pix ainda não confirmado → não permitir aceite até a confirmação.

#### UC09 — Gerenciar Cardápio
- **Atores:** Operador (iniciador).
- **Propósito:** Manter itens, preços, combos e disponibilidade do cardápio.
- **Visão geral:** O operador cria, edita ou remove itens/combos e marca disponibilidade ("esgotado hoje").
- **Tipo:** Primário; essencial.
- **Referências cruzadas:** RF-02, RF-03, RF-04, RF-44, RF-81, RF-82, RF-83; UC01.

| # | Ação do Ator | Resposta do Sistema |
|---|---|---|
| 1 | O operador seleciona "Gerenciar cardápio". | 2. Exibe categorias e itens. |
| 3 | Cria/edita um item (nome, foto, descrição, preço, combo, customizações). | 4. Valida e persiste as alterações. |
| 5 | Marca um item como esgotado. | 6. Atualiza a disponibilidade; o item deixa de ser ofertável (ver UC01, linha 2). |

- **Cursos alternativos:**
  - *Linha 4:* dados inválidos (ex.: preço vazio) → informar e não salvar.
  - *Linha 3:* o operador cria um combo (grupos, preço fechado, validade), uma promoção (tipo, período, dias e horário) ou uma etiqueta → validar e publicar no cardápio no início da validade (§3.2.1.5).

#### UC16 — Acompanhar Produção (KDS)
- **Atores:** Cozinha (iniciador); Operador e Gestor (mudam a ordem e os tempos, com permissão).
- **Propósito:** Gerenciar a fila de produção em tempo real e registrar o avanço das etapas.
- **Visão geral:** A cozinha vê os pedidos aptos de todos os canais, na ordem da fila, e avança o status (Preparando → No Forno → Pronto/Despachado), com alertas de SLA. Quem tem permissão muda a ordem e o tempo estimado.
- **Tipo:** Primário; essencial.
- **Referências cruzadas:** RF-21, RF-23, RF-69–RF-73; UC06, UC07, UC17.

| # | Ação do Ator | Resposta do Sistema |
|---|---|---|
| 1 | A cozinha abre o KDS. | 2. Exibe a fila de pedidos com tempos e alertas de SLA. |
| 3 | Avança o status de um pedido. | 4. Atualiza a fila (≤ 2 s), registra o tempo real da etapa e dispara o evento de status. |

- **Cursos alternativos:**
  - *Linha 2:* tela do KDS indisponível → imprimir comanda de produção (backup, opcional).
  - *Linha 4:* pedido ultrapassa o tempo previsto → destacar com alerta de SLA.
  - *Linha 2:* chega pedido novo de qualquer canal → inserir no fim da fila, com o canal de origem, em todas as telas (≤ 2 s).
  - *Linha 3:* usuário com permissão muda a posição de um pedido → reordenar a fila, registrar quem mudou e atualizar todas as telas.
  - *Linha 3:* usuário com permissão altera o tempo estimado → registrar o novo tempo, que deixa de ser recalculado, e mostrá-lo no acompanhamento do cliente.

#### UC17 — Realizar Entrega
- **Atores:** Entregador (iniciador); Serviço de Mapas; Cliente.
- **Propósito:** Conduzir a entrega, dar baixa do pagamento e atualizar o status.
- **Visão geral:** O entregador recebe a entrega no WhatsApp, abre o link da entrega, abre a rota, entrega, registra a baixa (pago online ou recebido em dinheiro/troco) e o resultado.
- **Tipo:** Primário; essencial.
- **Referências cruzadas:** RF-24, RF-26, RF-27, RF-28, RF-16, RF-75, RF-76, RF-80, RF-84; UC12, UC04.

| # | Ação do Ator | Resposta do Sistema |
|---|---|---|
| 1 | O entregador recebe a entrega no WhatsApp e abre o link da entrega. | 2. Exibe a entrega com itens, endereço, o que cobrar (dinheiro com troco, cartão com a modalidade ou já pago) e os atalhos para a rota e para o cliente, sem pedir login. |
| 3 | Inicia a entrega e abre a rota. | 4. Gera o link de rota (Waze/Maps) para o ponto de entrega, ou para o endereço quando não há ponto, e marca "Saiu para entrega" (notifica o cliente). |
| 5 | Entrega e registra a baixa (pago/recebido + troco). | 6. Marca "Entregue", registra a baixa para reconciliação (dinheiro ou cartão recebido; já pago não muda o pagamento) e fecha o pedido. O link expira. |

- **Cursos alternativos:**
  - *Linha 5:* insucesso (cliente ausente, endereço não encontrado, recusa ou outro motivo escrito) → registrar o motivo, sem baixa; o pedido volta à fila como Pronto, com o motivo em destaque, e pode ser reenviado (regra 9 do §3.2.1.3).
  - *Linha 5, cartão na entrega:* o entregador confirma "Entreguei e recebi no cartão"; o valor é o do pedido, sem troco.
  - *Linha 2:* link expirado ou de entrega já fechada → informar e não permitir alteração.
  - *Linha 1:* com o app do entregador (fase posterior) → login com telefone e PIN e lista dos pedidos atribuídos.

#### UC02 — Gerenciar Cliente/Endereços
- **Atores:** Cliente (iniciador).
- **Propósito:** Manter o cadastro do cliente e seus endereços para agilizar pedidos.
- **Visão geral:** O cliente é identificado por telefone/nome; cadastra, edita ou escolhe endereços e define o endereço padrão.
- **Tipo:** Primário; essencial.
- **Referências cruzadas:** RF-09, RF-10, RF-79; UC01.

| # | Ação do Ator | Resposta do Sistema |
|---|---|---|
| 1 | Informa telefone/nome. | 2. Identifica o cliente e exibe histórico e endereços salvos. |
| 3 | Adiciona ou edita um endereço. | 4. Valida e persiste o endereço. |
| 5 | Define o endereço padrão. | 6. Marca como padrão para pré-preenchimento em pedidos futuros. |

- **Cursos alternativos:**
  - *Linha 2:* cliente novo → criar cadastro conforme LGPD.
  - *Linha 4:* endereço incompleto → solicitar os dados faltantes.
  - *Linha 4:* o cliente marca o ponto no mapa (localização do aparelho ou link do Maps) → guardar o ponto com o endereço para sugerir no próximo pedido (§3.2.1.4).

#### UC03 — Acompanhar Status do Pedido
- **Atores:** Cliente (iniciador); WhatsApp.
- **Propósito:** Manter o cliente informado do andamento do pedido.
- **Visão geral:** O cliente acompanha o status (Confirmado → Em preparo → Saiu para entrega → Entregue) e recebe notificações.
- **Tipo:** Primário; essencial.
- **Referências cruzadas:** RF-19; UC01, UC16, UC17.

| # | Ação do Ator | Resposta do Sistema |
|---|---|---|
| 1 | Abre o acompanhamento do pedido. | 2. Exibe o status atual e o tempo estimado. |
| — | — | 3. A cada mudança de status, dispara o evento e notifica via WhatsApp. |

- **Cursos alternativos:**
  - *Linha 3:* falha no envio pelo WhatsApp → manter o status atualizado no site e reenfileirar a notificação.

#### UC05 — Agendar Pedido
- **Atores:** Cliente (iniciador).
- **Propósito:** Permitir programar um pedido para um horário futuro.
- **Visão geral:** O cliente monta o pedido (UC01) e escolhe data/hora futura de preparo/entrega.
- **Tipo:** Primário; essencial.
- **Referências cruzadas:** RF-08; UC01.

| # | Ação do Ator | Resposta do Sistema |
|---|---|---|
| 1 | Seleciona "agendar" ao finalizar o pedido. | 2. Exibe horários disponíveis conforme o expediente. |
| 3 | Escolhe data e hora. | 4. Registra o pedido como agendado e confirma. |
| — | — | 5. No horário programado, encaminha o pedido ao fluxo de aceite/produção. |

- **Cursos alternativos:**
  - *Linha 2:* loja fechada no horário desejado → não permitir; sugerir horários válidos.

#### UC06 — Registrar Pedido Manual
- **Atores:** Operador (iniciador).
- **Propósito:** Registrar pedidos recebidos por telefone/atendimento.
- **Visão geral:** O operador registra, no painel, o pedido que chegou pelo balcão, pelo telefone ou por uma conversa do WhatsApp, com itens, entrega e pagamento. Segue as mesmas regras do site e entra na mesma fila.
- **Tipo:** Primário; essencial.
- **Referências cruzadas:** RF-05, RF-06, RF-11, RF-12, RF-42, RF-69, RF-84; UC01, UC04, UC07, UC16.
- **Decisões do dono do produto (25/11/2026):** a loja fechada aceita o lançamento, com confirmação; quatro formas de pagamento (dinheiro, Pix com código para o cliente, Pix já pago na chave da loja e cartão na entrega); o cliente é achado pelo telefone; pedido mínimo e taxa iguais aos do site.

| # | Ação do Ator | Resposta do Sistema |
|---|---|---|
| 1 | Abre "Novo pedido" no painel e escolhe o canal: balcão, telefone ou WhatsApp. | 2. Exibe o cardápio com busca e combos, ao lado da ficha do pedido. |
| 3 | Informa o telefone do cliente. | 4. Busca o cliente pelo telefone e preenche o nome e o último endereço de entrega. Se é cliente novo, avisa. |
| 5 | Adiciona itens e combos, com tamanho, meio a meio, borda, quantidade e observação. | 6. Cota cada item no cardápio, aplica as promoções e mostra o total. |
| 7 | Escolhe retirada ou entrega (bairro e endereço) e a forma de pagamento. | 8. Soma a taxa do bairro e aplica a entrega grátis; o pedido mínimo vale como no site. |
| 9 | Lança o pedido. | 10. Numera o pedido e registra o canal. Dinheiro, cartão na entrega e Pix já pago entram direto na fila da cozinha (RF-69). Pix gera o código para o operador mandar ao cliente, e o pedido entra na fila quando o banco confirmar. |

- **Cursos alternativos:**
  - *Linha 4:* telefone sem DDD → pede o telefone completo; nada é buscado.
  - *Linha 7, cartão na entrega:* exige crédito ou débito, para o entregador levar a maquininha certa.
  - *Linha 7, Pix já pago na chave da loja:* o operador marca que conferiu o comprovante no extrato. O pagamento nasce aprovado (RF-42). Essa forma só vale no lançamento manual; pelo site é recusada.
  - *Linha 7, dinheiro:* troco opcional, nunca menor que o total.
  - *Linha 10:* loja fechada → o sistema avisa "A loja está fechada agora (…). Lançar mesmo assim?". Se o operador confirma, o pedido é lançado e marcado como fora do horário; se não, nada é confirmado. Pelo site, loja fechada não recebe pedido.
  - *Linha 2:* sem internet → registrar localmente (offline) e sincronizar ao reconectar. Fica para depois; no Ciclo 1 o painel exige conexão.

#### UC08 — Cancelar Pedido
- **Atores:** Operador (iniciador); Gateway de Pagamento.
- **Propósito:** Cancelar um pedido registrando o motivo e tratando o estorno.
- **Visão geral:** O operador cancela um pedido antes da entrega, com motivo obrigatório; havendo pagamento online, inicia estorno.
- **Tipo:** Primário; essencial.
- **Referências cruzadas:** RF-18; UC07, UC04.

| # | Ação do Ator | Resposta do Sistema |
|---|---|---|
| 1 | Seleciona o pedido e "cancelar". | 2. Solicita o motivo (obrigatório). |
| 3 | Informa o motivo e confirma. | 4. Marca como cancelado, notifica o cliente e registra. |

- **Cursos alternativos:**
  - *Linha 4:* pagamento online já confirmado → iniciar estorno via gateway.
  - *Linha 2:* pedido já saiu para entrega → não permitir cancelamento (tratar como insucesso em UC17).
- **Regras da construção (decisões de 27/11/2026):**
  1. Cancelam o gestor e o balcão, com o motivo obrigatório; fica registrado quem e quando.
  2. Com o dinheiro já dentro, o lojista escolhe na hora: no Pix pelo app, **estornar** (pelo gateway; recusado, a loja devolve à mão) ou **compensar** o cliente, escrevendo o que foi combinado; no Pix na chave da loja, **devolver à mão** ou compensar. Sem dinheiro dentro (Pix ainda não pago, dinheiro ou cartão na entrega), a cobrança só deixa de valer.
  3. A cozinha tira a comanda na hora, e a entrega aberta fecha avisando o entregador.
  4. O cliente não cancela pelo site: o pedido mostra o telefone da loja. Cancelado, ele vê o que acontece com o dinheiro, nunca o motivo interno.
  5. Pix pago depois do cancelamento volta pelo estorno, sozinho.

#### UC10 — Configurar Loja
- **Atores:** Gestor (iniciador); Operador (só a pausa, linha 5).
- **Propósito:** Definir os parâmetros operacionais da loja.
- **Visão geral:** Configura horário por dia, taxa e tempo por bairro, pedido mínimo, tempo de preparo e a pausa dos pedidos (que acaba sozinha); retirada on/off e formas de pagamento ficam para o Ciclo 2.
- **Tipo:** Primário; essencial.
- **Referências cruzadas:** RF-13, RF-14, RF-22, RF-29; UC01; regras em §3.2.1.9.

| # | Ação do Ator | Resposta do Sistema |
|---|---|---|
| 1 | Abre as configurações. | 2. Exibe a situação da loja e os parâmetros atuais. |
| 3 | Edita o horário (turnos por dia), o pedido mínimo, o tempo de preparo e os bairros (taxa e tempo até lá). | 4. Valida e persiste; o site passa a usar os valores novos. |
| 5 | Pausa os pedidos por 30 min, 1 h, 2 h ou até o próximo turno. | 6. O site deixa de aceitar pedidos e mostra "Pausada · volta às HH:MM"; no fim, a loja reabre sozinha. |
| 7 | (Opcional) Reabre antes do fim. | 8. O site volta a aceitar pedidos. |

- **Cursos alternativos:**
  - *Linha 4:* configuração inválida (taxa negativa, turnos que se sobrepõem, bairro repetido, preparo fora de 5 a 180 min) → informar e não salvar.
  - *Linha 4:* o gestor para de atender um bairro → ele sai da sacola; os pedidos antigos continuam com ele.
  - *Linha 6:* sem horário cadastrado → não há "até o próximo turno"; pausar por minutos.

#### UC11 — Gerenciar Entregadores
- **Atores:** Operador (iniciador).
- **Propósito:** Manter o cadastro dos entregadores.
- **Visão geral:** O operador cadastra, edita ou inativa entregadores e gera credencial (tel+PIN/link por turno).
- **Tipo:** Primário; essencial.
- **Referências cruzadas:** RF-24; UC12, UC17.

| # | Ação do Ator | Resposta do Sistema |
|---|---|---|
| 1 | Abre "entregadores". | 2. Exibe a lista de entregadores. |
| 3 | Cadastra ou edita um entregador. | 4. Valida, persiste e gera a credencial de acesso. |

- **Cursos alternativos:**
  - *Linha 4:* telefone já cadastrado → informar a duplicidade.

#### UC12 — Atribuir Pedido a Entregador
- **Atores:** Operador (iniciador); Entregador.
- **Propósito:** Designar um pedido pronto a um entregador.
- **Visão geral:** O operador seleciona um pedido pronto/despachado e o atribui manualmente a um entregador.
- **Tipo:** Primário; essencial.
- **Referências cruzadas:** RF-25; UC16, UC17.

| # | Ação do Ator | Resposta do Sistema |
|---|---|---|
| 1 | Seleciona um pedido pronto. | 2. Exibe os entregadores disponíveis. |
| 3 | Atribui o pedido a um entregador. | 4. Registra a atribuição e disponibiliza na visão do entregador (notifica — opcional). |

- **Cursos alternativos:**
  - *Linha 2:* nenhum entregador disponível → manter o pedido na fila de despacho.

#### UC13 — Gerenciar Flags de Risco e Bloqueio
- **Atores:** Operador (iniciador).
- **Propósito:** Apoiar a decisão antifraude e bloquear números abusivos.
- **Visão geral:** O sistema exibe flags de risco (1º pedido, pagamento na entrega) e permite bloquear um número reincidente.
- **Tipo:** Primário; essencial.
- **Referências cruzadas:** RF-33, RF-34; UC07.

| # | Ação do Ator | Resposta do Sistema |
|---|---|---|
| 1 | Visualiza um pedido com flags de risco. | 2. Exibe as flags e o histórico do número. |
| 3 | Bloqueia o número (trote reincidente). | 4. Registra o bloqueio; novos pedidos do número são impedidos. |

- **Cursos alternativos:**
  - *Linha 4:* desbloquear número → remover o bloqueio mediante confirmação.

#### UC14 — Consultar Dashboard e Relatórios
- **Atores:** Gestor (iniciador).
- **Propósito:** Acompanhar indicadores e exportar dados.
- **Visão geral:** O gestor consulta vendas por período, itens mais vendidos, ticket médio e horários de pico, o balanço do período e a projeção de vendas, e exporta dados.
- **Tipo:** Primário; essencial.
- **Referências cruzadas:** RF-31, RF-87, RF-88.

| # | Ação do Ator | Resposta do Sistema |
|---|---|---|
| 1 | Abre o dashboard. | 2. Exibe indicadores e gráficos do período. |
| 3 | Filtra por período/critério. | 4. Atualiza os indicadores. |
| 5 | Solicita a exportação. | 6. Gera o arquivo de dados de pedidos/financeiro. |

- **Cursos alternativos:**
  - *Linha 2:* sem dados no período → exibir aviso.

#### UC15 — Gerenciar Compras
- **Atores:** Operador (iniciador).
- **Propósito:** Controlar insumos e a agenda de compras.
- **Visão geral:** Mantém a lista de compras de ingredientes/insumos recorrentes e a agenda de compras, registra compras e gastos e acompanha o orçamento do mês.
- **Tipo:** Primário; essencial.
- **Referências cruzadas:** RF-32, RF-85, RF-86.

| # | Ação do Ator | Resposta do Sistema |
|---|---|---|
| 1 | Abre "compras". | 2. Exibe a lista de insumos e a agenda. |
| 3 | Adiciona/edita itens e datas de compra. | 4. Valida e persiste. |

- **Cursos alternativos:**
  - *Linha 2:* itens recorrentes → sugerir reposição.

#### UC18 — Receber Pedido de Marketplace
- **Atores:** Marketplace (iniciador, externo); Operador.
- **Propósito:** Integrar pedidos vindos de iFood/99 ao fluxo interno.
- **Visão geral:** O marketplace envia um pedido via API; o sistema o normaliza e o roteia ao fluxo de aceite/produção.
- **Tipo:** Secundário; real (depende de integração externa).
- **Referências cruzadas:** RF-35; UC07, UC16.

| # | Ação do Ator | Resposta do Sistema |
|---|---|---|
| 1 | O marketplace envia um pedido (API). | 2. Recebe, valida e normaliza os dados do pedido. |
| — | — | 3. Registra o pedido e o encaminha ao fluxo de aceite/produção. |

- **Cursos alternativos:**
  - *Linha 2:* payload inválido ou duplicado → rejeitar; garantir idempotência (não duplicar).

#### UC19 — Atendimento via WhatsApp
- **Atores:** Cliente (iniciador); WhatsApp.
- **Propósito:** Encaminhar o cliente do WhatsApp para o pedido estruturado no site.
- **Visão geral:** Ao receber contato no WhatsApp, o sistema envia automaticamente o link do site, sem triagem que bloqueie o cliente.
- **Tipo:** Secundário; essencial.
- **Referências cruzadas:** RF-20; UC01.

| # | Ação do Ator | Resposta do Sistema |
|---|---|---|
| 1 | Envia mensagem no WhatsApp. | 2. Responde automaticamente com o link do site/cardápio. |
| 3 | Acessa o link e faz o pedido. | 4. Segue o fluxo de UC01. |

- **Cursos alternativos:**
  - *Linha 2:* bot indisponível → encaminhar para atendimento humano.

#### UC20 — Provisionar Tenant
- **Atores:** Provedor (iniciador).
- **Propósito:** Cadastrar um novo contratante e criar sua instância isolada na plataforma.
- **Visão geral:** O Provedor registra um novo tenant, cria seu espaço de dados isolado, define domínio/subdomínio e o acesso inicial do contratante.
- **Tipo:** Primário; essencial.
- **Referências cruzadas:** RF-36, RF-38, RF-39; UC21, UC10.

| # | Ação do Ator | Resposta do Sistema |
|---|---|---|
| 1 | Solicita o cadastro de um novo tenant (dados do contratante, domínio). | 2. Valida e cria o tenant com espaço de dados isolado. |
| 3 | Define o acesso inicial do contratante. | 4. Provisiona credenciais e disponibiliza o ambiente. |
| — | — | 5. Encaminha o contratante para configurar a loja (UC10) e o branding (UC21). |

- **Cursos alternativos:**
  - *Linha 2:* domínio/subdomínio já em uso → informar e solicitar outro.

#### UC21 — Configurar Branding do Tenant
- **Atores:** Gestor (contratante, iniciador); Provedor (apoio).
- **Propósito:** Personalizar a identidade visual da loja (white label).
- **Visão geral:** O contratante define logo, cores e domínio próprios, exibidos aos seus consumidores.
- **Tipo:** Primário; essencial.
- **Referências cruzadas:** RF-37; UC20, UC10.

| # | Ação do Ator | Resposta do Sistema |
|---|---|---|
| 1 | Acessa as configurações de branding. | 2. Exibe a identidade visual atual. |
| 3 | Define logo, cores e domínio/subdomínio. | 4. Valida e aplica a identidade ao ambiente do tenant. |

- **Cursos alternativos:**
  - *Linha 4:* arquivo de logo inválido → informar formato/tamanho aceitos.

#### UC22 — Suspender/Reativar Tenant
- **Atores:** Provedor (iniciador).
- **Propósito:** Bloquear ou restabelecer o acesso de um tenant (ex.: inadimplência).
- **Visão geral:** O Provedor suspende um tenant (impedindo novos pedidos) ou o reativa.
- **Tipo:** Primário; essencial.
- **Referências cruzadas:** RF-40; UC23.

| # | Ação do Ator | Resposta do Sistema |
|---|---|---|
| 1 | Seleciona um tenant e a ação (suspender/reativar). | 2. Solicita confirmação (e motivo, se suspensão). |
| 3 | Confirma. | 4. Aplica o novo estado; tenant suspenso fica indisponível aos consumidores. |

- **Cursos alternativos:**
  - *Linha 4:* havia pedidos em andamento → preservar e concluir os já aceitos.

#### UC23 — Gerenciar Assinatura/Plano (Billing)
- **Atores:** Provedor (iniciador).
- **Propósito:** Gerir o plano e a cobrança do contratante.
- **Visão geral:** O Provedor define/atualiza o plano do tenant e acompanha a cobrança.
- **Tipo:** Secundário (Enfeite no MVP).
- **Referências cruzadas:** RF-41; UC22.

| # | Ação do Ator | Resposta do Sistema |
|---|---|---|
| 1 | Abre a assinatura de um tenant. | 2. Exibe o plano e o histórico de cobrança. |
| 3 | Atualiza o plano. | 4. Valida e aplica; ajusta limites/recursos do tenant. |

- **Cursos alternativos:**
  - *Linha 2:* cobrança em atraso → sinalizar para possível suspensão (UC22).

## 3.3 Requisitos de Desempenho
| RNF | Descrição | Restrição |
|---|---|---|
| RNF-01 | Latência do KDS e da fila | Atualização **≤ 2 s** desde a finalização do pedido e desde qualquer mudança na fila (entrada, ordem, tempo), em todas as telas abertas. |
| RNF-02 | Escalabilidade em pico | Sem degradação sob surto (sex./dom., 19h–22h). |

## 3.4 Restrições de Projeto
- Plataforma Web/PWA; sem app nativo (MVP).
- Não armazenar dados completos de cartão; tokenização via gateway.
- Arquitetura modular preparada para microsserviços; orientada a eventos.

## 3.5 Atributos do Sistema de Software (RNF)
| RNF | Atributo | Descrição | Cat. |
|---|---|---|---|
| RNF-03 | Confiabilidade/Disponibilidade | Operação offline parcial (pedido manual + KDS); sincroniza ao reconectar; idempotência (sem duplicidade). | Obrigatório |
| RNF-04 | Segurança | HTTPS/TLS em trânsito e repouso; LGPD; tokenização; Pix automático confirmado só via gateway; Pix manual só após conferência da loja, com o comprovante anexado ao pedido. | Obrigatório |
| RNF-05 | Usabilidade | Mobile-first; fluxo de poucos passos; sem triagem que bloqueie o cliente. | Obrigatório |
| RNF-06 | Portabilidade | Navegadores móveis modernos (Web/PWA). | Obrigatório |
| RNF-07 | Manutenibilidade | Arquitetura modular/EDA, pronta para microsserviços. | Desejado |

## 3.6 Outros Requisitos
- Emissão de NFC-e/NFe — compliance fiscal, **fora do MVP** (secundário).
- Integrações iFood/99 e rastreamento via mapas — secundárias, condicionadas a baixo custo.

---

> **Rastreabilidade:** cada RF aponta sua Função-origem (Larman) e o caso de uso, base para a **Matriz de Rastreabilidade Horizontal** (artefato 1.6).
> **Cobertura:** os **23 casos de uso** do diagrama (§3.2.2) estão descritos no **formato completo** (§3.2.3).
