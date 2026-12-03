# Plano Mestre de Artefatos — Forneria Guadalupe (todo o processo)

> Cruzamento entre **Larman, _Utilizando UML e Padrões_ (1ª ed., Bookman 2000)** — livro completo, caps. 1–38 — e a **lista de entregáveis da disciplina** (Níveis C1–C4, doc. IEEE 830/EOR, doc. de arquitetura ISO/IEC/IEEE 42010 simplificado).
> Objetivo: definir **todos** os artefatos a produzir até o fim do processo, com a fonte no livro e o status atual.

## ⚠️ Avisos de mapeamento

- **Contrato de operação:** a disciplina cita *"Capítulo 11 — Larman"* (isso é a **3ª edição**). Na edição que temos (**1ª ed.**), Contratos é o **Capítulo 14**. Mapeamos pelo **cap. 14**.
- **Níveis C1–C4 = modelo C4 (Simon Brown):** Contexto / Contêiner / Componente / Código. É um framework de arquitetura **sobreposto** ao UML, **não** vem do Larman.
- **Externos ao Larman** (precisam de outra referência): BPMN/Diagramas de Atividade, IEEE 830, ISO/IEC/IEEE 42010, MER (Larman usa Modelo Conceitual ≈ equivalente), Matrizes de Rastreabilidade, Entrevistas/Questionários, Síntese de sistema análogo, Esquema **físico** de Banco de Dados.

---

## A. Mapa completo do livro (Larman 1ª ed.) → artefato

| Parte / Cap. | Título | Fase | Artefato principal |
|---|---|---|---|
| **I** 1 | Análise e Projeto OO | — | (conceitual) |
| I 2 | Introdução a um Processo de Desenvolvimento | — | Fases: Planejar e Elaborar → Construir → Instalar |
| I 3 | Definindo Modelos e Artefatos | — | Modelo de Análise / de Projeto; dependências (Fig. 3.2) |
| **II** 4 | Estudo de Caso: Ponto-de-Vendas | Planejar/Elaborar | (contexto) |
| II **5** | **Compreendendo Requisitos** | Planejar/Elaborar | **Especificação de Requisitos (Funções + Atributos)** ✅ |
| II **6** | **Casos de Uso: Descrevendo Processos** | Planejar/Elaborar | **Diagrama de Casos de Uso + Casos de Uso (alto nível e expandido)** |
| II 7 | Ordenando e Escalonando Casos de Uso | Planejar/Elaborar | Priorização/ranking dos casos de uso |
| II **8** | **Começando um Ciclo de Desenvolvimento** | Planejar/Elaborar | **Plano de Iteração do Ciclo 1** ✅ [14](14-plano-iteracao-ciclo1.md) |
| **III** 9 | Construindo um Modelo Conceitual | Analisar (1) | **Modelo Conceitual (base do MER / classes c/ atributos)** |
| III 10 | Modelo Conceitual — Associações | Analisar (1) | Associações |
| III **11** | **Modelo Conceitual — Atributos** | Analisar (1) | **Atributos (base do Dicionário de Dados)** |
| III **12** | **Registrando Termos no Glossário** | Analisar (1) | **Glossário / Dicionário de Dados** ✅ (iniciado) |
| III **13** | **Comportamento do Sistema — Diagramas de Sequência do Sistema** | Analisar (1) | **DSeq do Sistema (SSD)** |
| III **14** | **Comportamento do Sistema — Contratos** | Analisar (1) | **Contratos de Operação** _(3ª ed. = cap. 11)_ |
| **IV** 15 | Da Análise para o Projeto | Projetar (1) | Transição |
| IV **16** | **Descrevendo Casos de Uso Reais** | Projetar (1) | **Casos de uso reais (telas/protótipos concretos)** |
| IV **17** | **Diagramas de Colaboração** | Projetar (1) | **Diagramas de Interação (colaboração/sequência entre objetos)** |
| IV 18 | GRASP: Padrões de Responsabilidade | Projetar (1) | Atribuição de responsabilidades |
| IV 19 | Projetando uma Solução com Objetos e Padrões | Projetar (1) | Projeto detalhado |
| IV 20 | Determinando a Visibilidade | Projetar (1) | Visibilidade entre objetos |
| IV **21** | **Diagramas de Classes de Projeto** | Projetar (1) | **Diagrama de Classes de Projeto (por componente)** |
| IV **22** | **Questões no Projeto de Sistemas** | Projetar (1) | **Arquitetura em camadas, Diagrama de Implantação UML, Pacotes, Partições** |
| **V** 23 | Mapeando Projetos para o Código | Construir (1) | Mapeamento classes → código |
| V 24 | A Solução Programada (Java) | Construir (1) | Implementação |
| **VI** 25 | Escolhendo Requisitos do Ciclo 2 | Analisar (2) | (iteração 2) |
| VI 26 | Relacionando Múltiplos Casos de Uso | Analisar (2) | Relações «include»/«extend»/generalização |
| VI 27 | Estendendo o Modelo Conceitual | Analisar (2) | — |
| VI 28 | Generalização | Analisar (2) | Generalização/herança |
| VI **29** | **Pacotes (Packages): Organizando os Elementos** | Analisar (2) | **Diagrama de Pacotes** |
| VI 30–31 | Polindo / Resumo do Modelo Conceitual | Analisar (2) | — |
| VI 32 | Comportamento do Sistema (ciclo 2) | Analisar (2) | — |
| VI **33** | **Modelando o Comportamento com Diagramas de Estado** | Analisar (2) | **Diagrama de Estados** |
| **VII** 34 | GRASP: Mais Padrões | Projetar (2) | — |
| VII 35 | Projetando com Padrões (GoF) | Projetar (2) | Padrões de projeto |
| **VIII** **36** | **Outras Notações UML** | — | **Diagrama de Componentes e outras notações** |
| VIII 37 | Tópicos no Processo | — | — |
| VIII **38** | **Frameworks, Padrões e Persistência** | — | **Mapeamento objeto → BD (persistência)** |

