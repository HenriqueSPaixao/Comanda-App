# Síntese e Análise de Sistema Análogo — Forneria Guadalupe (Anexo 1.7c)

> Artefato de **benchmark** da fase de requisitos (anexo da SRS IEEE 830).
> **Nota metodológica de elicitação:** os requisitos do projeto foram elicitados em **conversas/observação com o tenant-piloto (Forneria Guadalupe)**, e já estão documentados como RF/RNF e casos de uso. **Não** há transcrição de **entrevista** nem **questionário** formais (anexos 1.7a/1.7b). Este benchmark de sistemas análogos documenta a **fonte de mercado** que valida e complementa esses requisitos.
> **Decisão (projeto autônomo, sem professor):** entrevista e questionário **não serão produzidos** — os requisitos foram elicitados em conversa/observação e estão documentados como RF/RNF e casos de uso; esta nota de elicitação + o benchmark de sistema análogo cumprem o papel de fonte e validação.

## 1. Objetivo
Comparar plataformas reais de **cardápio digital / delivery** para (a) **validar** os requisitos já levantados, (b) identificar **lacunas/diferenciais** e (c) escolher o melhor **análogo de referência** para a nossa plataforma white-label.

## 2. Sistemas analisados
| Sistema | O que é | Foco | Multi-estabelecimento (SaaS)? |
|---|---|---|---|
| **Bigdim** *(escolhido)* | Delivery + PDV + WhatsApp Marketing + Fidelização | Pizzarias/restaurantes; gestão de pedidos e entregas | Sim |
| **Anota AI** | Foodtech com **robô de IA no WhatsApp**, POS, CRM, analytics | Atendimento automatizado por WhatsApp (40k+ estab.) | Sim |
| **Goomer** | Cardápio digital, delivery e **autoatendimento/totem** | Mesa/balcão + delivery; 70+ integrações (ERPs/PDVs) | Sim |
| **Cardápio Web** | Cardápio digital + PDV + robô WhatsApp | Pizzarias | Sim |
| **Saipos** | **ERP/PDV completo** para restaurantes | Gestão profunda (retaguarda, fiscal) | Sim |

## 3. Funcionalidades-chave (mapeadas aos nossos requisitos)
- **Bigdim:** pedido **sem cadastro/login** (só nome, WhatsApp, endereço, pagamento); **resposta automática no WhatsApp** com link do cardápio; **aceite + impressão + despacho automático** por tempo; **notificações de status** via WhatsApp; **controle de entregadores e acerto** com um clique; **integração iFood** (gerir pedidos e chamar motoboy do iFood); fidelização por WhatsApp; web (celular/tablet/PC). → cobre R1, R2, R6, R8, R12.2.
- **Anota AI:** **robô de IA/NLP** (WhatsApp, Instagram, Facebook, áudios); **pagamento online** (Pix, cartão, NuPay/Google/Apple Pay); QR Code de mesa + app garçom; **cupons, cashback, fidelização, agendamento, cadastro de entregadores**; plano mensal sem taxa por pedido. → cobre R1, R2, R5, R6, R8, mais forte em bot/IA e pagamento.
- **Goomer:** cardápio digital por **QR Code** (mesa/balcão/comanda); delivery; **autoatendimento/totem**; pagamento pelo WhatsApp; fidelidade; muitas integrações com ERPs/PDVs. → forte em autoatendimento presencial.
- **Cardápio Web:** cardápio digital + PDV + robô WhatsApp, com foco em **pizzaria** (sabores/bordas). → próximo do domínio.
- **Saipos:** **gestão/ERP** (retaguarda, fiscal, estoque), integra cardápio (ex.: Goomer). → referência de profundidade operacional, além do nosso MVP.

### 3.1 Inventário completo da Bigdim (site oficial, consultado em 12/11/2026)

A Forneria usa a Bigdim hoje (loja em `forneriaguadalupe.bigd.im`). O inventário abaixo virou requisito do Comanda (RF-42 a RF-68, SRS §3.2.1.1).

| Área | Funcionalidades anunciadas | No Comanda |
|---|---|---|
| Cardápio | Cardápio digital com cores personalizadas; produto com desconto; estoque de produtos e adicionais; setores; horário que abre e fecha a loja sozinho; domínio próprio | R1.1, R1.7, R1.8, R7.7, R9.1, R13.2 |
| Pedidos | Entrega imediata e sob encomenda; gestor no computador, Android e iOS; pedido sem cadastro; aceite, impressão e despacho automáticos; delivery, retirada e consumo no local; QR Code; entrega grátis e desconto na 1ª compra | R2.5, RNF-05, R6.6, R7.6, R4.4, R4.6, R15.6 |
| Pagamento | Pix e cartão online; **Pix direto na conta da loja com comprovante**; taxa ou desconto por forma de pagamento | R5.2, **R5.6**, R5.7 |
| WhatsApp e marketing | Resposta automática; status por WhatsApp com mensagens personalizáveis; disparo em massa e agendado; recuperação de clientes; públicos; lista negra e descadastro por link; pesquisa de satisfação | R6.3, R6.5, R6.7, R14 |
| Fidelização | Cashback ou pontos pelo telefone; cartão fidelidade digital; área do cliente; loja de prêmios; indicação; sorteios; cartão presente, cortesia e pré-pago; cupons impressos e online | R15 |
| Entregas | Relatório de acerto com motoboys; taxa única, por bairro, cidade ou km; chamada de motoboy do iFood | R8.11, R4.1, R4.5, R12.2 |
| PDV e salão | Mesas e várias comandas por mesa; comanda sem mesa; reserva; pagamento parcial; produto por peso e código de barras; app do garçom; senha sequencial; painéis de lançamento; estoque no PDV | R16 |
| Impressão | Automática, setorizada, formato completo ou reduzido; térmica 58/80 mm | R7.6, R7.7 |
| Integrações e gestão | iFood (várias lojas); Pixel do Facebook e Google Ads; matriz/filiais e franquias; antifraude ("denuncie clientes") | RF-35, R12.5, R13.7, R11.4 |

