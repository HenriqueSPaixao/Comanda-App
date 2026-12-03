# Casos de Uso Reais — Ciclo 1 (Comanda / Forneria Guadalupe)

> Artefato dos **Capítulos 15 e 16 (Larman, 1ª ed.)**: Da Análise para o Projeto · Descrevendo Casos de Uso Reais. Cobre o item **1.4** (protótipo de telas + conexão com caso de uso) do [Plano de Artefatos](04-plano-de-artefatos.md).
> Um **caso de uso real** "descreve o projeto real ou atual do caso de uso em termos da tecnologia concreta de entrada e saída" (§16.3). Quando há interface gráfica, inclui o diagrama das janelas e a interação com os seus *widgets*. Aqui as janelas são telas Web/PWA. Como na Figura 16.1 do livro, cada *widget* recebe uma letra, e a sequência de eventos cita a letra.
> Escopo: os seis casos de uso do **Ciclo 1**, na **versão 1** definida no [Plano de Iteração §4](14-plano-iteracao-ciclo1.md).

## 1. Da análise para o projeto (cap. 15)

### 1.1 Conclusão da fase Analisar (§15.1)

O livro lista o conjunto mínimo de artefatos de análise. Todos estão prontos para o Ciclo 1:

| Artefato da análise | Questão respondida | Arquivo | Situação |
|---|---|---|:--:|
| Casos de uso | Quais são os processos do domínio? | [06 §3.2.3](06-especificacao-requisitos-ieee830.md) | ✅ |
| Modelo conceitual | Quais são os conceitos e os termos? | [10](10-modelo-conceitual.md) · [11](11-mer-dicionario-dados.md) · [02](02-glossario.md) | ✅ |
| Diagramas de sequência do sistema | Quais são os eventos e as operações do sistema? | [12](12-diagramas-sequencia-sistema.md) | ✅ |
| Contratos | O que fazem as operações do sistema? | [13](13-contratos-operacao.md) | ✅ |

### 1.2 O começo da fase Projetar (§15.2 e figura da p. 168)

O livro divide a fase Projetar de um ciclo em seis atividades. A atividade 3 corre "em paralelo com os diagramas de interação" e "em várias ordens". Por isso as fronteiras de serviço usadas no [artefato 16](16-diagramas-colaboracao.md) já aparecem agora, antes do cap. 22.

| # | Atividade | Onde | Situação |
|---|---|---|:--:|
| 1 | Definir casos de uso reais | este artefato, §4 | ✅ |
| 2 | Definir relatórios, interface e *storyboards* | este artefato, §3 e figuras | ✅ |
| 3 | Refinar a arquitetura do sistema | [16 §3](16-diagramas-colaboracao.md) (fronteiras de serviço); restante no cap. 22 | 🟡 |
| 4 | Definir diagramas de interação | [16](16-diagramas-colaboracao.md) | ✅ |
| 5 | Definir diagramas de classes de projeto | cap. 21 | 🔲 |
| 6 | Definir o esquema do banco de dados | cap. 38 + esquema físico | 🔲 |

## 2. Decisões aplicadas neste artefato

Decisões tomadas antes de desenhar as telas. As três primeiras seguem as recomendações feitas ao dono do produto em 13/11/2026.

1. **Padrão de telas.** A tela é a unidade de projeto. Uma tela pode servir a vários casos de uso e um caso de uso pode usar várias telas. O ID da tela começa pelo app:
   - **LJ** — loja do cliente;
   - **PN** — painel da loja;
   - **KD** — tela da cozinha (KDS);
   - **EN** — página do entregador;
   - **CP** — console do provedor.

   Um fluxo alternativo vira um **estado** da tela, não uma tela nova.
2. **Visual da fila.** A tela da cozinha (KD-01) usa a **opção B, trilho de comandas**. A fila do painel (PN-03) usa a **opção C, lista com detalhe**. A opção A (quadro com colunas por status) divide a fila única em colunas, o que contraria a regra 1 da fila (RF-69).
3. **Escopo da fila no Ciclo 1.** Entram a entrada automática no fim da fila, a ordem de chegada e a sincronização em todas as telas (RF-69, RF-70, RF-73). Ficam para o Ciclo 2 a troca de ordem, o ajuste de tempo e as permissões (RF-71, RF-72, RF-74). Motivo: a regra de escopo congelado do [plano do ciclo §3](14-plano-iteracao-ciclo1.md) manda requisito novo para um ciclo posterior.
4. **Entrega por link (UC17).** O caso real segue o UC17 reescrito em 13/11/2026 e a seção [06 §3.2.1.3](06-especificacao-requisitos-ieee830.md). O entregador não instala nada nem faz login: recebe a entrega no WhatsApp e usa um **link único**. Isso também atende o RF-24, que já previa autenticação "tel+PIN/link". Para o link chegar ao entregador, o caso real embute um **envio mínimo**: o operador digita o nome e o WhatsApp do entregador na hora de enviar. É o mesmo raciocínio da "captura mínima de cliente" do UC01. A atribuição formal (UC12) e o cadastro de entregadores (UC11) continuam no Ciclo 3.
5. **Pagamento no Ciclo 1.** Só **Pix via gateway** e **dinheiro** ([14 §4](14-plano-iteracao-ciclo1.md)). O Pix manual com comprovante (RF-42) fica para uma versão seguinte do UC04.
6. **Tamanhos P/M/G.** As telas mostram o tamanho porque ele faz parte do cardápio real da Forneria. O modelo conceitual do Ciclo 1 ainda não tem tamanho; o ajuste está registrado no §5.
7. **Wireframe aqui, visual no design system.** As figuras são *storyboards* em PlantUML Salt, que o §16.3 aceita como alternativa às janelas detalhadas. O visual final vem dos design systems: **Forneria Guadalupe** nas telas LJ e **Comanda** nas telas PN, KD, EN e CP. O inventário (§3) aponta o componente de cada tela.

> **Dados das figuras.** Sabores, tamanhos e preços das pizzas e bebidas são do cardápio real (componente `TelaCardapio` do design system da Forneria). Clientes, endereços, telefones, números de pedido, taxa e pedido mínimo são fictícios.

## 3. Inventário de telas do Ciclo 1

