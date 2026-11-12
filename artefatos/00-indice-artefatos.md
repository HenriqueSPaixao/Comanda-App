# Artefatos — Comanda / Forneria Guadalupe

> Referência metodológica: **Craig Larman, _Utilizando UML e Padrões_ (1ª edição, Bookman, 2000)**.
> Fase atual do processo: **Analisar (1) concluída** (caps. 1–14; falta apenas o cap. 15, que é a transição para Projetar).
>
> 📌 **Plano de todo o processo** (todos os artefatos até o fim + entregáveis C1–C4 / IEEE 830 / ISO 42010): [04-plano-de-artefatos.md](04-plano-de-artefatos.md).

## 1. Onde estamos no método

O livro organiza o desenvolvimento em fases **Planejar e Elaborar → Construir → Instalar**. Estamos na primeira. Os capítulos que sustentam este pacote:

| Cap. | Título | Contribuição |
|---|---|---|
| 1 | Análise e Projeto Orientados a Objetos | Distingue análise (investigar o problema) de projeto (solução lógica). |
| 2 | Introdução a um Processo de Desenvolvimento | Desenvolvimento iterativo e incremental. |
| 3 | Definindo Modelos e Artefatos | Modelos de Análise e de Projeto; **dependências entre artefatos** (Fig. 3.2). |
| 4 | Estudo de Caso: Ponto-de-Vendas | Camadas: Apresentação / Lógica da Aplicação / Armazenamento. |
| 5 | **Compreendendo Requisitos** | **Esquema de classificação usado neste pacote.** |

## 2. Esquema de classificação (Cap. 5)

**Funções do sistema** (§5.6) — passam no teste *"O sistema deveria fazer ⟨X⟩"*. Categorias:

| Categoria | Significado |
|---|---|
| **Evidente** | Deve executar **e** o usuário sabe que executa. |
| **Oculta** | Deve executar mas **não é visível** ao usuário (serviços técnicos: persistência, comunicação entre sistemas). Larman alerta: *frequentemente esquecidas na coleta de requisitos*. |
| **Enfeite** (frill) | **Opcional**; não afeta significativamente custo ou outras funções. |

**Atributos do sistema** (§5.7) — qualidades **não-funcionais**. Cada um tem **detalhe**, possível **restrição de limites** e é marcado **obrigatório** vs. **desejado** (§5.7.1).

## 3. Artefatos deste pacote (produzidos agora)

Conforme **Figura 3.2** (Cap. 3) e **§5.2 / §5.8** (Cap. 5):

| # | Artefato | Arquivo | Origem no livro |
|---|---|---|---|
| 1 | Especificação de Requisitos (Visão geral, Clientes, Objetivos, Funções, Atributos) | [01-especificacao-requisitos.md](01-especificacao-requisitos.md) | §5.2–§5.7 |
| 2 | Glossário | [02-glossario.md](02-glossario.md) | §5.8 |
| 3 | Relatório de Investigação Preliminar (Hipóteses, Riscos, Dependências, Grupos Afetados, Equipes de Ligação) | [03-relatorio-investigacao-preliminar.md](03-relatorio-investigacao-preliminar.md) | §5.8 |
| 4 | **Plano Mestre de Artefatos** (todo o processo: C1–C4, IEEE 830/EOR, ISO 42010) | [04-plano-de-artefatos.md](04-plano-de-artefatos.md) | Livro completo + disciplina |
| 5 | **Referência IEEE 830 / ISO 42010** (conceitos + esqueletos de documento) | [05-referencia-ieee830-42010.md](05-referencia-ieee830-42010.md) | Normas (externo ao Larman) |
| 6 | **SRS IEEE 830** (Documento 1: RF/RNF + casos de uso completos) | [06-especificacao-requisitos-ieee830.md](06-especificacao-requisitos-ieee830.md) | IEEE 830 + Larman cap. 6 |
| 7 | **Referências de Pesquisa** (normas, C4, sistemas distribuídos, roadmap.sh) | [07-referencias-pesquisa.md](07-referencias-pesquisa.md) | Bibliografia |
| 8 | **Análise de Sistema Análogo** (Bigdim + correlatos) | [08-analise-sistema-analogo.md](08-analise-sistema-analogo.md) | Anexo 1.7c |
| 9 | **Ranqueamento e Escalonamento** dos casos de uso (Ciclos 1–3) | [09-ranqueamento-escalonamento.md](09-ranqueamento-escalonamento.md) | Larman cap. 7 |
| 10 | **Modelo Conceitual — Ciclo 1** (conceitos, associações, atributos + diagrama) | [10-modelo-conceitual.md](10-modelo-conceitual.md) | Larman caps. 9–11 |
| 11 | **MER (Chen) + Modelo Lógico + Dicionário de Dados** (Ciclo 1) | [11-mer-dicionario-dados.md](11-mer-dicionario-dados.md) | Deriva dos caps. 9–11 (itens 1.5/1.7d) |
| 12 | **Diagramas de Sequência do Sistema (DSS)** + operações do sistema | [12-diagramas-sequencia-sistema.md](12-diagramas-sequencia-sistema.md) | Larman cap. 13 |
| 13 | **Contratos de Operação** (CO-01…CO-07) | [13-contratos-operacao.md](13-contratos-operacao.md) | Larman cap. 14 |
| 14 | **Plano de Iteração — Ciclo 1** (escopo congelado, versões dos CdU, simplificações/objetivos/hipóteses) | [14-plano-iteracao-ciclo1.md](14-plano-iteracao-ciclo1.md) | Larman cap. 8 (+ §7.5.1/§7.6) |

Fonte dos requisitos brutos: [../requisitos_forneria_guadalupe.md](../requisitos_forneria_guadalupe.md).

## 4. Artefatos adiados (próximas fases)

| Artefato | Capítulo | Observação |
|---|---|---|
| Casos de uso reais + protótipos de telas | Cap. 16 | Fase Projetar (1) — próximo passo. |
| Diagramas de Interação (colaboração/sequência de objetos) | Cap. 17 | Realizam os Contratos via GRASP (cap. 18). |
| Diagramas de Classes de Projeto | Cap. 21 | — |
| Arquitetura C1–C4 (Implantação, Pacotes, Componentes, BD físico) | Caps. 22, 29, 36, 38 | Fase 3 do [plano](04-plano-de-artefatos.md). |
| Orçamento / Cronograma | (gestão) | Fora do escopo técnico. |

> **Posição:** Fase **Analisar (1) concluída** (caps. 1–14, escopo Ciclo 1), **sem lacunas de capítulo** — o cap. 8 (Plano de Iteração) foi fechado retroativamente pelo artefato 14. Próxima etapa: **cap. 15–16 (Projetar)**.
>
> A numeração dos artefatos segue a **ordem de produção**, não a dos capítulos: por isso o artefato 14 (cap. 8) vem depois do 13 (cap. 14).