---

## B. Modelo C4 ↔ disciplina ↔ UML/Larman

| Nível | Modelo C4 | A disciplina pede | Cobertura no Larman |
|---|---|---|---|
| **C1** | Contexto | Diagrama de **Implantação** (relações externas) + Casos de Uso + Atividades/BPMN | Implantação: **cap. 22**; Casos de Uso: **cap. 6**; Atividades/BPMN: **externo** |
| **C2** | Contêiner | Diagrama de **Pacotes** + descrição de casos de uso completos + protótipos | Pacotes: **cap. 22 e 29**; Casos de uso: **cap. 6**; Protótipos: cap. 16 (telas concretas) |
| **C3** | Componente | Diagrama de **Componentes** por pacote + DSeq entre componentes + MER + Dicionário | Componentes: **cap. 36** (+ modelo C4); DSeq: **cap. 13/17**; MER: **cap. 9–11**; Dicionário: **cap. 11–12** |
| **C4** | Código | **Classes** por componente + esquema de BD + DSeq por operação + **Contrato de operação** | Classes: **cap. 21**; DSeq: **cap. 17**; Contrato: **cap. 14**; Esquema BD: cap. 38 (persistência) + **externo (físico)** |

---

## C. Lista mestra de artefatos (entrega final)

Legenda de status: ✅ feito · 🟡 base pronta (reformatar) · 🔲 a fazer · ⚠️ externo ao Larman

### Documento 1 — Especificação de Requisitos (IEEE 830 ou EOR)

| # | Artefato | Fonte | Status |
|---|---|---|---|
| 1.1 | Lista de Requisitos Funcionais e Não Funcionais | Larman cap. 5 → [06 §3.2.1 (RF) e §3.5 (RNF)](06-especificacao-requisitos-ieee830.md) | ✅ |
| 1.2 | Diagrama de Casos de Uso | Larman cap. 6 → [06 §3.2.2](06-especificacao-requisitos-ieee830.md) (visão geral + P1–P5, PNGs em `diagramas/`) | ✅ |
| 1.3 | Todos os casos de uso no **formato completo** (expandido) | Larman cap. 6 → [06 §3.2.3](06-especificacao-requisitos-ieee830.md) (UC01–UC23) _(cap. 16 acrescenta os "reais")_ | ✅ |
| 1.4 | Protótipo de **todas as telas** + explicação + conexão c/ caso de uso | Larman cap. 16 → [15](15-casos-de-uso-reais.md) (12 telas, *widgets* por letra; visual no design system) | ✅ (Ciclo 1) |
| 1.5 | Modelo Entidade-Relacionamento (MER) | Larman cap. 9–11 → [10](10-modelo-conceitual.md) + [11](11-mer-dicionario-dados.md) | ✅ (Ciclo 1) |
| 1.6 | Matriz de Rastreabilidade **Horizontal** | ⚠️ externo (requisito↔CdU↔tela↔classe) | 🔲 |
| 1.7a | Anexo — Entrevistas | Não se aplica — requisitos elicitados em conversa, documentados como RF/RNF (nota em [08](08-analise-sistema-analogo.md)) | ❌ |
| 1.7b | Anexo — Questionários | Não se aplica (idem 1.7a) | ❌ |
| 1.7c | Anexo — Síntese e análise do sistema análogo | [08-analise-sistema-analogo.md](08-analise-sistema-analogo.md) — Bigdim + correlatos | ✅ |
| 1.7d | Anexo — Dicionário de Dados do MER | Larman cap. 11–12 → [11 §3](11-mer-dicionario-dados.md) + [02 §Tipos](02-glossario.md) | ✅ (Ciclo 1) |