| Tela | Nome | App | Quem usa | Caso de uso (linhas) | Operações do sistema | Componentes do design system |
|---|---|---|---|---|---|---|
| **CP-01** | Novo contratante | Console | Provedor | UC20 (1–2) | `provisionarTenant` | formulário (a criar) |
| **CP-02** | Acesso inicial | Console | Provedor | UC20 (3–5) | `definirAcessoInicial` | formulário (a criar) |
| **PN-01** | Cardápio | Painel | Operador | UC09 (1–2, 5–6) | `consultarCardapio`, `salvarCategoria`, `marcarEsgotado` | `Botao` |
| **PN-02** | Item do cardápio | Painel | Operador | UC09 (3–4) | `salvarItem` | `Botao`, formulário (a criar) |
| **LJ-01** | Cardápio | Loja | Cliente | UC01 (1–2) | `iniciarPedido`, `consultarCardapio` | `TelaCardapio`: `CabecalhoLoja`, `AbasCategoria`, `TituloSecao`, `CardProduto`, `BarraCarrinho` |
| **LJ-02** | Montar o item | Loja | Cliente | UC01 (3–4) | `adicionarItem` | `GrupoOpcoes`, `SeletorQuantidade`, `Botao` |
| **LJ-03** | Finalizar pedido | Loja | Cliente | UC01 (5–9), UC04 (1) | `removerItem`, `definirEntrega`, `definirPagamento`, `confirmarPedido` | `GrupoOpcoes`, `Botao`, formulário (a criar) |
| **LJ-04** | Pedido confirmado | Loja | Cliente | UC01 (10), UC04 (2–5) | recebe o efeito de `confirmarPagamento` por *push* | `Selo`, `Botao`, bloco Pix (a criar) |
| **KD-01** | Fila de produção | KDS | Cozinha | UC16 | `consultarFilaDeProducao`, `avancarEtapa` | `FilaTrilho`, `TicketPedido`, `Cronometro`, `SeloStatus`, `Botao` (tamanho cozinha) |
| **PN-03** | Fila de pedidos | Painel | Operador | UC16 (consulta, retirada), UC17 (1) | `consultarFilaDeProducao`, `registrarRetirada` | `FilaLista`, `SeloStatus`, `Cronometro` |
| **PN-07** | Novo pedido (lançamento manual) | Painel | Operador | UC06 | `iniciarPedido`, `adicionarItem`, `adicionarCombo`, `buscarCliente`, `definirEntrega`, `definirCanal`, `definirPagamento`, `confirmarPedido` | `Botao`, formulário (a criar) |
| **PN-04** | Enviar ao entregador | Painel | Operador | UC17 (1) | `enviarEntrega` | envio da `FilaLista`, `Botao` |
| **EN-01** | Entrega pelo link | Entregador | Entregador | UC17 (2–6) | `abrirEntrega`, `iniciarEntrega`, `registrarBaixa`, `registrarInsucesso` | `Botao`, `SeloStatus`, página (a criar) |
| **PN-09** | Loja (configurações) | Painel | Gestor; Operador só na pausa | UC10 | `configuracoes`, `definirHorario`, `definirRegras`, `cadastrarBairro`, `alterarBairro`, `definirAtendimento`, `pausar`, `retomar` | `Botao`, `SeloStatus`, formulário (a criar) |

"A criar" marca o que o design system ainda não tem. São os próximos componentes a desenhar.

## 4. Casos de uso reais

Formato do §16.4: cabeçalho, figura das telas e sequência típica dos eventos que cita os *widgets* pela letra. O nome da operação do sistema aparece entre parênteses na resposta do sistema. É ele que liga o caso real aos [DSS](12-diagramas-sequencia-sistema.md), aos [contratos](13-contratos-operacao.md) e aos [diagramas de colaboração](16-diagramas-colaboracao.md).

### 4.1 UC20 — Provisionar Tenant (versão 1)

| | |
|---|---|
| **Caso de uso** | Provisionar Tenant — versão 1 (cadastro, isolamento, domínio e acesso inicial) |
| **Atores** | Provedor (iniciador) |
| **Finalidade** | Cadastrar um contratante e criar a sua instância isolada na plataforma. |
| **Visão geral** | O Provedor preenche os dados do contratante e o endereço de acesso no console, cria o tenant e gera o acesso do gestor da loja. |
| **Tipo** | Primário e real |
| **Referências cruzadas** | RF-36, RF-38, RF-39 · [UC20 expandido](06-especificacao-requisitos-ieee830.md) · telas CP-01, CP-02 · [DSS-UC20](diagramas/DSS-UC20.png) · DC-01, DC-02, DC-03, DC-09 |

![CP-01](diagramas/TELA-CP-01.png) ![CP-02](diagramas/TELA-CP-02.png)

*Widgets* — **CP-01:** A nome do contratante · B CNPJ ou CPF · C nome da loja · D subdomínio (o sufixo `.comanda.app` é fixo) · E botão *Criar tenant* · F mensagem de resultado. **CP-02:** A e-mail do gestor · B botão *Gerar acesso* · C endereço do painel · D senha temporária com botão *Copiar*.

| Ação do ator | Resposta do sistema |
|---|---|
| 1. Este caso de uso começa quando o Provedor abre *Novo contratante* no console (CP-01). | |
| 2. O Provedor digita o nome do contratante em A, o documento em B, o nome da loja em C e o subdomínio em D, e pressiona E. | 3. Valida, cria o tenant com espaço de dados isolado e mostra em F o endereço criado (`provisionarTenant`). Passa para CP-02. |
| 4. O Provedor digita o e-mail do gestor em A e pressiona B. | 5. Cria a conta do gestor e mostra o endereço do painel em C e a senha temporária em D, uma única vez (`definirAcessoInicial`). |
| 6. O Provedor copia a senha em D e a repassa ao contratante fora do sistema. | |

**Sequências alternativas**
- *Linha 3:* subdomínio em uso → F informa que o endereço já existe; nada é criado e o foco volta para D.
- *Linha 3:* documento inválido → F mostra o erro; nada é criado.
- *Depois da linha 5:* configurar a loja (UC10) e a marca (UC21) é do Ciclo 2. No Ciclo 1, zonas, taxas, pedido mínimo e tempo de preparo da Forneria entram por carga inicial.

