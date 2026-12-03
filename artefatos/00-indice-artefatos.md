# Artefatos — Comanda / Forneria Guadalupe

> Referência metodológica: **Craig Larman, _Utilizando UML e Padrões_ (1ª edição, Bookman, 2000)**.
> Fase atual do processo: **Construir (1) em andamento**. Projetar (1) concluída (caps. 15–17, 20–22 e esquema físico do cap. 38); GRASP (caps. 18–19) adiado. Caps. 23–24: camada de domínio programada e testada ([20](20-construcao-dominio.md)).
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
| 15 | **Casos de Uso Reais — Ciclo 1** (transição análise→projeto, 12 telas com *widgets* por letra, inventário de telas) | [15-casos-de-uso-reais.md](15-casos-de-uso-reais.md) | Larman caps. 15–16 |
| 16 | **Diagramas de Colaboração — Ciclo 1** (26 diagramas, serviços, eventos, verificação dos contratos) | [16-diagramas-colaboracao.md](16-diagramas-colaboracao.md) | Larman cap. 17 |
| 17 | **Visibilidade e Classes de Projeto — Ciclo 1** (visibilidade de cada ligação, 6 diagramas de classes, um por serviço) | [17-classes-de-projeto.md](17-classes-de-projeto.md) | Larman caps. 20–21 |
| 18 | **Arquitetura: Camadas, Pacotes e Disposição Física** (decisões de stack e de implantação, camadas, módulos, regras de fronteira, implantação atual e alvo) | [18-arquitetura-camadas-implantacao.md](18-arquitetura-camadas-implantacao.md) | Larman cap. 22 |
| 19 | **Esquema Físico do Banco** (PostgreSQL 18, schema por módulo, UUID, RLS por tenant, outbox/inbox; SQL executável e testado) | [19-esquema-fisico-banco.md](19-esquema-fisico-banco.md) · [migracoes/](../apps/api/migracoes/) | Larman cap. 38 (atividade 6 da fase Projetar) |
| 20 | **Construção — Mapeamento para Código e Camada de Domínio** (decisões da construção, mudanças no projeto, rodadas 1 a 6, lançamento manual, console, configurações da loja, o bloco antes do piloto, cancelar pedido e o fechamento do dia; 315 testes de unidade, 56 de integração, 64 do web e 32 de navegador) | [20-construcao-dominio.md](20-construcao-dominio.md) · [código](../apps/api/src/) | Larman caps. 23–24 |
| 21 | **Implantação do Piloto** (roteiro do servidor: escolhas, preparo, primeira subida, HTTPS sob demanda, backup cifrado e conferência, atualização) | [21-implantacao-do-piloto.md](21-implantacao-do-piloto.md) · [docker-compose.producao.yml](../docker-compose.producao.yml) · [scripts/](../scripts/) | Operação (fora do Larman) |

Fonte dos requisitos brutos: [../requisitos_forneria_guadalupe.md](../requisitos_forneria_guadalupe.md).

## 4. Artefatos adiados (próximas fases)

| Artefato | Capítulo | Observação |
|---|---|---|
| GRASP: revisão das responsabilidades | Caps. 18–19 | Adiado por decisão de 14/11/2026. |
| Componentes (C3) e montagem do documento 42010 | Caps. 29, 36 | Fase 3 do [plano](04-plano-de-artefatos.md); a base de C1 e C2 já está no [18](18-arquitetura-camadas-implantacao.md). |
| Orçamento / Cronograma | (gestão) | Fora do escopo técnico. |

> **Posição:** Fase **Analisar (1) concluída** (caps. 1–14). Fase **Projetar (1)** com caps. 15–17 e 20–22 feitos ([15](15-casos-de-uso-reais.md), [16](16-diagramas-colaboracao.md), [17](17-classes-de-projeto.md), [18](18-arquitetura-camadas-implantacao.md)). GRASP (caps. 18–19) adiado. Stack: TypeScript; implantação: monólito modular. Esquema físico pronto e testado ([19](19-esquema-fisico-banco.md)). Fase **Construir (1)** em rodadas, um caso de uso de ponta a ponta por vez ([20 §7](20-construcao-dominio.md)): rodadas 1 a 4 prontas (cardápio com busca, etiquetas, promoções e combos; pedido; Pix; cozinha por fases e fila do balcão) o **lançamento manual** (UC06) a **entrega pelo WhatsApp**, o **ponto de entrega** (rodada 5) o **login da equipe e dos tablets** e o **console do provedor** (rodada 6), em 25/11/2026, e as **configurações da loja** (UC10, [20 §21](20-construcao-dominio.md)), em 26/11/2026. **Antes do piloto** (pedido do dono do produto em 26/11/2026): parte 1, o Pix que expira, o aviso perdido e o Pix com outro valor ([20 §22](20-construcao-dominio.md)), e parte 2, o limite de tentativas por endereço, a aba Testes e o link do pedido que esconde os dados ([20 §23](20-construcao-dominio.md)), parte 3, mensagens com falha no console e o site instalável ([20 §24](20-construcao-dominio.md)), parte 4, a tela de editar o cardápio com fotos ([20 §25](20-construcao-dominio.md)), e parte 5, a implantação preparada e testada ([20 §26](20-construcao-dominio.md), roteiro no [21](21-implantacao-do-piloto.md)), em 27/11/2026. Depois, o MVP que faltava para o piloto: cancelar pedido (UC08) e o fechamento do dia com o acerto dos entregadores (RF-52) ([20 §27](20-construcao-dominio.md)), em 27 e 28/11/2026. Em 01/12/2026, o dono do produto pediu para terminar tudo localmente antes do piloto: mudar a ordem na cozinha e o tempo prometido (RF-71, RF-72, [20 §28](20-construcao-dominio.md)) o registro de quem fez o quê (RF-74, [20 §29](20-construcao-dominio.md)) a impressão automática da comanda (RF-46, [20 §30](20-construcao-dominio.md)) e tirar item e categoria do cardápio sem apagar o histórico (RF-02, [20 §31](20-construcao-dominio.md)); a lista do que falta está em [20 §31.7](20-construcao-dominio.md). Depois: contratar o servidor e o domínio.
>
> A numeração dos artefatos segue a **ordem de produção**, não a dos capítulos: por isso o artefato 14 (cap. 8) vem depois do 13 (cap. 14).
