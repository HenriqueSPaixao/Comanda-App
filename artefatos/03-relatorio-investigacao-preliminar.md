# Relatório de Investigação Preliminar — Forneria Guadalupe

> Artefato da fase **Planejar e Elaborar** (Larman, 1ª ed., **§5.8 — Outros artefatos da fase de requisitos**).
> Reúne os artefatos adicionais recomendados para **reduzir o risco de compreender mal o problema**: Equipes de Ligação, Grupos Afetados, Hipóteses, Riscos e Dependências.

## 1. Requisitos e Equipes de Ligação

Pessoas que devem participar da especificação das funções/atributos e das revisões, testes e negociações:

| Papel | Responsabilidade na especificação |
|---|---|
| Contratante / tenant (piloto: Forneria) | Regras de negócio do tenant: taxa por zona, pedido mínimo, cardápio, formas de pagamento, aceite/recusa. |
| Provedor/Admin da plataforma | Provisionamento e configuração de tenants; políticas de isolamento, branding e billing. |
| Atendente / caixa | Fluxo de pedido manual, aceite/recusa, observações e troco. |
| Cozinha (pizzaiolo) | KDS, tempos de preparo, SLA de cozinha. |
| Entregadores | Visão do entregador, baixa de pagamento, rota e insucesso de entrega. |
| Equipe de desenvolvimento | Análise, projeto e implementação; viabilidade técnica. |
| _(a definir)_ | Nomes/contatos reais dos envolvidos. |

## 2. Grupos Afetados

Afetados pelo desenvolvimento ou pelo uso do sistema:

- **Clientes (consumidores)** — fazem pedidos via Web/PWA e WhatsApp.
- **Funcionários da pizzaria** — atendentes e cozinha.
- **Entregadores** — próprios e, secundariamente, de marketplaces.
- **Proprietários/gestão** — dependem de dashboard, relatórios e reconciliação.
- **Fornecedores de insumos** — relacionados à lista e agenda de compras.
- **Operador do gateway de pagamento** — processa Pix/cartão.
- **Contratantes (tenants/lojistas)** — pizzarias/serviços de delivery que adotam a plataforma sob a própria marca.
- **Provedor da plataforma** — provisiona e administra os tenants; opera o SaaS.

## 3. Hipóteses

Coisas assumidas como verdadeiras:

- A maioria dos pedidos chega pelo **celular** (justifica o foco mobile-first/PWA).
- Os clientes usam **WhatsApp**.
- A **conexão de internet pode ser instável** na loja (justifica a operação offline parcial).
- O gateway de pagamento oferece **webhook** de confirmação de Pix.
- Uma **tabela de taxa por bairro/zona** é suficiente no MVP (sem geocodificação).
- O **pico de demanda** concentra-se em sextas e domingos, 19h–22h.
- Vários tenants compartilham a mesma infraestrutura, com **dados isolados**.
- Cada contratante deseja operar sob a **própria marca** (logo, cores, domínio).
- A **configuração por tenant** (cardápio, zonas, pagamento) cobre a maioria dos casos **sem alterar código**.

## 4. Riscos

Coisas que podem levar ao fracasso ou ao atraso:

| Risco | Impacto | Mitigação prevista |
|---|---|---|
| Indisponibilidade no horário de pico | Alto | Escalabilidade/elasticidade; arquitetura orientada a eventos. |
| Perda ou duplicidade de pedidos/cobranças por instabilidade de rede | Alto | Idempotência, garantia de entrega e sincronização local↔nuvem. |
| Fraude (Pix por comprovante falso / calote no pagamento na entrega) | Médio | Pix automático confirmado só via gateway; Pix manual mantido por preferência dos clientes, com comprovante anexado ao pedido e produção só após a conferência da loja; flags de risco; bloqueio de número; denúncia compartilhada entre lojas. |
| Escopo amplo (paridade com a Bigdim) atrasar o lançamento | Alto | Fases: MVP só com o necessário para a Forneria migrar; marketing/fidelidade na Fase 2; salão/PDV na Fase 3 (SRS §3.2.1.1). |
| Dependência de APIs externas (WhatsApp, iFood/99, Maps) com custo/limites | Médio | Tratar como secundárias; usar links externos quando possível. |
| Não conformidade com a LGPD (dados de clientes) | Médio/Alto | Criptografia, minimização e tokenização. |
| Latência do KDS acima do alvo (< 2 s) | Médio | EDA e baixa latência como requisito explícito. |
| Complexidade prematura de geolocalização | Médio | Começar por tabela CEP/bairro; raio dinâmico fica pós-MVP. |
| **Vazamento de dados entre tenants** (falha de isolamento) | Alto | Isolamento por design; `tenant_id` obrigatório; testes de isolamento; revisão de segurança. |
| Configuração insuficiente para atender um novo segmento de tenant | Médio | Manter o domínio concreto (delivery de comida); generalizar só o necessário. |

## 5. Dependências

Pessoas, sistemas e produtos dos quais o projeto depende:

- **Gateway de pagamento** (Pix/cartão) e seus **webhooks**.
- **WhatsApp Business API** — encaminhamento e notificações de status.
- **APIs de mapas** (Waze/Google Maps) — geração de rota por link.
- **Marketplaces iFood / 99** — integração secundária (se houver API).
- **Provedor de nuvem** — escalabilidade e sincronização.
- **Emissor de NFC-e/NFe** — secundário (compliance fiscal pós-MVP).
- **Provedor de billing/assinatura** — cobrança dos tenants (secundário no MVP).

---

> **Nota (Larman §5.8):** o §5.8 também lista, como artefatos adicionais da fase de requisitos, o **Glossário** (arquivo separado: [02-glossario.md](02-glossario.md)), os **Casos de Uso** e o **Esboço do Modelo Conceitual**. Estes dois últimos são tratados em **capítulos posteriores (6 e 9)** e, por combinação, ficam **fora deste pacote**.