### 4.2 UC09 — Gerenciar Cardápio (versão 1)

| | |
|---|---|
| **Caso de uso** | Gerenciar Cardápio — versão 1 (categorias, itens, opções e esgotado) |
| **Atores** | Operador (iniciador) |
| **Finalidade** | Manter categorias, itens, preços, opções de customização e disponibilidade do cardápio. |
| **Visão geral** | No painel, o operador cria ou edita categorias e itens e liga ou desliga o "esgotado hoje" de cada item. |
| **Tipo** | Primário e real |
| **Referências cruzadas** | RF-02, RF-03, RF-04 · [UC09 expandido](06-especificacao-requisitos-ieee830.md) · telas PN-01, PN-02 · [DSS-UC09](diagramas/DSS-UC09.png) · DC-04 a DC-07 |

![PN-01](diagramas/TELA-PN-01.png) ![PN-02](diagramas/TELA-PN-02.png)

*Widgets* — **PN-01:** A lista de categorias · B itens da categoria escolhida · C chave *Esgotado hoje* de cada item · D botão *Editar* · E botão *+ Novo item* · F botão *+ Nova categoria*. **PN-02:** A nome · B descrição · C categoria · D faixa de tamanhos (ou o preço, para item sem tamanho) · E foto · F opções admitidas: se pode ser meio a meio, bordas e extras · G mensagem de validação · H *Salvar* · I *Cancelar*. *(Revisado na construção, 16/11: o tamanho vem de uma faixa do catálogo. Em 27/11, com a tela: mudar a categoria leva o item junto, a foto é reduzida no aparelho e enviada ao servidor, e PN-01 ganhou "Nova categoria" e "Renomear categoria"; [20 §25](20-construcao-dominio.md).)*

| Ação do ator | Resposta do sistema |
|---|---|
| 1. Este caso de uso começa quando o Operador abre *Cardápio* no painel. | 2. Mostra as categorias em A e os itens da primeira em B, com preço e a chave C de cada item (`consultarCardapio`). |
| 3. Para criar uma categoria, pressiona F e informa nome e posição. | 4. Valida e grava; a categoria aparece em A (`salvarCategoria`). |
| 5. Para criar ou editar um item, pressiona E ou o D do item. | 6. Abre PN-02, vazio ou preenchido. |
| 7. Preenche de A a F e pressiona H. | 8. Valida e grava; volta para PN-01 com o item em B (`salvarItem`). |
| 9. Para tirar um item do dia, liga a chave C do item. | 10. Marca o item como indisponível. Na loja do cliente ele aparece como "Esgotado hoje", sem botão de adicionar (`marcarEsgotado`). |

**Sequências alternativas**
- *Linhas 4 e 8:* dados inválidos (nome ou preço vazio) → G mostra o erro, nada é salvo e o foco vai para o campo.
- *Linha 7:* o operador pressiona I → descarta as mudanças e volta para PN-01.
- *Linha 10:* desligar C → o item volta para a vitrine (`marcarDisponivel`, mesmo desenho do DC-07).
- *Linha 10:* pedidos já confirmados com o item não mudam, porque o preço está congelado na linha do pedido.
- *Linha 6:* para tirar o item de vez, o operador pressiona *Tirar do cardápio* em PN-02 e confirma → o item some da loja, das promoções e dos combos, sem ser apagado; os pedidos feitos não mudam. Pela categoria, *Tirar a categoria do cardápio* em PN-01 tira a categoria com os itens dela. Em PN-01, *Fora do cardápio* lista o que saiu, com *Pôr de volta*. *(Acrescentado na construção, 02/12/2026, [20 §31](20-construcao-dominio.md).)*

### 4.3 UC01 — Fazer Pedido (versão 1)

| | |
|---|---|
| **Caso de uso** | Fazer Pedido — versão 1 (Web, captura mínima de cliente, taxa por zona) |
| **Atores** | Cliente (iniciador) |
| **Finalidade** | Montar e confirmar um pedido de entrega ou retirada. |
| **Visão geral** | No celular, o cliente navega pelo cardápio, monta os itens, informa entrega e pagamento, vê o resumo e confirma. Recebe o comprovante com número e tempo estimado. |
| **Tipo** | Primário e real |
| **Referências cruzadas** | RF-01, RF-04, RF-05, RF-06, RF-07, RF-11, RF-12, RF-13, RF-22 (parcial) · [UC01 expandido](06-especificacao-requisitos-ieee830.md) · telas LJ-01 a LJ-04 · [DSS-UC01](diagramas/DSS-UC01.png) · DC-04, DC-08, DC-10 a DC-14 |

![LJ-01](diagramas/TELA-LJ-01.png) ![LJ-02](diagramas/TELA-LJ-02.png)

![LJ-03](diagramas/TELA-LJ-03.png) ![LJ-04](diagramas/TELA-LJ-04.png)

*Widgets* — **LJ-01:** A cabeçalho da loja (`CabecalhoLoja`) · B abas de categoria (`AbasCategoria`) · C cartão do produto com botão + (`CardProduto`) · D item esgotado (`CardProduto` esgotado) · E barra do carrinho (`BarraCarrinho`). **LJ-02:** A nome e preço inicial · B tamanho (`GrupoOpcoes`, obrigatório) · C 2º sabor do meio a meio, escolhido entre os itens que admitem meio a meio · D borda (`GrupoOpcoes`) · E observação · F quantidade (`SeletorQuantidade`) · G *Adicionar* com o preço calculado. **LJ-03:** K itens do carrinho com *Remover* · A entrega ou retirada · B nome · C telefone · D endereço · E bairro (só as zonas atendidas) · F forma de pagamento · G troco para · H resumo · I *Confirmar pedido* · J aviso. **LJ-04:** A número e tempo estimado · B QR Pix · C *Copiar código Pix* · D situação do pagamento · E resumo do pedido.