**Planos e preços da Bigdim (referência para o preço do Comanda):** Flex R$ 99,90/mês até 150 vendas (R$ 149,90 até 300; R$ 219,90 até 450; R$ 300,00 acima); Delivery Pro R$ 189,90/mês ilimitado; Prime Delivery + PDV R$ 249,90/mês ilimitado; teste grátis de 10 dias; sem fidelidade contratual.

## 4. Matriz comparativa de cobertura (× nossos requisitos)
Legenda: ✅ tem · 🟡 parcial · ➖ não é foco · n/d não disponível na fonte

| Nosso requisito | Bigdim | Anota AI | Goomer | Cardápio Web | Saipos |
|---|---|---|---|---|---|
| Cardápio digital (R1) | ✅ | ✅ | ✅ | ✅ | 🟡 |
| Pedido sem login / fluxo simples (RNF-05) | ✅ | ✅ | ✅ | ✅ | n/d |
| WhatsApp: envio de link (R6.5) | ✅ | ✅ | ✅ | ✅ | ➖ |
| Robô/bot de atendimento (R12.1) | 🟡 | ✅✅ (IA/NLP) | 🟡 | ✅ | ➖ |
| Notificações de status (R6.3) | ✅ | ✅ | 🟡 | 🟡 | n/d |
| Pagamento online Pix/cartão (R5) | ✅ (+ Pix manual com comprovante) | ✅ | 🟡 | 🟡 | 🟡 |
| Aceite/recusa + despacho (R6.1, R8) | ✅ (despacho auto) | ✅ | 🟡 | ✅ | ✅ |
| KDS de cozinha com SLA (R7) | ➖ | 🟡 (comanda) | ➖ | 🟡 | 🟡 |
| Controle de entregadores + acerto (R8) | ✅ | ✅ (cadastro) | ➖ | 🟡 | 🟡 |
| Integração iFood (R12.2) | ✅ | 🟡 | 🟡 | 🟡 | ✅ |
| Fidelização/cupons (R15, Fase 2) | ✅ | ✅ | ✅ | 🟡 | 🟡 |
| Agendamento de pedido (R2.5) | ✅ (sob encomenda) | ✅ | n/d | n/d | n/d |
| Multi-estabelecimento (R13 / white-label) | ✅ | ✅ | ✅ | ✅ | ✅ |
| Operação offline parcial (RNF-03) | n/d | n/d | n/d | n/d | 🟡 |

> A matriz baseia-se em **material público** dos fornecedores; células n/d precisam de verificação mais profunda (teste/trial) se forem decisivas.

## 5. Leituras para a nossa plataforma
- **O mercado já é multi-tenant/white-label** → confirma a virada de posicionamento (todos servem muitos estabelecimentos).
- **Pedido sem login** (Bigdim/Anota AI) valida nosso RNF-05 ("sem triagem que bloqueie o consumidor").
- **Despacho automático + acerto de entregador** (Bigdim) reforça R8 (visão do entregador + reconciliação).
- **Robô de IA no WhatsApp** (Anota AI) é mais avançado que nosso R12.1 (apenas envio de link) — possível evolução.
- **Lacunas que podem virar diferencial nosso:** **KDS de cozinha com SLA** (R7) e **operação offline parcial** (RNF-03) não aparecem em destaque nos concorrentes.

## 6. Decisão — análogo de referência (Bigdim primário · Anota AI secundário)
- **Primário: Bigdim** — é o mais próximo do nosso escopo (delivery + WhatsApp + entregadores/acerto + iFood + multi-estabelecimento) e do nosso público (pizzaria).
- **Secundário: Anota AI** — referência de **robô WhatsApp/IA**, **pagamento online** e fidelização (onde queremos chegar).
- **Pontuais:** Goomer (autoatendimento/totem) e Cardápio Web (domínio pizzaria); **Saipos** como referência de profundidade de gestão (PDV/ERP), fora do MVP.
- **Decisão de 12/11/2026 — paridade com a Bigdim:** o Comanda incorpora todos os requisitos do inventário §3.1, em fases (MVP, 2 e 3; SRS §3.2.1.1). O MVP cobre o que a Forneria precisa para migrar sem perder nada do dia a dia. O Pix manual com comprovante fica, porque os clientes da loja preferem pagar assim.

## Fontes
- Bigdim — [site oficial](https://bigdim.com.br/) · [app](https://apps.apple.com/br/app/bigdim-gestor-de-pedidos/id6449500824)
- Anota AI — [cardápio digital](https://anota.ai/home/funcionalidade/cardapio-digital/) · [home](https://anota.ai/home/)
- Goomer — [site oficial](https://goomer.com.br/) · [Goomer vs Anota AI](https://anota.ai/blog/goomer/)
- Cardápio Web — [sistema para pizzaria](https://cardapioweb.com/blog/sistema-para-pizzaria-da-cardapio-web/)
- Saipos — [cardápio digital/comparação](https://saipos.com/cardapio-digital/quanto-custa-um-cardapio-digital)