### Documento 2 — Especificação de Arquitetura (ISO 42010 simplificado)

| # | Artefato | Fonte | Status |
|---|---|---|---|
| 2.1 | Introdução (propósito + estrutura do documento) | ⚠️ externo (42010) | 🔲 |
| 2.2 | Stakeholders e seus interesses | Base: Relatório de Investigação Preliminar (Grupos Afetados / Equipes de Ligação) ✅ | 🟡 |
| 2.3 | Principais RNF atendidos + como tratados na arquitetura | Base: Atributos do sistema ✅ | 🟡 |
| **2.4 Nível C1** | Explicação geral + **Diagrama de Implantação** (relações externas) + racional | Larman cap. 22 → [18 §8](18-arquitetura-camadas-implantacao.md) (implantação atual e alvo, sistemas externos) | 🟡 |
| 2.4b | _(C1)_ Diagrama de **Atividades / BPMN** por processo de negócio | ⚠️ externo (BPMN) | 🔲 |
| **2.5 Nível C2** | Explicação geral + **Diagrama de Pacotes** + racional | Larman cap. 22 e 29 → [18 §2–§4](18-arquitetura-camadas-implantacao.md) (camadas, módulos, estrutura de módulo) | 🟡 |
| **2.6 Nível C3** | Explicação geral + **Diagrama de Componentes por pacote** | Larman cap. 36 + modelo C4 | 🔲 |
| 2.6b | _(C3)_ **DSeq** com mensagens entre componentes | Larman cap. 13/17 — **DSS (cap. 13) prontos**: [12](12-diagramas-sequencia-sistema.md); entre componentes (cap. 17) a fazer | 🟡 |
| **2.7 Nível C4** | Explicação geral + **Esquema Operacional de BD** (tabelas, tipos, tamanhos) | ⚠️ físico (deriva do MER); cap. 38 → [19](19-esquema-fisico-banco.md) + [SQL executável](../apps/api/migracoes/0001-esquema-ciclo1.sql), validado em PostgreSQL 18 | ✅ (Ciclo 1) |
| 2.7b | _(C4)_ **Diagrama de Classes** para cada componente | Larman caps. 20–21 → [17](17-classes-de-projeto.md): 6 diagramas, um por serviço | ✅ (Ciclo 1) |
| 2.7c | _(C4)_ **Diagrama de Sequência por operação** — 2 exemplos | Larman cap. 17 → [16](16-diagramas-colaboracao.md): 26 diagramas de **colaboração**, forma equivalente à de sequência (§17.3) | ✅ (Ciclo 1) |
| 2.7d | _(C4)_ **Contrato de operação** — 1 exemplo | Larman **cap. 14** — **7 contratos prontos**: [13](13-contratos-operacao.md) | ✅ |

### Anexo final

| # | Artefato | Fonte | Status |
|---|---|---|---|
| 3.1 | Matriz de Rastreabilidade **Vertical** | ⚠️ externo | 🔲 |

---

## D. Ordem de produção sugerida (dependências)

1. **Coleta** → entrevistas, questionários, sistema análogo (anexos 1.7a–c). _[externo]_
2. **Requisitos** → RF/RNF (1.1) a partir das Funções/Atributos já classificadas. ✅→🟡
3. **Casos de Uso** → diagrama (1.2) + descrições completas (1.3). _[cap. 6–7]_
4. **Protótipos de tela** por caso de uso (1.4). _[cap. 16]_
5. **BPMN / Atividades** por processo de negócio (2.4b). _[externo]_
6. **Modelo Conceitual → MER (1.5) + Dicionário de Dados (1.7d).** _[cap. 9–12]_
7. **SSD (2.6b) + Contratos (2.7d).** _[cap. 13–14]_
8. **Arquitetura C1→C4:** Implantação (2.4) → Pacotes (2.5) → Componentes + DSeq (2.6) → Classes de Projeto (2.7b) + Esquema de BD (2.7) + Sequência por operação (2.7c). _[cap. 22 → 29 → 36 → 21 → 14/17]_
9. **Matrizes de Rastreabilidade** horizontal (1.6) e vertical (3.1).
10. **Montagem** dos documentos IEEE 830 e 42010 + link no GitHub.