| Ação do ator | Resposta do sistema |
|---|---|
| 1. Este caso de uso começa quando o Cliente abre a loja da Forneria no navegador do celular. | 2. Cria o pedido em montagem (`iniciarPedido`) e mostra LJ-01: a loja em A, as categorias em B e os itens em C com o preço "a partir de" (`consultarCardapio`). |
| 3. Escolhe a categoria em B e toca no item em C. | 4. Abre LJ-02 com o item. |
| 5. Escolhe o tamanho em B e, se quiser, o segundo sabor em C e a borda em D. Escreve a observação em E, ajusta a quantidade em F e toca em G. | 6. Calcula o preço com as regras das opções, adiciona a linha ao pedido e volta para LJ-01 com a quantidade e o total em E (`adicionarItem`). |
| 7. Repete as linhas 3 a 6 para cada item e toca em E. | 8. Abre LJ-03. |
| 9. Escolhe Entrega ou Retirada em A, preenche B e C e, na entrega, o endereço em D e o bairro em E. | 10. Valida a cobertura, calcula a taxa da zona, verifica o pedido mínimo e atualiza H (`definirEntrega`). |
| 11. Escolhe Pix ou Dinheiro em F e, no dinheiro, informa o troco em G. | 12. Mostra em H o subtotal, a taxa, o total e o tempo estimado (`definirPagamento`). |
| 13. Toca em I. | 14. Registra o pedido e abre LJ-04 com o número e o tempo em A (`confirmarPedido`). No Pix, mostra o QR em B, o copia-e-cola em C e "Aguardando pagamento" em D (continua no UC04). |

**Sequências alternativas**
- *Linha 2:* item esgotado → aparece como D, sem botão +.
- *Linha 6:* o item esgotou enquanto o cliente montava → aviso "Este item acabou de esgotar"; nada é adicionado.
- *Linhas 9–13:* o cliente toca em K para tirar um item → o item sai do carrinho e H é recalculado (`removerItem`). *(Acrescentado na construção, 16/11.)*
- *Linha 10:* bairro fora da área → E só oferece os bairros atendidos. A opção "Meu bairro não está na lista" mostra em J que a loja não entrega no endereço e sugere Retirada.
- *Linha 10:* subtotal abaixo do pedido mínimo → J mostra quanto falta e I fica desabilitado.
- *Linha 12:* troco menor que o total → G mostra o erro.
- *Linha 14:* dinheiro → D mostra "Pedido confirmado" e o pedido vai direto para a cozinha (sem aceite manual no Ciclo 1).
- *Linha 14:* falha ao gerar a cobrança Pix → aviso para tentar de novo; o pedido continua em montagem e I volta a ficar ativo.

### 4.4 UC04 — Pagar Pedido (versão 1: Pix via gateway e dinheiro)

| | |
|---|---|
| **Caso de uso** | Pagar Pedido — versão 1 (Pix com confirmação por webhook; dinheiro na entrega) |
| **Atores** | Cliente (iniciador); Gateway de Pagamento |
| **Finalidade** | Receber o pagamento, confirmando-o só pela fonte correta. |
| **Visão geral** | No Pix, o sistema pede a cobrança ao gateway e mostra o QR. O pedido só entra na cozinha quando o webhook do gateway confirma. No dinheiro, o pagamento fica pendente e a baixa acontece na entrega. |
| **Tipo** | Primário e real |
| **Referências cruzadas** | RF-15, RF-16 · [UC04 expandido](06-especificacao-requisitos-ieee830.md) · telas LJ-03 (F, G), LJ-04 · [DSS-UC04](diagramas/DSS-UC04.png) · DC-13, DC-14, DC-15 (2a), DC-16, DC-17, DC-18 |

Telas: LJ-03 e LJ-04, na seção 4.3.

| Ação do ator | Resposta do sistema |
|---|---|
| 1. Este caso de uso começa quando o Cliente escolhe a forma de pagamento em F de LJ-03 (UC01, linha 11). | 2. Guarda a forma no pedido (`definirPagamento`). |
| 3. Confirma o pedido em I de LJ-03. | 4. Pede a cobrança Pix ao gateway e mostra em LJ-04 o QR em B, o copia-e-cola em C e "Aguardando pagamento" em D (`confirmarPedido` → `solicitarCobranca`). |
| 5. Paga no app do banco, lendo B ou colando o código de C. | 6. Ao receber o webhook, confere a transação no gateway e aprova o pagamento (`confirmarPagamento`). |
| | 7. Libera o pedido para a fila da cozinha e troca D por "Pagamento confirmado", sem recarregar a página. |

**Sequências alternativas**
- *Linha 1:* Dinheiro → G pede o troco; o pagamento fica pendente de recebimento e o pedido vai direto para a cozinha. A baixa acontece na entrega (UC17).
- *Linha 6:* webhook repetido → nada muda (idempotência, CO-03).
- *Linha 6:* o webhook não chega → D continua "Aguardando pagamento" e o pedido não entra na fila. A conferência periódica pergunta ao gateway de minuto em minuto e aprova o Pix pago (26/11/2026, [20 §22](20-construcao-dominio.md)).
- *Linha 6:* o Pix vence sem pagamento → o pedido é cancelado sozinho; LJ-04 mostra o selo "Pix expirado", "O Pix expirou" e o botão "Fazer o pedido de novo", que abre LJ-03 com o carrinho novo (`refazerPedido`).
- *Linha 6:* o Pix entra com outro valor → LJ-04 mostra "Pagamento em conferência"; em PN-03 o pedido fica em vermelho, com o valor que entrou, e o gestor toca em "Liberar para a cozinha" depois de conferir no gateway (`liberarPixDivergente`).
- *Regra:* um comprovante enviado pelo cliente nunca aprova um Pix automático.

### 4.5 UC16 — Acompanhar Produção, KDS (versão 1)

| | |
|---|---|
| **Caso de uso** | Acompanhar Produção — versão 1 (fila em tempo real e avanço de etapas) |
| **Atores** | Cozinha (iniciador) |
| **Finalidade** | Mostrar a fila de produção em tempo real e registrar o avanço de cada pedido. |
| **Visão geral** | O tablet da cozinha mostra a fila única em ordem de chegada. A cozinha avança cada pedido de Preparando para No forno e depois para Pronto, com cronômetro e alerta de atraso. |
| **Tipo** | Primário e real |
| **Referências cruzadas** | RF-21, RF-22 (parcial), RF-23 (alerta), RF-69, RF-70, RF-73 · [UC16 expandido](06-especificacao-requisitos-ieee830.md) · telas KD-01, PN-03 · [DSS-UC16](diagramas/DSS-UC16.png) · DC-19, DC-20, DC-21 |

