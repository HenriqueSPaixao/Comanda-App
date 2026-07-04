# Referência rápida — IEEE 830 e ISO/IEC/IEEE 42010 (aplicada à Forneria Guadalupe)

> Colinha de conceitos + esqueleto de documento já orientado ao projeto.
> **Ambos são externos ao Larman** (ver [04-plano-de-artefatos.md](04-plano-de-artefatos.md)). Termos correlatos também no [02-glossario.md](02-glossario.md).

---

## Parte 1 — IEEE 830 (Especificação de Requisitos de Software / SRS)

**O que é:** prática recomendada para escrever a SRS. Peso: **mais formato + um conjunto de critérios de qualidade.**

### As 8 características de um bom SRS (cobradas em banca)
1. **Correto** — reflete necessidades reais.
2. **Não-ambíguo** — uma única interpretação por requisito.
3. **Completo** — cobre todos os casos, inclusive exceções.
4. **Consistente** — sem requisitos que se contradizem.
5. **Priorizado** — por importância e/ou estabilidade.
6. **Verificável** — dá para testar/medir (ex.: "≤ 2 s", não "rápido").
7. **Modificável** — estrutura permite mudar sem efeito cascata.
8. **Rastreável** — cada requisito tem origem e destino → **base das Matrizes de Rastreabilidade**.

### Esqueleto da SRS pré-orientado à Forneria
```
1. Introdução
   1.1 Propósito
   1.2 Escopo .......... (Web/PWA, delivery + retirada; integra WhatsApp/marketplaces)
   1.3 Definições, acrônimos e abreviações → aponta para 02-glossario.md
   1.4 Referências
   1.5 Visão geral do documento
2. Descrição Geral
   2.1 Perspectiva do produto → relações externas (gateway, WhatsApp, mapas, iFood/99)
   2.2 Funções do produto → resumo de R1–R12 (01-especificacao-requisitos.md)
   2.3 Características dos usuários → cliente, atendente, cozinha, entregador, gestão
   2.4 Restrições → LGPD; Web/PWA sem app nativo; não armazenar cartão
   2.5 Hipóteses e dependências → aponta para 03-relatorio-investigacao-preliminar.md
3. Requisitos Específicos
   3.1 Interfaces externas (usuário, hardware, software, comunicação)
   3.2 Requisitos Funcionais (RF) ............ → das Funções R1–R12
   3.3 Requisitos de desempenho ............. → Atributos: latência ≤ 2 s, escalabilidade
   3.4 Restrições de projeto
   3.5 Atributos do software (confiabilidade, disponibilidade, segurança, manutenibilidade)
   3.6 Outros requisitos
```
> Onde entram os demais artefatos da disciplina (regra: "nos espaços pertinentes"): **Diagrama de Casos de Uso** e **descrições completas** → seção 3.2; **Protótipos** → junto dos casos de uso; **MER + Dicionário** → seção 3 / anexos; **Matriz Horizontal** → anexo.

> **Nota de norma:** a IEEE 830-1998 foi **substituída pela ISO/IEC/IEEE 29148** (Engenharia de Requisitos), mas a 830 ainda é aceita academicamente.

---

## Parte 2 — ISO/IEC/IEEE 42010 (Descrição de Arquitetura)

**O que é:** um **modelo conceitual/vocabulário** de descrição de arquitetura — **mais conceito que formato**. Você precisa entender os termos abaixo para justificar o "porquê" dos níveis C1–C4.

### Modelo conceitual (termos essenciais)
| Termo | Significado | Na Forneria |
|---|---|---|
| **Stakeholder** | parte interessada no sistema | proprietários, atendentes, cozinha, entregadores, clientes |
| **Concern** (interesse) | o que importa a um stakeholder | desempenho em pico, segurança/LGPD, disponibilidade offline |
| **Viewpoint** (ponto de vista) | convenção que governa **como** construir uma vista | a "regra" de cada nível C1–C4 |
| **View** (vista) | representação que **responde a concerns** | cada nível **C1–C4** é uma vista |
| **Model kind** | tipo de modelo usado numa vista | diagrama de implantação, de pacotes, de componentes, de classes |
| **Correspondence** | ligação de consistência entre vistas | rastreabilidade entre C1↔C2↔C3↔C4 |
| **Rationale** (racional) | **justificativa** das decisões de arquitetura | os "racionais" pedidos em C1 e C2 |

### A regra central (o que a banca espera ver)
> A arquitetura é descrita por **vistas**; cada vista existe para **endereçar os concerns dos stakeholders**; cada decisão vem acompanhada de **racional**. Os níveis C1→C4 **não** são desenhos soltos — são **vistas justificadas**.

### Esqueleto do documento de arquitetura (simplificação da disciplina) × 42010
```
1. Introdução (propósito + estrutura) ............... → AD overview
2. Stakeholders e seus interesses ................... → stakeholders + concerns
3. RNF atendidos e tratamento na arquitetura ........ → concerns ↔ Atributos do sistema
4. Nível C1 (Contexto):  explicação + Diagrama de Implantação + RACIONAL    → view + rationale
   (+ Diagrama de Casos de Uso; + Atividades/BPMN por processo de negócio)
5. Nível C2 (Contêiner): explicação + Diagrama de Pacotes + RACIONAL         → view + rationale
   (+ casos de uso completos; + protótipos de tela)
6. Nível C3 (Componente): explicação + Componentes por pacote + DSeq          → views + correspondences
   (+ MER/classes c/ atributos; + Dicionário de Dados)
7. Nível C4 (Código): explicação + Esquema de BD + Classes por componente     → views
   + Diagrama de Sequência por operação (2 ex.) + Contrato de operação (1 ex., Larman cap. 14)
8. Anexo: Matriz de Rastreabilidade Vertical ......... → correspondences
```

---

## Como os dois documentos se conectam
- **IEEE 830** descreve **o quê** (requisitos) → **42010** descreve **como** a arquitetura os atende.
- O elo é a **rastreabilidade**: requisito (830) → vista/decisão de arquitetura (42010) → componente/classe.
- Insumos já prontos: **Atributos do sistema** = concerns/RNF; **Relatório de Investigação Preliminar** = stakeholders, hipóteses, riscos, dependências.