> **Próximo passo:** ver **Posição atual** na seção F.

## E. Já entregue (pacote caps. 1–5)

- [01-especificacao-requisitos.md](01-especificacao-requisitos.md) — base de **1.1**, **2.2**, **2.3**
- [02-glossario.md](02-glossario.md) — base de **1.7d** (Dicionário de Dados)
- [03-relatorio-investigacao-preliminar.md](03-relatorio-investigacao-preliminar.md) — base de **2.2** (stakeholders) e dos anexos de coleta

---

## F. Roadmap em Fases (Larman × Nível C4 × Pesquisa)

| Fase | Larman (caps.) | Produz | Nível C4 | Pesquisa de distribuídos |
|---|---|---|---|---|
| **0 · Requisitos** ✅ | 1–5 | SRS IEEE 830, glossário, relatório | — | não |
| **1 · Análise** | 6–14 | Casos de uso, **MER**+dicionário, SSD, contratos | base de C3 | quase nada (OO/UML) |
| **2 · Projeto OO** | 15–21 | Casos reais/protótipos, GRASP, **classes de projeto** | **C4** (o "dentro OO" de cada módulo) | pontual |
| **3 · Arquitetura** | **22, 29, 36, 38** | **Implantação (C1)**, **Pacotes→Contêineres (C2)**, **Componentes (C3)**, esquema de BD | **C1·C2·C3** | **sim — aqui é o forte** |
| **4 · Montagem** | — | Docs IEEE 830 + 42010, matrizes | consolida C1–C4 | sim (§3 do 42010) |

**Decisões e marcos:**
- A **arquitetura de contêineres (C2)** vive na **Fase 3** (Larman cap. 22 implantação/pacotes + cap. 29 pacotes); não é "depois do Larman" — é o **terço final** do livro.
- **Decisão arquitetural:** sistema **distribuído por serviços**, cada serviço **internamente OO** (o método do Larman aplica-se por serviço). OO é **intra-serviço**; integração **entre** serviços é por **API/eventos (EDA)** — objetos não atravessam a rede.
  - **Refinamento físico (16/11/2026):** os serviços são **lógicos**. No Ciclo 1 rodam como **monólito modular** (um processo, 6 módulos isolados, um schema e um usuário de banco por módulo, conversa só por Fachada e eventos). A implantação distribuída é o **alvo**, com regras de fronteira que mantêm a migração barata ([18 §1 e §3.2](18-arquitetura-camadas-implantacao.md)).
  - **Stack (15/11/2026):** TypeScript ponta a ponta: NestJS, React PWA, PostgreSQL, WebSocket ([18 DA-01](18-arquitetura-camadas-implantacao.md)).