![KD-01](diagramas/TELA-KD-01.png)

*Widgets* — **KD-01:** A barra superior com loja, contador da fila e relógio · B cabeçalho do ticket: posição, número, tipo, hora e cronômetro, com a cor do SLA (`TicketPedido`, `Cronometro`, `SeloStatus`) · C itens e observações · D botão de avanço com o nome da próxima etapa (`Botao` tamanho cozinha) · E faixa dos prontos, com o tempo de espera, até o pedido sair para entrega ou ser retirado.

| Ação do ator | Resposta do sistema |
|---|---|
| 1. Este caso de uso começa quando a Cozinha abre o KDS no tablet. | 2. Mostra a fila em ordem, da esquerda para a direita, com tempos e alertas (`consultarFilaDeProducao`). |
| | 3. Quando um pedido fica apto (Pix confirmado ou dinheiro), coloca-o no fim da fila e atualiza todas as telas abertas em até 2 s. |
| 4. Ao começar um pedido, toca em D, que mostra *Iniciar preparo*. | 5. Registra a etapa Preparando com o horário e troca D para *Levar ao forno* (`avancarEtapa`). |
| 6. Toca em D (*Levar ao forno*). | 7. Fecha Preparando, abre No forno e troca D para *Marcar como pronto* (`avancarEtapa`). |
| 8. Toca em D (*Marcar como pronto*). | 9. Fecha No forno, tira o ticket do trilho e o coloca em E com o tempo de espera (`avancarEtapa`). |
| | 10. Quando o entregador toca em *Saí para entrega* (UC17) ou o balcão marca o pedido como retirado, tira o pedido de E. |

**Sequências alternativas**
- *Linhas 5 e 7:* a etapa passa do tempo previsto → o cabeçalho B fica âmbar perto do limite e vermelho quando atrasa.
- *Linha 2:* KDS fora do ar → comanda impressa, opcional. A impressão automática (RF-46) não estava no Ciclo 1; feita em 01/12/2026 na PN-03: com a impressão ligada, a comanda sai sozinha no balcão quando o pedido entra na fila ([20 §30](20-construcao-dominio.md)).
- *Linha 3:* mudar a posição ou o tempo de um pedido (RF-71, RF-72) → Ciclo 2 (§2, decisão 3). Feito em 01/12/2026 na PN-03 ([20 §28](20-construcao-dominio.md)).
- *Linha 10:* pedido de retirada → o cliente chega ao balcão, o operador escolhe o pedido em B de PN-03 e toca em E *Marcar como retirado*; o pedido passa a Entregue (`registrarRetirada`). No dinheiro, antes de E o operador informa o valor recebido em F, o troco é calculado sozinho e o pagamento passa a Recebido. *(Acrescentado na construção, 16 e 17/11.)*

### 4.6 UC17 — Realizar Entrega (versão 1: link no WhatsApp)

| | |
|---|---|
| **Caso de uso** | Realizar Entrega — versão 1 (envio pelo WhatsApp da loja, página da entrega sem login) |
| **Atores** | Operador (inicia o envio); Entregador (iniciador da entrega) |
| **Finalidade** | Levar o pedido ao cliente, dar baixa no pagamento e atualizar o status. |
| **Visão geral** | Com o pedido pronto, o operador envia a entrega ao WhatsApp do entregador. O entregador abre o link, marca a saída, abre a rota, entrega e registra a baixa (pago online ou dinheiro com troco). |
| **Tipo** | Primário e real |
| **Referências cruzadas** | RF-16, RF-24 (modo link), RF-26 (rota simples), RF-27, RF-28, RF-75, RF-76, RF-77 (modo link) · [UC17 expandido](06-especificacao-requisitos-ieee830.md) · telas PN-03, PN-04, EN-01 · [DSS-UC17](diagramas/DSS-UC17.png) · DC-15 (2c, 2d), DC-18, DC-22 a DC-26 |

![PN-03](diagramas/TELA-PN-03.png) ![PN-04](diagramas/TELA-PN-04.png)

![EN-01](diagramas/TELA-EN-01.png)

*Widgets* — **PN-03:** A filtros · B lista da fila (`FilaLista`) · C detalhe do pedido escolhido · D *Enviar ao entregador*, só para pedido de entrega pronto · E *Marcar como retirado*, só para pedido de retirada pronto · F valor recebido no balcão e troco calculado, só para retirada paga em dinheiro. **PN-04:** A nome do entregador · B WhatsApp do entregador · C mensagem que vai sair · D *Enviar pelo WhatsApp* · E *Cancelar*. **EN-01:** A pedido e cliente · B endereço · C *Abrir rota* · D itens · E o que cobrar e o troco · F *Saí para entrega* · G *Entreguei* · H valor recebido · I troco dado · J *Confirmar entrega* · K *Não consegui entregar* · L motivo · M *Registrar*.

| Ação do ator | Resposta do sistema |
|---|---|
| 1. Este caso de uso começa quando um pedido fica pronto e o Operador o escolhe em B de PN-03 e pressiona D. | 2. Abre PN-04 com a prévia da mensagem em C. |
| 3. O Operador digita o nome do entregador em A e o WhatsApp em B e pressiona D. | 4. Cria a entrega com link único e link de rota e abre o WhatsApp da loja com a mensagem pronta para o número B (`enviarEntrega`). |
| 5. O Operador toca em enviar no WhatsApp. | |
| 6. O Entregador toca no link da entrega que recebeu. | 7. Abre EN-01 sem login: pedido em A, endereço em B, itens em D e o que cobrar em E (`abrirEntrega`). |
| 8. Ao sair, toca em F. | 9. Registra a saída e passa o pedido a "Saiu para entrega" (`iniciarEntrega`). |
| 10. Abre a rota em C e vai até o cliente. | |
| 11. Entrega, toca em G e, no dinheiro, informa o valor recebido em H e o troco em I. Toca em J. | 12. Registra a baixa, fecha a entrega, passa o pedido a "Entregue" e o pagamento em dinheiro a "Recebido". O link expira (`registrarBaixa`). |

