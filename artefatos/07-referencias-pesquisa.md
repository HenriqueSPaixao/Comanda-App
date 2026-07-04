# Referências de Pesquisa e Entendimento — Forneria Guadalupe

> Bibliografia de apoio com **o que extrair de cada fonte** e **onde se aplica** no projeto.
> Conceitos detalhados das normas estão em [05-referencia-ieee830-42010.md](05-referencia-ieee830-42010.md); faseamento em [04-plano-de-artefatos.md](04-plano-de-artefatos.md).

## 1. Normas (padrões de documentação)

| Fonte | O que é | O que extrair (entendimento necessário) | Onde se aplica |
|---|---|---|---|
| **IEEE 830-1998** | Prática para Especificação de Requisitos (SRS) | Estrutura das 3 seções + **8 qualidades** (correto, não-ambíguo, completo, consistente, priorizado, verificável, modificável, **rastreável**) | Documento 1 (SRS) |
| **ISO/IEC/IEEE 42010** | Descrição de Arquitetura | Vocabulário: **stakeholder, concern, viewpoint, view, rationale, correspondence** — "vistas que respondem a interesses, com racional" | Documento 2 (Arquitetura), §1–§3 e C1–C4 |
| **ISO/IEC/IEEE 29148** | Engenharia de Requisitos | Sucessora da IEEE 830 — citar como referência atual | Nota no Documento 1 |

## 2. Modelagem de Arquitetura

| Fonte | O que extrair | Onde se aplica |
|---|---|---|
| **c4model.com** (Simon Brown) | Os 4 níveis **C**ontexto, **C**ontêiner, **C**omponente, **C**ódigo; como desenhar contêineres e componentes | Toda a estrutura C1–C4 |

## 3. Sistemas Distribuídos / Microsserviços (Fase 3)

| Fonte | O que cobre | O que extrair | Onde se aplica |
|---|---|---|---|
| **roadmap.sh/system-design** | Índice visual: load balancers, CDNs, proxies, web/app servers, **bancos**, **caches**, search, **filas/mensageria**, observabilidade, escalabilidade, segurança | *Como estruturar* o "entre-serviços"; vocabulário de escala/robustez | C1/C2 + §3 do 42010 (tratamento de RNFs) |
| **DDD — Eric Evans** | Domain-Driven Design | **Bounded contexts** → onde cortar os serviços | Decomposição em contêineres (C2) |
| **Building Microservices — Sam Newman** | Decomposição e operação de microsserviços | Critérios de fronteira; acoplamento/coesão entre serviços | C2 (serviços) |
| **microservices.io / Chris Richardson** | Catálogo de padrões | **Saga, CQRS, API Gateway, Outbox, Database-per-Service** | C2/C3 (integração) |
| **Martin Fowler** (artigos) | Microsserviços, EDA, monólito modular | Quando distribuir × quando não; trade-offs | Racional de arquitetura (C1/C2) |
| **Designing Data-Intensive Applications — Kleppmann** | Dados em escala | **Consistência, replicação, idempotência, mensageria** | Fundamentar RNF-02/03 no §3 do 42010 |

## 4. Análise e Projeto OO (a espinha do método)

| Fonte | O que extrair | Onde se aplica |
|---|---|---|
| **Larman, _Utilizando UML e Padrões_ (1ª ed., 2000)** | Casos de uso (6–7), Modelo Conceitual (9–12), SSD/Contratos (13–14), GRASP e Classes de Projeto (16–21), Implantação/Pacotes/Componentes (22, 29, 36) | **Dentro OO de cada serviço** + base dos diagramas |

## 5. Mapa rápido: necessidade → fonte

| Preciso de… | Vou em… |
|---|---|
| Estruturar contêineres/componentes | c4model.com |
| **Onde cortar os serviços** | DDD (Evans) · Newman |
| **Padrões de integração** (Saga, CQRS, Gateway, Outbox) | microservices.io · Fowler |
| Fundamentar RNFs pesados (consistência, idempotência, fila) | Kleppmann · roadmap.sh |
| Desenho OO interno de cada serviço | Larman |
| Formato dos documentos | IEEE 830 · ISO 42010 |

## 6. Mapa RNF → tópico de pesquisa

| RNF (do SRS) | Tópico a pesquisar |
|---|---|
| RNF-01 — latência KDS ≤ 2 s | atualizações em tempo real (WebSocket/SSE), **pub/sub** |
| RNF-02 — escalabilidade em pico | load balancing, **escala horizontal stateless**, caching, fila para absorver picos |
| RNF-03 — offline + sync + idempotência | **filas de mensagem**, *idempotency keys*, *outbox pattern*, consistência eventual |
| EDA — notificações instantâneas | **message broker** / arquitetura orientada a eventos |

> **Regra prática:** roadmap.sh + c4model = *como estruturar*; DDD + Newman = *onde cortar*; Richardson + Fowler = *padrões de integração*; Kleppmann = *fundamentar RNFs*; Larman = *OO por serviço*.