- **Objetivo do produto (12/11/2026):** o Comanda é tratado como **produto comercial**, não só entregável acadêmico. O fluxo do Larman é seguido quando ajuda; quando atrasa, prevalece o caminho mais eficiente.
- **Paridade com a Bigdim (12/11/2026):** requisitos da Bigdim incorporados (RF-42 a RF-68 em fases MVP/2/3; funções R14–R16), incluindo **Pix manual com comprovante**. Ver [06 §3.2.1.1](06-especificacao-requisitos-ieee830.md) e [08 §3.1](08-analise-sistema-analogo.md).
- **Fronteira de serviço:** agrupar por *bounded context* (os 10 módulos do §4 dos requisitos), nunca "1 serviço por caso de uso".
- **Pesquisa de sistemas distribuídos:** concentrada na Fase 3 e na §3 do 42010 — fontes em [07-referencias-pesquisa.md](07-referencias-pesquisa.md).
- **Posição atual (16/11/2026):** Fase Analisar (1) concluída (caps. 1–14). Fase **Projetar (1)** com **caps. 15–17 e 20–22 feitos**: casos de uso reais e telas [15], diagramas de colaboração [16], visibilidade e classes de projeto [17], arquitetura em camadas, pacotes e disposição física [18], esquema físico do banco [19] (atividade 6, cap. 38). **Fase Projetar (1) concluída.** Fase **Construir (1)** iniciada: caps. 23–24 com a camada de domínio dos 6 módulos programada e testada (65 testes) [20]. Construção em rodadas de ponta a ponta (decisão de 17/11): **rodada 1, cardápio, rodando no Docker** (loja LJ-01 e painel PN-01, [20 §8]); **rodada 2, pedido** (LJ-02 a LJ-04, módulos Pedidos e Pagamentos, horário da loja, [20 §9], 18/11/2026). **Rodada 3 feita em 19/11/2026:** Pix com webhook e distribuidor de eventos ([20](20-construcao-dominio.md) §10); falta o teste no sandbox do Mercado Pago, que depende das credenciais. Cardápio com busca, etiquetas, promoções e combos (RF-81 a RF-83) feito em 20/11 ([20](20-construcao-dominio.md) §11 a §13). **Rodada 4 feita em 20 e 24/11:** cozinha por fases com tempo real e fila do balcão com retirada (§14 e §15). **Lançamento manual (UC06) feito em 25/11:** tela PN-07, Pix já pago na chave da loja e cartão na entrega (RF-42, RF-84), com TDD e teste de regressão para todo erro (§16). **Rodada 5, parte 1, feita em 25/11:** entrega pelo WhatsApp com envio agrupado, entregadores guardados, página do entregador e insucesso de volta à fila (§17); Playwright para os testes de navegador. **Rodada 5, parte 2, feita em 25/11:** ponto de entrega na sacola e no balcão, rota no Maps e no Waze (RF-78 a RF-80, §18). **Rodada 6, parte 1, feita em 25/11:** login da equipe (Gestor e Balcão), sessões no servidor e tablets da cozinha por código (§19). **Rodada 6, parte 2, feita em 25/11:** console do provedor com app autenticador, cadastro de loja e gestor (UC20), senha nova do gestor e suspensão (UC22) (§20). **UC10 feito em 26/11:** configurações da loja pelo gestor (PN-09): horário por dia, pedido mínimo, preparo, bairros com taxa e tempo, e a pausa que acaba sozinha (§21). **Antes do piloto, parte 1, feita em 27/11:** o Pix que expira cancela o pedido, a conferência periódica pega o aviso perdido e o Pix com outro valor espera o gestor (§22). **Parte 2, feita em 27/11:** limite de tentativas por endereço, aba Testes só no local e o link do pedido que esconde os dados ao terminar (§23). **Parte 3, feita em 27/11:** mensagens com falha no console e o site instalável, que abre sem internet com o aviso (§24). **Parte 4, feita em 27/11:** a tela de editar o cardápio (PN-02), com fotos guardadas no servidor (§25). **Parte 5, feita em 27/11:** a implantação preparada e testada, com o roteiro do servidor no [21](21-implantacao-do-piloto.md) (§26). **MVP do piloto, feito em 27 e 28/11:** cancelar pedido (UC08), com estorno ou compensação, e o fechamento do dia com o acerto dos entregadores (RF-52) (§27). **Terminar localmente, decidido em 01/12:** antes de subir o piloto, terminar o produto no ambiente local, registrando as escolhas para o dono do produto revisar. **Parte 1, feita em 01/12:** mudar a ordem na cozinha e o tempo prometido (RF-71, RF-72) (§28). **Parte 2, feita em 01/12:** o registro de quem fez o quê, com a tela PN-11 do gestor (RF-74) (§29). **Parte 3, feita em 01 e 02/12:** a impressão automática da comanda pelo Chrome do balcão (RF-46) (§30). **Parte 4, feita em 02/12:** tirar item e categoria do cardápio sem apagar o histórico (RF-02) (§31). **Próximo:** a revisão das escolhas "(a revisar)" de §28 a §31 pelo dono do produto e, depois, contratar o servidor e o domínio e subir o piloto.
- **GRASP adiado (14/11/2026):** os caps. 18–19 não são aplicados agora. As responsabilidades dos diagramas de colaboração seguem regras simples registradas em [16 §1](16-diagramas-colaboracao.md).
- **Fronteiras de serviço do Ciclo 1 (14/11/2026):** Plataforma, Cardápio, Pedidos, Pagamentos, Cozinha e Entregas, com os eventos entre eles ([16 §3](16-diagramas-colaboracao.md)). É o refinamento da arquitetura que o livro põe em paralelo com os diagramas de interação; a tecnologia continua aberta até o cap. 22.
- **Auditoria de cobertura (feita ao fechar a análise):** o **cap. 8** não tinha artefato — o escopo do Ciclo 1 vinha sendo carregado informalmente pelo §4 do [09](09-ranqueamento-escalonamento.md). Fechado pelo [14](14-plano-iteracao-ciclo1.md), que também aplica o **§7.5.1** (versões dos casos de uso) que não havia sido aplicado. **Regra daqui em diante:** o plano de iteração de um ciclo é escrito **antes** da sua fase Analisar.