**Sequências alternativas**
- *Linha 11:* insucesso (cliente ausente, endereço não encontrado, recusa) → toca em K, escolhe o motivo em L e toca em M. Não há baixa e o painel avisa o operador (`registrarInsucesso`).
- *Linha 11:* pedido pago por Pix → E mostra "Pago pelo app", H e I não aparecem, e J registra a baixa como "já pago online".
- *Linha 7:* link expirado ou de entrega já fechada → mostra o resumo só para leitura, sem botões.
- *Linha 3:* o Operador pressiona E → nada é criado.
- *Linha 1:* app do entregador com login por telefone e PIN → fase posterior (UC17, linha 1 alternativa).

## 5. Mudanças nos artefatos de análise

O §14.17 do livro prevê que o projeto revele ajustes na análise. Os casos reais revelaram estes:

| Artefato | Mudança | Situação |
|---|---|:--:|
| [DSS-UC17](diagramas/DSS-UC17.png) e [12 §2](12-diagramas-sequencia-sistema.md) | `autenticar(telefone, PIN)` sai. Entram `enviarEntrega` (Operador) e `abrirEntrega(token)`. `iniciarEntrega`, `registrarBaixa` e `registrarInsucesso` passam a receber o `token`. | ✅ |
| [DSS-UC09](diagramas/DSS-UC09.png) e [12 §2](12-diagramas-sequencia-sistema.md) | Entra `salvarCategoria`: a versão 1 do UC09 inclui o cadastro de categorias, que não tinha operação. | ✅ |
| [DSS-UC01](diagramas/DSS-UC01.png) e [12 §2](12-diagramas-sequencia-sistema.md) | `definirEntrega` passa a levar o `contato` (nome e telefone da captura mínima). | ✅ |
| [Modelo conceitual](10-modelo-conceitual.md) e [MER](11-mer-dicionario-dados.md) | Falta o **tamanho** (P/M/G) com preço próprio. Resolvido como opção do tipo `Tamanho` com regra `PrecoFinal`, num catálogo de opções do cardápio (*Cataloga*). | ✅ 14/11 ([10 §5](10-modelo-conceitual.md)) |
| [Modelo conceitual](10-modelo-conceitual.md) e [MER](11-mer-dicionario-dados.md) | **Entrega** ganha `enviadaEm` e o link (no MER, `token_hash`). `saiuEm` deixa de ser obrigatório, porque a entrega nasce no envio e a saída vem depois. | ✅ 14/11 |
| [MER §ENTREGADOR](11-mer-dicionario-dados.md) | `telefone` deixa de ser "login tel+PIN" e passa a ser o WhatsApp que recebe a entrega. | ✅ 14/11 |

### 5.1 Pedidos do dono do produto depois da versão 1 (18/11/2026)

Estas mudanças entram na versão 2 das telas da loja. As regras estão na SRS (06 §3.2.1.4 a §3.2.1.6).

| Tela | Mudança | Situação |
|---|---|:--:|
| LJ-01 | O cabeçalho mostra a foto de capa e o logo da loja (`capa` e `logo` do `CabecalhoLoja`). | ✅ 18/11 |
| LJ-01 | O cabeçalho não mostra pedido mínimo nem a taxa "entrega a partir de". A taxa aparece em LJ-03, quando o cliente escolhe o bairro. | ✅ 18/11 |
| LJ-01 | Busca por nome ou ingrediente e filtros por etiqueta, com selos das etiquetas no card (RF-83). | ✅ 20/11 |
| LJ-01 | Filtro "Promoções e combos", preço promocional riscado, selos "Promoção" e "2ª pizza", aviso de entrega grátis (RF-82). | ✅ 20/11 |
| LJ-03 | Preço sem promoção riscado na linha, desconto da 2ª pizza, entrega grátis e "Você economizou" (RF-82). | ✅ 20/11 |
| LJ-01 | Seção e aba Combos no topo, busca e filtro "Promoções e combos" (RF-81). | ✅ 20/11 |
| LJ-02 | Montar combo: uma escolha por grupo, com acréscimos, meio a meio e borda (RF-81). | ✅ 20/11 |
| LJ-03 | Ponto de entrega: "Usar minha localização" ou link do Google Maps, e "Entregar no mesmo lugar?" com o ponto salvo (RF-78, RF-79). | Rodada 5 |
| LJ-03 | Forma de pagamento "Cartão na entrega", com crédito ou débito (RF-84). | Rodada 5 |
| PN-01 | Cadastro de etiquetas na coluna lateral e marcação na tabela de itens (RF-83). | ✅ 20/11 |
| PN-02 | Tela Promoções: lista com a situação, cadastro, pausa e exclusão (RF-82). | ✅ 20/11 |
| PN-02 | Tela Combos: grupos, tamanho, acréscimos, vigência, pausa e exclusão; combos no de/por da tela Promoções (RF-81, RF-82). | ✅ 20/11 |

## 6. Rastreabilidade

| Caso de uso | Telas | Operações do sistema | Contratos | Diagramas de colaboração |
|---|---|---|---|---|
| UC20 | CP-01, CP-02 | `provisionarTenant`, `definirAcessoInicial` | CO-07 | DC-01, DC-02, DC-03, DC-09 |
| UC09 | PN-01, PN-02 | `consultarCardapio`, `salvarCategoria`, `salvarItem`, `marcarEsgotado` | CO-04 | DC-04 a DC-07 |
| UC01 | LJ-01 a LJ-04 | `iniciarPedido`, `adicionarItem`, `definirEntrega`, `definirPagamento`, `confirmarPedido` | CO-01, CO-02 | DC-04, DC-08, DC-10 a DC-14 |
| UC04 | LJ-03, LJ-04 | `definirPagamento`, `confirmarPagamento` | CO-02, CO-03 | DC-13, DC-15, DC-16, DC-17, DC-18 |
| UC16 | KD-01, PN-03 | `consultarFilaDeProducao`, `avancarEtapa` | CO-05 | DC-19, DC-20, DC-21 |
| UC17 | PN-03, PN-04, EN-01 | `enviarEntrega`, `abrirEntrega`, `iniciarEntrega`, `registrarBaixa`, `registrarInsucesso` | CO-06 | DC-15, DC-18, DC-22 a DC-26 |

> Fontes das telas: `diagramas/src/TELA-*.puml` (PlantUML Salt). Próximo artefato: [Diagramas de Colaboração](16-diagramas-colaboracao.md).

## 7. Mudanças da rodada 4 — cozinha (20/11/2026)

Decisão do dono do produto em 20/11/2026: a cozinha trabalha por **fases configuráveis**, cada uma com a sua tela de estação (SRS §3.2.1.2, regras 8 a 11). A KD-01 deixa de ser uma tela única com etapas fixas e passa a valer por estação.

| Tela | Mudança | Situação |
|---|---|---|
| KD-01 | Primeiro uso no tablet: "O que este tablet mostra?" (uma opção por fase, mais a visão geral). O tablet guarda a escolha. | ✅ 20/11 |
| KD-01 | Tela da estação: trilho de tickets da fase, com cronômetro desde a chegada ou desde o "Começar", cor do SLA e um botão grande ("Começar", "Enviar para Forno", "Pronto"). Pedido novo pisca em azul, e um bipe toca se alguém ligou o som. A barra mostra quantos esperam, quantos estão em andamento, a hora e a conexão. | ✅ 20/11 |
| KD-01 | "A caminho": os pedidos das fases anteriores, para a estação seguinte se preparar. Prontos na faixa de baixo só nas estações que enviam ao entregador e na visão geral. | ✅ 20/11 |
| KD-01 | Visão geral: todas as fases numa tela só, com a fase em cada ticket, para cozinha com uma pessoa. | ✅ 20/11 |
| PN-05 | Painel › Cozinha: fases na ordem (nome, tempo previsto, "Envia ao entregador"), subir, descer, remover, adicionar e os links das telas de cada estação. | ✅ 20/11 |
| LJ-04 | Acompanhamento ao vivo: "Em preparo", "Pronto para retirar" ou "Pronto, esperando o entregador", sem recarregar. | ✅ 20/11 |
| PN-06 | Painel › Testes (só no ambiente local): gerador de pedidos com quantidade, entrega ou retirada, pagamento, canal e ritmo; "Esvaziar a cozinha". | ✅ 20/11 |
| PN-03 | Fila do balcão: filtros com contagem, lista com a situação na cozinha, detalhe com as ações (avançar a cozinha, retirada com valor recebido e troco). | ✅ 24/11 |
| KD-01 | Botão "Enviar ao entregador" nos prontos da estação que envia. | Rodada 5 |

## 8. Lançamento manual — PN-07 (25/11/2026)

Tela nova do painel para o UC06 (SRS §3.2.3, UC06), em `/painel/novo`, com atalho "+ Novo pedido" na fila (PN-03). A tela é dividida em duas colunas; no celular, a ficha do pedido desce para baixo do cardápio.

| Parte | O que tem | Por quê |
|---|---|---|
| Cardápio (esquerda) | Busca por item ou ingrediente; combos; categorias em botões com o preço. Item sem tamanho nem borda entra com um toque; os outros abrem a montagem ali mesmo (tamanho, meio a meio, borda, quantidade, observação). Combo abre um campo por vaga. | O atendente está no telefone: tudo na mesma tela, sem janelas |
| Canal | Balcão, Telefone ou WhatsApp | Aparece no ticket da cozinha e na fila (RF-69) |
| Cliente | Telefone primeiro. Ao sair do campo, busca o cliente e preenche o nome e o último endereço; avisa "Cliente novo." | Quem liga de novo não dita o endereço outra vez |
| Entrega | Retira no balcão ou Entrega, com bairro (e a taxa), rua, número, complemento e referência | Mesmas zonas e taxas do site |
| Itens e totais | Linhas com "Remover", descontos das promoções, taxa ou "Grátis" e o total | As contas são as mesmas da sacola do site (`regras/lancamento.ts`) |
| Pagamento | Quatro cartões: Dinheiro (troco opcional), Pix (gera o código), Pix já pago (caixa "Conferi o comprovante no extrato da loja") e Cartão na entrega (Crédito ou Débito) | Decisão do dono do produto em 25/11 |
| Pendências | "Falta informar …" na ordem da tela; o botão "Lançar pedido · R$ …" só libera quando não falta nada | O atendente vê o que falta sem tentar e errar |
| Loja fechada | Selo "Loja fechada agora: o lançamento pede confirmação." no título; ao lançar, o aviso do servidor abre uma confirmação | Lançar com a loja fechada é exceção consciente |
| Resultado | "Pedido nº N lançado", com tipo, canal e total. No Pix: o copia e cola, "Copiar código" e, no ambiente local, "Simular pagamento". Ações "Novo pedido" e "Ver na fila" | O código do Pix vai para o cliente pelo WhatsApp |

O carrinho do lançamento fica no servidor (`EmMontagem`), e o painel guarda só o id. Se a página recarregar no meio do telefonema, os itens continuam lá.

| Tela | Mudança | Situação |
|---|---|---|
| PN-07 | Tela nova, descrita acima | ✅ 25/11 |
| PN-03 | Atalho "+ Novo pedido"; o pagamento na fila mostra "Pix na chave da loja · pago" e "Cartão de crédito · a receber" | ✅ 25/11 |
| KD-01 | O ticket mostra o canal quando não é o site (já vinha da rodada 4) | ✅ 20/11 |

## 9. Rodada 5 — entrega pelo WhatsApp (25/11/2026)

Decisões do dono do produto em 25/11/2026 (SRS §3.2.1.3, regras 7 a 10): vários pedidos numa mensagem, entregadores guardados, insucesso volta à fila, forno e balcão enviam.

| Tela | Mudança | Situação |
|---|---|---|
| PN-04 | Vira uma folha sobre a fila e sobre a estação que envia: pedidos da saída com caixas (vários numa mensagem), entregadores guardados como botões, "+ Novo" com nome e WhatsApp, "Trocar número ou tirar da lista" e "Enviar pelo WhatsApp · N pedidos". A prévia da mensagem (widget C) dá lugar a uma frase que diz o que vai nela, porque os links só existem depois de enviar | ✅ 25/11 |
| EN-01 | Como no desenho, com "Abrir rota" grande, ligar e WhatsApp do cliente, a cobrança numa linha, o valor recebido já preenchido com o troco pedido e os motivos do insucesso em botões | ✅ 25/11 |
| PN-03 | "Enviar ao entregador · N" no topo; no detalhe, "Enviar" ou "Reenviar ao entregador"; filtro "Na rua"; situação com o entregador e o tempo; "Não entregue" em vermelho | ✅ 25/11 |
| KD-01 | Botão "Enviar ao entregador" nos prontos de entrega da estação que envia e da visão geral; "Com Marcos" depois do envio | ✅ 25/11 |
| LJ-03 | Ponto de entrega: "Usar minha localização" ou o link do Google Maps, "Ver no mapa", "Remover", aviso de aproximada e "Entregar no mesmo lugar?" (RF-78 a RF-80) | ✅ 25/11 |
| PN-07 | Campo do link do Google Maps (a localização que o cliente mandou pelo WhatsApp), sem GPS; a busca pelo telefone traz o último ponto | ✅ 25/11 |
| PN-03 | "Ver no mapa" no detalhe, com a precisão | ✅ 25/11 |
| EN-01 | "Rota no Maps" e "Rota no Waze" até o ponto; aviso de localização aproximada; nada de rota depois de fechada | ✅ 25/11 |

## 10. Rodada 6 — login (25/11/2026)

Decisões do dono do produto em 25/11/2026 (SRS §3.2.1.8): e-mail e senha, papéis Gestor e Balcão, tablets conectados por código.

| Tela | Mudança | Situação |
|---|---|---|
| PN-00 | Tela nova "Entrar" (`/entrar`): e-mail e senha; no primeiro acesso, "Crie a sua senha"; volta para a tela de origem | ✅ 25/11 |
| PN-08 | Tela nova "Equipe" (`/painel/equipe`, só o gestor): pessoas (adicionar, gerar senha nova, tirar da equipe) e tablets (conectar com código, desconectar) | ✅ 25/11 |
| Barra do painel | Quem entrou, "Sair" e só as seções do papel | ✅ 25/11 |
| KD-01 | Primeiro uso: "Conectar este tablet", com o código de 6 dígitos | ✅ 25/11 |
| CP-01 e CP-02 | Console do provedor em `console.<domínio>`: entrar com senha e app autenticador; lista das lojas; CP-01 (a loja, com o endereço sugerido pelo nome) e CP-02 (o gestor, com a senha temporária e o endereço do painel); senha nova do gestor; suspender e reativar (UC22) | ✅ 25/11 |

## 11. UC10 — configurações da loja (26/11/2026)

Decisões do dono do produto em 26/11/2026 (SRS §3.2.1.9): pausar com volta sozinha, pedido mínimo único, tempo prometido = preparo + tempo do bairro.

| Tela | Mudança | Situação |
|---|---|---|
| PN-09 | Tela nova "Loja" (`/painel/loja`). **Pedidos agora:** situação, pausar por 30 min, 1 hora, 2 horas ou até o próximo turno, e "Reabrir agora". **Horário** por dia, com turnos. **Pedido mínimo e preparo.** **Bairros atendidos:** taxa, tempo até lá, editar, parar e voltar a atender | ✅ 26/11 |
| Barra do painel | Aba "Loja": o gestor vê tudo; o balcão, só "Pedidos agora" | ✅ 26/11 |
| PN-03 | "Cancelar pedido" (UC08): motivo com atalhos, escolha da devolução com o dinheiro dentro e o combinado na compensação; o cancelado mostra quem, quando e o destino do dinheiro ([20 §27](20-construcao-dominio.md)) | ✅ 27/11 |
| PN-10 | Tela nova "Fechamento" (`/painel/fechamento`, só o gestor): vendas por forma e por canal, em aberto, acerto com cada entregador, caixa, cancelados e Pix expirados; imprimível ([20 §27](20-construcao-dominio.md)) | ✅ 27/11 |
| LJ-04 | Telefone da loja para mudar ou desistir; cancelado pela loja, o aviso com o destino do dinheiro | ✅ 27/11 |
| EN-01 | Entrega de pedido cancelado: aviso para não entregar | ✅ 27/11 |
| PN-03 | Ordem e tempo (RF-71, RF-72): "Na cozinha: 3º de 5" com "Passar para o primeiro", "Subir" e "Descer"; "Tempo prometido" com −10, +10 e +20 min e o horário previsto ([20 §28](20-construcao-dominio.md)) | ✅ 01/12 |
| LJ-04 | "A loja atualizou o tempo às 20:47." quando o balcão muda o tempo prometido | ✅ 01/12 |
| PN-11 | Tela nova "Registro do dia" (`/painel/registro`, só o gestor, pela Equipe): a hora, quem e o que fez, da ação mais nova para a mais antiga; filtros de dia e de quem (RF-74, [20 §29](20-construcao-dominio.md)) | ✅ 01/12 |
| PN-08 | Link "Registro do dia: o que cada um fez" | ✅ 01/12 |
| PN-10 | No celular, o título em cima e o campo do dia com a data inteira | ✅ 01/12 |
| PN-03 | "Impressora deste computador" (RF-46): imprimir sozinho cada pedido que entra na cozinha, papel de 80 ou 58 mm, comanda completa ou reduzida, "Imprimir teste"; no detalhe, "Imprimir comanda" ([20 §30](20-construcao-dominio.md)) | ✅ 01/12 |
| PN-03 | No celular, o título em cima, cada filtro numa linha e o "+ Novo pedido" inteiro | ✅ 02/12 |
| PN-02 | "Tirar do cardápio", com confirmação: o item some da loja sem ser apagado ([20 §31](20-construcao-dominio.md)) | ✅ 02/12 |
| PN-01 | "Tirar a categoria do cardápio" e a seção "Fora do cardápio", com "Pôr de volta"; no celular, a página não alarga e a tabela rola dentro do cartão | ✅ 02/12 |
| LJ-01 | Cabeçalho com a faixa de tempo pelos bairros ("50–65 min"); pausada, "Fechado" com "Pausada · volta às 20:30" | ✅ 26/11 |
| LJ-03 | "Chega em cerca de 55 min." com o bairro escolhido; só os bairros atendidos | ✅ 26/11 |
| LJ-04 | O tempo do pedido com o caminho, quando o bairro tem tempo | ✅ 26/11 |

