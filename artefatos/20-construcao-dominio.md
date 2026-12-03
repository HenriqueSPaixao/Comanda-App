# Construção — Mapeamento para Código e Camada de Domínio — Ciclo 1 (Comanda / Forneria Guadalupe)

> Artefato dos **Capítulos 23 e 24 (Larman, 1ª ed.)**: Mapeando Projetos para Código · A Solução Programada. Primeiro passo da fase **Construir (1)**.
> Entradas: [classes de projeto](17-classes-de-projeto.md) (definições de classes) e [diagramas de colaboração](16-diagramas-colaboracao.md) (corpos dos métodos), como manda o §23.1.
> **Código:** [`apps/api/src/`](../apps/api/src/), com os contratos em [`packages/contratos/`](../packages/contratos/). **75 testes de unidade e 4 de integração passando**, checagem de tipos limpa (§6). O cardápio já roda de ponta a ponta no Docker (§8).

## 1. Onde estamos na fase Construir

O livro divide a fase Construir de um ciclo em seis atividades, cuja "ordem e paralelismo variam bastante" (figura da p. 290):

| # | Atividade | Situação |
|---|---|:--:|
| 1 | Implementar definições de classes e interfaces | ✅ camada de domínio dos 6 módulos |
| 2 | Implementar métodos | ✅ camada de domínio |
| 3 | Implementar janelas | 🟡 LJ-01 a LJ-04, PN-00 a PN-08, KD-01, EN-01 PN-09 (configurações da loja), o console (CP-01 e CP-02) e a LJ-04 com o Pix expirado e o divergente rodando (§8 a §22) |
| 4 | Implementar relatórios | — não há relatórios no Ciclo 1 |
| 5 | Implementar o esquema do banco | ✅ migração 0001, aplicada na subida do container (§8) |
| 6 | Escrever código de teste | ✅ 315 testes de unidade e de fronteira, 56 de integração com o banco, 64 do web e 32 de navegador (28/11); teste antes do código e teste de regressão para todo erro (§16.1) |

Como no cap. 24, este passo programa **só a camada de domínio**: as classes que representam o negócio, sem banco, HTTP ou telas.

## 2. Decisões da construção

| # | Decisão | Quem decidiu | Motivo |
|---|---|---|---|
| **CO-D1** | **Monorepo pnpm no mesmo repositório**: `apps/api` (back), `apps/web` (PWAs, a seguir), `packages/contratos` | Dono do produto | Diagramas e código andam juntos, o que facilita a sincronização que o §23.2.2 pede. O pnpm é rígido com dependências e ajuda a manter as fronteiras. |
| **CO-D2** | **Nomes do código em português**, iguais aos diagramas | Dono do produto | Rastreabilidade direta: `Pedido.adicionarLinha` no código = `adicionarLinha` no DC-11. Termos das bibliotecas ficam em inglês. |
| **CO-D3** | **Domínio primeiro, com testes**, do menos para o mais acoplado (§23.10) | Dono do produto | É a ordem do livro e valida as regras de negócio antes de banco e telas. |
| **CO-D4** | **Kysely** como biblioteca de persistência | Dono do produto | Os repositórios montam os objetos à mão (o *Database Broker* do §38.10) e o domínio fica sem nada do banco. Entra na próxima etapa. |
| **CO-D5** | **Meio a meio: o 2º sabor é outro item do cardápio**; a regra do preço (`MaiorValor` ou `Media`) é configuração do cardápio | Dono do produto | O teste do preço mostrou que o preço do 2º sabor muda com o tamanho ([10 §6](10-modelo-conceitual.md)). |
| **CO-D6** | **Faixa de tamanhos** na opção do catálogo ("Tradicionais", "Especiais") | Consequência da CO-D5 | Para o 2º sabor achar "o mesmo tamanho" na sua faixa, o nome do tamanho ("Média") se repete entre faixas. Achado pelo teste. |
| **CO-D7** | **Dinheiro em centavos inteiros** (classe `Quantia`) | Padrão técnico | O §23.4.1 mostra o livro trocando `Quantidade` por `float`; aqui não, porque ponto flutuante perde centavos. |
| **CO-D8** | **Ids gerados pelo domínio** (`novoId()`, UUID v7) | Padrão técnico | O objeto tem id desde o `criar`, como o OID do §38.9; o evento já pode citá-lo antes de salvar. |
| **CO-D9** | **CNPJ alfanumérico aceito** | Obrigação legal | A Receita Federal emite CNPJ com letras desde julho de 2026. A validação foi conferida com o exemplo oficial `12.ABC.345/01DE-35`. |
| **CO-D10** | **Na baixa em dinheiro, o troco tem de fechar a conta**: troco = valor recebido − valor do pedido | Dono do produto (confirmado em 16/11) | Evita baixa com valores que não batem na reconciliação. Na tela EN-01, o troco é calculado sozinho a partir do valor recebido. |
| **CO-D11** | **Regras de fronteira checadas por um teste**, sem ferramenta nova | Padrão técnico | O teste lê os imports e falha se um módulo usar o interior de outro (R1) ou se o domínio depender de fora. Foi provado com um import proibido temporário. |
| **CO-D12** | **Remover item do carrinho** (`removerItem`, DC-27) | Dono do produto | O RF-06 pede "adicionar, remover e quantidade", e nenhuma operação de remover tinha sido projetada. Mudar a quantidade = remover e adicionar de novo. |
| **CO-D13** | **O pronto sai da faixa do KDS quando o pedido sai para entrega ou é retirado.** Na retirada, o balcão marca "retirado" (`registrarRetirada`, DC-28) e a Cozinha despacha a comanda (DC-29) | Dono do produto | A faixa de prontos crescia sem fim. Também fecha o pedido de retirada, que não tinha como chegar a Entregue. |
| **CO-D14** | **Retirada paga em dinheiro: ao marcar retirado, o balcão informa o valor recebido e o troco**, com a mesma regra da CO-D10. O evento `PedidoRetirado` leva os valores e Pagamentos registra o recebimento (DC-18) | Dono do produto (17/11) | Sem isso, o pagamento em dinheiro de uma retirada ficava pendente para sempre: o recebimento só era registrado na baixa do entregador. A conferência é feita no Pedido, antes do evento, para Pagamentos nunca receber valores que não fecham. |

## 3. Como o projeto vira código (§23.4–23.5)

| Elemento do projeto | Como fica no TypeScript | Exemplo |
|---|---|---|
| Classe do diagrama de classes de projeto | `class` exportada, um arquivo por classe | `ItemDeCardapio` → `cardapio/dominio/item-de-cardapio.ts` |
| Atributo privado (`-`) | campo `private` ou `readonly` | `Pedido.estado.status` |
| Método público (`+`) | método público | `Pedido.registrarPronto(): boolean` |
| Mensagem `«create» criar(...)` (§23.4.1) | `static criar(...)` com construtor privado | `LinhaDeItem.criar(cotado, qtd, obs)` |
| Objeto que volta do banco (materialização, §38.12) | `static reconstituir(estado)`, usado só pelo repositório | `Loja.reconstituir(...)` |
| Associação com navegação (nome de papel, §23.4.3) | atributo com o nome do papel | `Entrega.entregador`, `EnderecoDeEntrega.zona` |
| Multiplicidade `*` (§23.7) | lista (`Array`) | `Cardapio.categorias`, `Pedido.linhas` |
| Mensagens de um diagrama de colaboração (§23.5) | corpo do método, na ordem da numeração | DC-08 → `Cardapio.cotar` (abaixo) |
| Exceção de contrato | `ErroDeDominio` com código estável | `ABAIXO_DO_MINIMO`, `FORA_DA_COBERTURA` |
| Objeto de valor `«dado»` | `interface` em `@comanda/contratos` | `ItemCotado`, `ResumoParaEntrega` |

**Do diagrama ao método.** As mensagens 2.1 a 2.6 do DC-08 viram, na ordem, os passos de `Cardapio.cotar`:

```ts
cotar(idItem, idsOpcoes, idSegundoSabor?) {
  const item = this.item(idItem);                                   // 2.1
  const escolhidas = idsOpcoes.map((id) => item.opcaoAdmitida(id)); // 2.2*
  let preco = tamanho ? tamanho.aplicar(item.preco) : item.preco;   // 2.3
  if (idSegundoSabor) {
    const segundo = this.item(idSegundoSabor);                      // 2.4
    const p2 = segundo.precoNoTamanho(tamanho?.nome);               // 2.5
    preco = regra === 'MaiorValor' ? Quantia.maior(preco, p2) : Quantia.media(preco, p2);
  }
  for (const o of escolhidas) if (o.tipo !== 'Tamanho') preco = o.aplicar(preco); // 2.6*
  ...
}
```

## 4. Ordem de implementação (§23.10)

Do menos para o mais acoplado, como na Figura 23.11:

| # | Classe | Depende de |
|---|---|---|
| 1 | `ErroDeDominio`, `Quantia`, `Telefone`, `novoId`, `diaNaLoja` (`comum/dominio`) | nada |
| 2 | `OpcaoDeCustomizacao` | Quantia |
| 3 | `ItemDeCardapio` | Opção |
| 4 | `CategoriaDeCardapio` | Item |
| 5 | `Cardapio` | Categoria, Opção, `ItemCotado` |
| 6 | `ZonaDeEntrega`, `Cliente` | Quantia, Telefone |
| 7 | `EnderecoDeEntrega`, `LinhaDeItem` | Zona, `ItemCotado` |
| 8 | `Pedido` | Linha, Cliente, Endereço |
| 9 | `Loja` | Pedido, Zona |
| 10 | `Pagamento` | Quantia |
| 11 | `EtapaDeProducao` → `ComandaDeProducao` → `FilaDeProducao` | `DadosDaComanda` |
| 12 | `Entregador`, `BaixaDePagamento` → `Entrega` | `ResumoParaEntrega` |
| 13 | `Documento`, `ContaDeAcesso` → `Tenant` | — |

## 5. Mudanças em relação ao projeto (§23.6)

"Mudanças ocorrerão inevitavelmente durante a programação" (§23.5.2). O que mudou, e onde o projeto foi atualizado:

| Mudança | Motivo | Atualizado em |
|---|---|---|
| Meio a meio como 2º item; `regraMeioAMeio` no `Cardapio`; `admiteMeioAMeio` no item; `faixa` na opção; sai `regraDePreco` | CO-D5 e CO-D6 | [10 §6](10-modelo-conceitual.md), [11](11-mer-dicionario-dados.md), [CLS-02](diagramas/CLS-02-cardapio.png), [CLS-03](diagramas/CLS-03-pedidos.png), [DC-08](diagramas/COL-08-cotar.png), [DC-11](diagramas/COL-11-adicionarItem.png), [SQL](../apps/api/migracoes/0001-esquema-ciclo1.sql), telas [PN-02](diagramas/TELA-PN-02.png) e [LJ-02](diagramas/TELA-LJ-02.png), [glossário](02-glossario.md), [CO-01](13-contratos-operacao.md) |
| `cotar` saiu de `ItemDeCardapio` para `Cardapio` | Com o meio a meio, a cotação envolve dois itens; quem conhece os dois é o cardápio | CLS-02, DC-08 |
| Métodos novos para a carga inicial: `Cardapio.cadastrarOpcao`, `Loja.definirRegrasDeEntrega`, `Loja.cadastrarZona`, `FilaDeProducao.definirTemposPrevistos` | Configurar a loja (UC10) é do Ciclo 2; no Ciclo 1 os dados entram por carga | CLS-02, CLS-03 |
| `Pedido.dadosDaComanda()` e `Pedido.resumoParaEntrega()` | Montam o conteúdo do evento para a Cozinha (DC-14, 7) e o resumo para Entregas (DC-22, 1) | CLS-03 |
| `Pedido.taxaDeEntrega()` e `LinhaDeItem.nomeExibido()` | Auxiliares para o resumo e a comanda | CLS-03 |
| `Entrega.criar` devolve o token uma vez; `Entrega.hashDoToken` é estático | Só o hash é guardado (DF do [19](19-esquema-fisico-banco.md)) | — (detalhe interno) |
| `ContaDeAcesso.verificarSenha`; `Pagamento.comoCobranca` | Login do gestor (próxima etapa) e resposta do DC-16 | — (detalhe interno) |
| `CNPJ` alfanumérico | CO-D9 | [glossário](02-glossario.md), [11](11-mer-dicionario-dados.md), [SQL](../apps/api/migracoes/0001-esquema-ciclo1.sql) |
| `Pedido.removerLinha`; operação `removerItem` | CO-D12 | [12](12-diagramas-sequencia-sistema.md), [DSS-UC01](diagramas/DSS-UC01.png), [DC-27](diagramas/COL-27-removerItem.png), [CLS-03](diagramas/CLS-03-pedidos.png), tela [LJ-03](diagramas/TELA-LJ-03.png) (botão K), [15](15-casos-de-uso-reais.md) |
| `Pedido.registrarRetirada` (com valor recebido e troco no dinheiro, CO-D14); `FilaDeProducao.despachar` e `ComandaDeProducao.despachar`; evento `PedidoRetirado` (Cozinha e Pagamentos assinam); Cozinha assina `EntregaIniciada`; `registrarSaida` recusa pedido de retirada | CO-D13, CO-D14 | [DC-18](diagramas/COL-18-pagamentosAoReceberEntrega.png), [CLS-04](diagramas/CLS-04-pagamentos.png), [12](12-diagramas-sequencia-sistema.md), [DSS-UC16](diagramas/DSS-UC16.png), [DC-28](diagramas/COL-28-registrarRetirada.png), [DC-29](diagramas/COL-29-cozinhaAoDespachar.png), [CLS-03](diagramas/CLS-03-pedidos.png), [CLS-05](diagramas/CLS-05-cozinha.png), [ARQ-02](diagramas/ARQ-02-modulos.png), telas [PN-03](diagramas/TELA-PN-03.png) (botão E) e [KD-01](diagramas/TELA-KD-01.png), [SQL](../apps/api/migracoes/0001-esquema-ciclo1.sql) (`despachada_em`), [15](15-casos-de-uso-reais.md), [16](16-diagramas-colaboracao.md) |

Os diagramas CLS-01 e CLS-06 não foram redesenhados: as mudanças neles são métodos auxiliares (lista acima). Ficam para a sincronização do início do Ciclo 2 (§23.2.2).

## 6. A solução programada (cap. 24)

```
Comanda-App/
├─ package.json, pnpm-workspace.yaml, tsconfig.base.json
├─ packages/contratos/src/index.ts     dados e eventos entre módulos
└─ apps/api/src/
   ├─ comum/dominio/                   Quantia, Telefone, ErroDeDominio, novoId, diaNaLoja
   ├─ modulos/
   │  ├─ plataforma/dominio/           Tenant, ContaDeAcesso, Documento
   │  ├─ cardapio/dominio/             Cardapio, CategoriaDeCardapio, ItemDeCardapio, OpcaoDeCustomizacao
   │  ├─ pedidos/dominio/              Loja, Pedido, LinhaDeItem, Cliente, EnderecoDeEntrega, ZonaDeEntrega
   │  ├─ pagamentos/dominio/           Pagamento
   │  ├─ cozinha/dominio/              FilaDeProducao, ComandaDeProducao, EtapaDeProducao
   │  └─ entregas/dominio/             Entrega, Entregador, BaixaDePagamento
   └─ fronteiras.test.ts               regras de fronteira (R1)
```

**Ferramentas:** Node.js 24, TypeScript 7, Vitest 5, pnpm 10 (pelo corepack).

**Como rodar:**

```
corepack pnpm install
corepack pnpm test        # 73 testes
corepack pnpm typecheck   # checagem de tipos
```

> O `corepack enable` precisa de permissão de administrador nesta máquina. Sem ele, use o prefixo `corepack` como acima. Com ele (rodando uma vez num terminal como administrador), basta `pnpm test`.

**Testes (17/11/2026): 73 passando.**

| Arquivo | Testes | O que garante |
|---|---:|---|
| `cardapio.test.ts` | 18 | Preço por tamanho, borda, meio a meio pelo maior valor e pela média com o cardápio real; esgotado; tamanho obrigatório; faixas; categorias |
| `pedido.test.ts` | 26 | Subtotal, taxa da zona e total; remover item; cobertura; pedido mínimo com o valor que falta; troco; numeração diária no fuso de São Paulo (pedido às 23h55); Pix × dinheiro; ciclo de vida e idempotência dos eventos; retirada no balcão, com valor recebido e troco no dinheiro; comanda e resumo para o entregador |
| `pagamento.test.ts` | 6 | Webhook idempotente; transação única; troco que fecha a conta |
| `fila-de-producao.test.ts` | 8 | Fila em ordem de chegada; evento repetido; Preparando → No forno → pronta; tempo real das etapas; alerta de SLA; pronto sai da faixa ao sair ou ser retirado |
| `entrega.test.ts` | 6 | Só o hash do token; link de rota; baixa Pix e dinheiro; não concluir sem sair; insucesso fecha o link |
| `tenant.test.ts` | 7 | CPF, CNPJ numérico e alfanumérico; domínio; senha temporária guardada só como hash |
| `fronteiras.test.ts` | 2 | Nenhum módulo usa o interior de outro; o domínio não depende de fora |

## 7. Próximos passos

Decisão do dono do produto (17/11/2026): construir o Ciclo 1 **um caso de uso de ponta a ponta por vez** (banco, API e telas), em vez de camada por camada. Assim, cada rodada termina com algo que se abre no navegador.

| Rodada | O que entra |
|---|---|
| ✅ **1. Cardápio** | UC09 + consulta do UC01: banco, API, telas LJ-01 e PN-01 (§8) |
| ✅ **2. Pedido** | Montar o carrinho e confirmar (UC01): telas LJ-02 a LJ-04, módulo Pedidos, horário e regras da loja (§9) |
| ✅ **3. Pix** | Pagamento com webhook (UC04), outbox e distribuidor de eventos (§10) |
| **Cardápio novo** | ✅ Busca e etiquetas (§11), promoções (§12) e combos (§13), cada parte com o cadastro no painel |
| ✅ **4. Cozinha** | Fases e estações, KDS em tempo real e WebSocket (§14); fila do balcão e retirada (§15) |
| **5. Entrega** | Link do WhatsApp (UC17) |
| **6. Cadastro de restaurantes e login** | UC20 e login do gestor; antes de qualquer publicação na internet |

## 8. Rodada 1 — cardápio de ponta a ponta (17/11/2026)

**O que roda:** `docker compose up --build` sobe os três containers da [disposição física atual](18-arquitetura-camadas-implantacao.md) (§8.1):

| Container | O que faz |
|---|---|
| `banco` | PostgreSQL 18 |
| `api` | Aplica a migração 0001, define as senhas dos papéis de módulo e faz a carga inicial; depois sobe o NestJS |
| `web` | Caddy: serve as telas e repassa `/api` para a API, mantendo o endereço de onde vem o restaurante |

- **Loja (LJ-01):** http://forneria.localhost:8080, com o cardápio real da Forneria lido do banco (4 categorias, 10 itens, tamanhos em 2 faixas e 8 bordas).
- **Painel (PN-01):** http://forneria.localhost:8080/painel. Marcar "Esgotado hoje" tira o item da vitrine; a loja mostra a mudança em até 15 s ou quando o cliente volta para a aba.

**Camadas implementadas** (artefato 18 §4), para os módulos Plataforma e Cardápio:

| Camada | Arquivos |
|---|---|
| `api` | `RotasDoCardapio`, `RotasDaPlataforma`, resolvedor do restaurante pelo endereço (RF-39), filtro de erros (domínio → 422, entrada → 400, conflito → 409) |
| `aplicacao` | `ControladorDoCardapio`: a Fachada, uma transação por operação do sistema (DC-04 a DC-08) |
| `infra` | `RepositorioDeCardapios` e `RepositorioDeTenants` com Kysely. Cada transação liga o restaurante no banco (`set_config`), o que ativa o isolamento por linha. Bloqueio otimista pela coluna `versao` |
| ferramentas | `migrar.ts` (migrações, senhas dos papéis, carga inicial) e `carga-inicial-forneria.ts` |

**Decisões técnicas desta rodada** (dentro da stack já escolhida; nenhuma muda produto):

| # | Decisão | Motivo |
|---|---|---|
| CO-T1 | O SQL do [19](19-esquema-fisico-banco.md) virou a migração `apps/api/migracoes/0001-esquema-ciclo1.sql`, aplicada pelo `Migrator` do Kysely | Um lugar só para o esquema; o banco guarda quais migrações já rodaram |
| CO-T2 | Senhas dos papéis de banco definidas na subida, a partir do `.env` (gerado por `corepack pnpm preparar`, fora do git) | Regra de segredos do repositório: nada de senha em código, imagem ou arquivo versionado |
| CO-T3 | NestJS 12 (ESM) com injeção por `@Inject` explícito; a API é empacotada com esbuild e as dependências de produção entram por `pnpm deploy` | O esbuild não gera os metadados de tipo que o NestJS usaria sozinho; com `@Inject` explícito não precisa |
| CO-T4 | As telas usam os componentes do design system como estão (scripts com React global), e as cores e fontes são geradas do `tokens.json` no build | Uma fonte só para o visual: mudar o design system muda as telas |
| CO-T5 | Ids UUID v7 com contador dentro do mesmo milissegundo (RFC 9562) | O cardápio voltava do banco fora da ordem de cadastro; achado ao subir a API |
| CO-T6 | Painel sem login só com `PAINEL_SEM_LOGIN=true` (vem assim no `.env` local) | Sem a variável, as rotas do painel respondem 401: o atalho não vaza para um servidor por engano |
| CO-T7 | Containers sem root: API como `node` e Caddy como usuário 1000 | DA-04 do [18](18-arquitetura-camadas-implantacao.md) |

**Testes desta rodada:**
- `id.test.ts`: os ids saem na ordem de criação;
- `repositorio-de-cardapios.integracao.test.ts`, contra o PostgreSQL real, em 4 testes:
  - grava e lê o cardápio inteiro;
  - um restaurante não enxerga o de outro;
  - cota o preço com os dados do banco;
  - a segunda gravação sobre a mesma versão recebe conflito;
- conferência pelo navegador (Chrome sem janela): esgotar no painel aparece na loja.

**Pendências registradas:**

| Pendência | Quando |
|---|---|
| ~~Horário e "aberto/fechado" no cabeçalho da loja~~ | ✅ Feito na rodada 2 (§9) |
| Tamanhos e preços das pizzas doces: entraram com preço único | **Confirmar com a Forneria** |
| Nota das seções de pizza ("Todas com mussarela, molho e orégano, salvo indicação"): o modelo não tem nota por categoria | Quando a Forneria pedir; é um atributo novo em `CategoriaDeCardapio` |
| ~~Tela PN-02 (editar item e categoria): a API já existe, a tela não~~ | ✅ 27/11/2026, com o envio de fotos (§25) |
| **Fotos** (18/11): só 4 itens têm foto, que são recortes de baixa resolução do Instagram da loja. Guadalupe, Sertaneja e Nutella com M&M seguem o README do design system; a foto de milho, cebola e azeitona (sabor não identificado) foi para a Portuguesa. Por decisão do dono do produto, as pizzas sem foto própria **repetem a mais parecida, provisoriamente** (Calabresa, Camarão, Marguerita e KitKat). Os refrigerantes 2 L (Coca-Cola e Guaraná Antarctica) ganharam fotos de produto enviadas pelo dono do produto em 19/11. Entram pela carga inicial (`ItemDeCardapio.definirFoto`), sem trocar foto já definida | **Confirmar com a Forneria** e pedir as fotos originais; o envio de fotos pelo painel existe desde 27/11/2026 (PN-02, §25) |
| Capa (forno) e logo da loja no cabeçalho: os arquivos já estão no design system | Com a marca do restaurante (UC21, Ciclo 2) ou antes, se o dono do produto pedir |
| ~~Manifesto e funcionamento offline da PWA~~ | ✅ Site instalável e aviso sem internet (27/11/2026, §24) |
| CNPJ e domínio da carga inicial são fictícios | Trocar no cadastro real (rodada 6) |

## 9. Rodada 2 — pedido de ponta a ponta (18/11/2026)

**O que roda:** em http://forneria.localhost:8080 o cliente faz o pedido inteiro no celular:

| Tela | O que faz |
|---|---|
| **LJ-01** | O cabeçalho mostra "Aberto agora" ou "Fechado", com o horário, o tempo, a menor taxa e o pedido mínimo. O "+" de um item sem opções (bebida) põe direto na sacola. A barra do carrinho fica presa no pé da tela |
| **LJ-02** | Folha sobre o cardápio: tamanho (obrigatório), 2º sabor do meio a meio, borda, observação e quantidade. O botão mostra o preço calculado com a mesma regra do Cardápio |
| **LJ-03** (`/sacola`) | Itens com *Remover*, entrega ou retirada, dados, endereço com os bairros atendidos, "meu bairro não está na lista", Pix ou dinheiro, troco, resumo e *Confirmar pedido*. Avisos de loja fechada, fora da área, abaixo do mínimo e troco insuficiente |
| **LJ-04** (`/pedido/<id>`) | Número do pedido do dia e tempo estimado. No dinheiro, "Pedido confirmado"; no Pix, "Aguardando pagamento" com o código para copiar |

**Camadas implementadas** (artefato 18 §4):

| Módulo | Camadas |
|---|---|
| **Pedidos** | `RotasDePedidos` · `ControladorDePedidos` (Fachada, DC-10 a DC-14) · `RepositorioDePedidos` (Loja com zonas e horário; Pedido com cliente, endereço, linhas e opções; outbox) · domínio novo `HorarioDeFuncionamento` |
| **Pagamentos** | `ControladorDePagamentos` (Fachada, DC-16) · `RepositorioDePagamentos` · `AdaptadorDoGateway` com o `GatewaySimulado` |
| **Cardápio** | O `ControladorDoCardapio` passa a ser oferecido como `FachadaDoCardapio` |

**Mudanças em relação ao projeto** (§23.2.1 e §23.6 do Larman: a programação revela detalhes):

| # | Mudança | Motivo |
|---|---|---|
| CO-D15 | **O carrinho nasce no primeiro item**, não ao abrir a loja (DC-10, linha 2 do UC01 real) | Cada visita criaria um pedido vazio no banco. O aparelho guarda só o id do carrinho |
| CO-D16 | **CardapioRemoto e PagamentosRemoto** são as interfaces de Fachada (`comum/fachadas.ts`), injetadas por token | A regra R1 proíbe importar até o controlador de outro módulo. Com interface e token, o Pedidos não conhece classe nenhuma de fora, e no sistema distribuído basta trocar a implementação por um cliente HTTP |
| CO-D17 | **RepositorioDeLojas** ficou dentro do `RepositorioDePedidos`, na mesma sessão | A confirmação grava a Loja (número do dia) e o Pedido na mesma transação |
| CO-D18 | **`confirmarPedido` em três tempos:** confere sem gravar, pede a cobrança ao Pagamentos, e só então grava número, cobrança e evento juntos. Se outra confirmação pegou o mesmo número (conflito de versão da Loja), repete até 3 vezes | Regra R6: nenhuma transação abrange dois módulos. O Pagamentos devolve a mesma cobrança para o mesmo pedido, então repetir é seguro |
| CO-D19 | `definirEntrega` e `definirPagamento` são chamados quando o cliente toca em *Confirmar*; antes disso a tela calcula a prévia (taxa do bairro, mínimo, troco) com os dados da loja | Menos idas ao servidor enquanto o cliente digita. O servidor confere tudo de novo na confirmação |
| CO-D20 | **Loja fechada bloqueia a confirmação** (`LOJA_FECHADA`), não a montagem do carrinho | R9.1. O cliente pode ver o cardápio e montar o pedido fora do horário |
| CO-D21 | **A Loja ganha capa e logo** (`definirIdentidade`), mostrados no cabeçalho de LJ-01. Migração `0002-identidade-da-loja.sql`; o banco guarda o caminho no site ou um endereço https, nunca o arquivo | Pedido do dono do produto (18/11). O componente `CabecalhoLoja` já previa os dois. Fica na Loja do Pedidos porque é configuração da loja (UC10, Ciclo 2) |
| CO-D22 | **O cabeçalho não mostra pedido mínimo nem "entrega a partir de"**; a Forneria fica sem pedido mínimo | Decisão do dono do produto (18/11): não interessa ao comprador. A regra do mínimo (R4.2) continua no domínio para a loja que quiser |

**Decisões técnicas desta rodada** (dentro da stack; nenhuma muda produto):

| # | Decisão | Motivo |
|---|---|---|
| CO-T8 | Horário guardado como texto no `varchar(200)` que já existia: `seg=fechado;ter=18:00-23:30;sex=18:00-00:30`. Aceita turno que passa da meia-noite e mais de um turno por dia | Sem mudar o esquema; o texto é legível no banco |
| CO-T9 | Coluna `date` chega como texto AAAA-MM-DD (parser do `pg`) | Convertida em `Date`, o dia do número do pedido poderia mudar com o fuso do servidor |
| CO-T10 | `GatewaySimulado` no lugar do Mercado Pago: código Pix claramente falso ("PIX SIMULADO - NAO PAGUE"), sem QR | Mostra o fluxo do Pix sem cobrar ninguém; a rodada 3 troca só o adaptador |
| CO-T11 | O evento `PedidoAptoParaProducao` já é gravado na outbox do Pedidos, na mesma transação da confirmação | O distribuidor da rodada 3 só precisa ler a outbox; nenhum pedido em dinheiro se perde até lá |
| CO-T12 | Navegação da loja por caminho (`/`, `/sacola`, `/pedido/<id>`) com `history.pushState`, sem biblioteca de rotas | São três telas; o botão Voltar do celular funciona e o Caddy já devolve o `index.html` para qualquer caminho |
| CO-T13 | Fachadas expostas com módulos `@Global()` do NestJS | O Pedidos recebe as Fachadas pelo token sem importar o módulo de outro contexto |

**Dados provisórios** (decisão do dono do produto em 18/11/2026: seguir sem os dados reais): bairros Centro (R$ 5), Setor Norte (R$ 7), Setor Sul (R$ 7) e Jardim das Flores (R$ 10); sem pedido mínimo (era R$ 40 até a CO-D22); preparo de 40 min; horário largo, todo dia das 10h à meia-noite, para dar para testar de dia. Estão em `carga-inicial-forneria.ts`, que cria a loja só se ela ainda não existe.

**Testes desta rodada:**
- unidade, `horario-de-funcionamento.test.ts`: turnos, meia-noite, dia fechado, próximo horário de abertura e confirmação bloqueada com a loja fechada;
- integração, `fluxo-do-pedido.integracao.test.ts`, contra o PostgreSQL real, com os três módulos ligados como no monólito, em 5 testes:
  - carrinho com cotação, taxa da zona, remoção e releitura do banco;
  - bairro fora da área e retirada sem taxa;
  - dinheiro: confirma, numera, vai para a produção e grava o evento na outbox;
  - Pix: aguarda o pagamento com o código do gateway simulado;
  - duas confirmações ao mesmo tempo recebem números diferentes;
- conferência pelo navegador (Edge sem janela, tela de 390 px): pedido de entrega com meio a meio, borda, Coca e troco, e pedido de retirada com Pix, sem erro no console.

Total: 86 testes de unidade (2 da capa e do logo) e 9 de integração.

**Pendências desta rodada:**

| Pendência | Quando |
|---|---|
| Bairros, taxas, pedido mínimo, tempo e horário reais da Forneria | **Pedir à Forneria**; troca pelo banco ou pela carga, sem mudar código |
| ~~Pix de verdade (Mercado Pago), QR code e confirmação pelo webhook~~ | ✅ Rodada 3 (§10); falta o teste no sandbox |
| O pedido confirmado ainda não aparece na cozinha | Distribuidor feito na rodada 3 (§10); a cozinha é a rodada 4 |
| Se o carrinho muda durante a confirmação (outra aba), o pagamento já criado fica com o valor antigo e a nova tentativa recebe `COBRANCA_DIVERGENTE` | Raro; continua aberto (§10) |
| ~~Quem tem o link do pedido vê nome, telefone e endereço (não há login de cliente no Ciclo 1)~~ | ✅ Com o pedido terminado (ou 12 h depois), o link esconde os dados (27/11/2026, §23) |
| A capa e as fotos são recortes do Instagram em ~350 px e ficam borradas em tela grande | **Pedir à Forneria** as fotos originais |
| Requisitos novos de 18/11: combos, promoções, busca e etiquetas (RF-81 a RF-83); ponto de entrega (RF-78 a RF-80); cartão na entrega (RF-84) | Cardápio depois da rodada 3; ponto e cartão na rodada 5 |

## 10. Rodada 3 — Pix com webhook e distribuidor de eventos (19/11/2026)

**O que roda:** o pedido Pix sai de "Aguardando pagamento" e vai sozinho para a produção quando o gateway confirma o pagamento. No ambiente local o gateway é o simulado: a LJ-04 mostra o botão **Simular pagamento**, que faz o papel do banco e passa pelo mesmo caminho do webhook de verdade. Enquanto espera o Pix, a LJ-04 relê o pedido a cada 4 s.

**Camadas implementadas** (artefato 18 §4):

| Módulo | Camadas |
|---|---|
| **Pagamentos** | `RotasDePagamentos` (webhook `POST /api/webhooks/pix/{idTenant}` e simulação local) · `ControladorDePagamentos.confirmarPagamento` (DC-17) · `GatewayMercadoPago` (API de Orders) e `GatewaySimulado` atrás do `AdaptadorDoGateway` · repositório com `webhook_recebido` e outbox |
| **Pedidos** | `AssinanteDeEventosDoPedidos` (camada api) · `ControladorDePedidos.aoReceberPagamentoAprovado` (DC-15, caminho 2a) · inbox |
| **comum** | `DistribuidorDeEventos` · resolvedor de tenant pelo id no caminho do webhook |

**Caminho do Pix (UC04):**
1. A confirmação do pedido cria o pagamento e a cobrança no gateway (DC-16).
2. O cliente paga no app do banco, e o Mercado Pago chama o webhook da loja.
3. O Pagamentos registra a notificação em `webhook_recebido`, confere a assinatura e **pergunta ao gateway** a situação da cobrança. Só com a cobrança paga, no valor e com a referência do pagamento, aprova e grava `PagamentoAprovado` na outbox, na mesma transação (DC-17).
4. O distribuidor entrega o evento ao Pedidos. O Pedidos registra o evento na inbox, passa o pedido para a produção e grava `PedidoAptoParaProducao` (DC-15). A Cozinha recebe esse evento na rodada 4.

**Mudanças em relação ao projeto** (§23.2.1 e §23.6 do Larman):

| # | Mudança | Motivo |
|---|---|---|
| CO-D23 | **Mercado Pago pela API de Orders** (`POST /v1/orders`, Pix como `bank_transfer`), não pela API de Payments | A documentação de 2026 indica Orders para integrações novas; a de Payments está sendo substituída |
| CO-D24 | **A URL do webhook é cadastrada no painel do Mercado Pago**, uma por aplicação: `https://<domínio da loja>/api/webhooks/pix/<id da loja>` | A documentação da API de Orders não mostra URL de notificação por cobrança. Vale a regra 4 do [19](19-esquema-fisico-banco.md): o id da loja vai no caminho. Cada loja usa a própria conta, e o dinheiro cai direto para ela |
| CO-D25 | **DC-16 em três tempos:** cria o pagamento, chama o gateway fora da transação do banco e só então liga a transação ao pagamento. A chave de idempotência do gateway é o id do pagamento | Uma resposta lenta do gateway não segura conexão do banco, e repetir a chamada não cria outra cobrança |
| CO-D26 | **O webhook nunca diz se o Pix foi pago:** o Pagamentos consulta a ordem (`GET /v1/orders/{id}`) e confere valor e referência. A assinatura não tem limite de idade | Uma notificação forjada ou repetida só faz o Comanda perguntar de novo ao gateway |
| CO-D27 | **Pix simulado só no ambiente local.** Sem `PIX_GATEWAY`, a API usa o simulado só com `PAINEL_SEM_LOGIN=true`; fora disso, não sobe | Num servidor de verdade, o botão "Simular pagamento" deixaria qualquer um "pagar" |

**Decisões técnicas desta rodada** (dentro da stack; nenhuma muda produto):

| # | Decisão | Motivo |
|---|---|---|
| CO-T14 | Distribuidor dentro do app: lê as outbox a cada 1 s, um evento por transação, com `FOR UPDATE SKIP LOCKED` | Duas instâncias do app não entregam o mesmo evento ao mesmo tempo. Na implantação distribuída, vira o publicador do RabbitMQ |
| CO-T15 | Entrega "pelo menos uma vez", com a inbox do assinante gravada na mesma transação da mudança | Evento repetido não muda nada (testado) |
| CO-T16 | Quando o assinante falha, a próxima tentativa vem em 2, 4, 8 s…, até 10 tentativas (migração `0003`, coluna `proxima_tentativa_em`). O evento com falha não trava os outros | Sem a espera, um evento antigo seria repetido sem pausa |
| CO-T17 | Código Pix guardado em memória (até 1.000) depois da primeira consulta | A LJ-04 relê o pedido a cada 4 s, e o código não muda |
| CO-T18 | Validade do Pix de 30 min | Mínimo aceito pelo Mercado Pago |
| CO-T19 | Erro do gateway vira HTTP 503 (`SERVICO_INDISPONIVEL`), com mensagem para o cliente; a resposta do gateway vai só para o log | O cliente tenta de novo, sem ver detalhe interno |

**Variáveis novas** (`.env.example`, sem valores): `PIX_GATEWAY`, `MERCADO_PAGO_TOKEN_DE_ACESSO`, `MERCADO_PAGO_SEGREDO_DO_WEBHOOK`, `MERCADO_PAGO_EMAIL_DO_PAGADOR`.

**Testes desta rodada:**
- unidade, `gateway-mercado-pago.test.ts` (8 testes):
  - corpo e cabeçalhos da criação;
  - nome do pagador de teste (`APRO`);
  - consulta até o código Pix aparecer;
  - ordem paga e ordem expirada;
  - erro do gateway;
  - assinatura válida;
  - assinatura de outro segredo ou adulterada;
  - notificação de outro assunto;
- integração, em `fluxo-do-pedido.integracao.test.ts`, contra o PostgreSQL real:
  - webhook forjado é recusado e fica registrado;
  - antes do pagamento, a cobrança está "pendente";
  - o pagamento simulado aprova, e o webhook repetido não muda nada;
  - o distribuidor leva o pedido à produção;
  - o mesmo evento entregue de novo não manda o pedido duas vezes para a cozinha;
- pelo HTTP do app: webhook de loja inexistente responde 404; assinatura falsa, 401.

Total: 94 testes de unidade e 10 de integração.

**Pendências desta rodada:**

| Pendência | Quando |
|---|---|
| ~~Testar com o Mercado Pago de verdade (ambiente de teste)~~ | ✅ Feito em 20/11 (abaixo) |
| O Mercado Pago exige e-mail do pagador, e o Ciclo 1 não pede e-mail ao cliente. No teste foi `test_payer@example.com`; em produção vai o e-mail da loja (`MERCADO_PAGO_EMAIL_DO_PAGADOR`) | Confirmar ao ativar a produção |
| ~~**Aviso perdido:** se o servidor está fora do ar quando o Mercado Pago avisa, o pedido espera a próxima tentativa dele (a cada 15 min). Aconteceu no teste com o pedido nº 2, criado com o túnel fechado~~ | ✅ Conferência periódica dos Pix em 26/11/2026 (§22) |
| ~~O Pix expira em 30 min, mas o pedido continua "Aguardando pagamento"~~ | ✅ O pedido é cancelado sozinho, e o cliente refaz com um toque (§22) |
| ~~Pix pago com valor diferente do pedido só vai para o log~~ | ✅ Aviso em vermelho na fila; o gestor libera (§22) |
| ~~Evento que esgota as 10 tentativas fica parado na outbox, só com erro no log~~ | ✅ Mensagens com falha no console (27/11/2026, §24) |
| Carrinho que muda durante a confirmação (outra aba) recebe `COBRANCA_DIVERGENTE` | Continua aberto; é raro |
| ~~A LJ-04 com o botão "Simular pagamento" não foi conferida no navegador~~ | ✅ Conferida em 20/11 (Chrome sem janela, 412 px): o pedido foi de "Aguardando pagamento" para "Pedido confirmado" pelo distribuidor do app, sem erro no console |

**Teste com o Mercado Pago (20/11/2026).** Aplicação "Comanda Forneria" (Checkout Transparente) na conta de desenvolvedor do dono do produto, com as credenciais do ambiente de teste no `.env`:
1. O pedido Pix gerou no Mercado Pago uma ordem de teste (`ORDTST…`), com QR code e "copia e cola" no padrão do Banco Central (`000201…`).
2. Com `payer.first_name = "APRO"`, o Mercado Pago aprovou o Pix sozinho (`processed / accredited`, R$ 12,00 de R$ 12,00).
3. Dois avisos chegaram pelo túnel, `order.action_required` e `order.processed`, os dois com assinatura válida. No primeiro a ordem ainda estava pendente e nada mudou; no segundo, o pagamento foi aprovado.
4. O distribuidor levou o pedido nº 3 à produção **em menos de 5 s** depois da confirmação.

**Para repetir o teste:**
- variáveis no `.env`: `PIX_GATEWAY=mercado-pago`, `MERCADO_PAGO_TOKEN_DE_ACESSO`, `MERCADO_PAGO_SEGREDO_DO_WEBHOOK`, `MERCADO_PAGO_EMAIL_DO_PAGADOR=test_payer@example.com` e `MERCADO_PAGO_NOME_DO_PAGADOR=APRO` (só no teste);
- túnel: `node scripts/tunel-do-webhook.mjs <id da loja>`. Ele usa o túnel rápido da Cloudflare (`cloudflared`) e deixa passar só `POST /api/webhooks/pix/<id da loja>`; todo o resto responde 404, porque o ambiente local tem o painel sem login;
- o endereço do túnel muda a cada execução: atualizar no painel do Mercado Pago (Configuração de Webhooks > Teste, evento "Order (Mercado Pago)"), sem gerar outra assinatura secreta.

## 11. Cardápio novo, parte 1 — busca e etiquetas (20/11/2026)

Depois do Pix, o dono do produto decidiu (18/11) entrar no cardápio novo antes da cozinha. Em 20/11 ele fixou a ordem: **busca e etiquetas, promoções e combos**, cada parte já com a tela de cadastro no painel (RF-81 a RF-83, SRS §3.2.1.5).

**O que roda:**

| Tela | O que faz |
|---|---|
| **LJ-01** | Campo "Buscar pizza ou ingrediente" e, abaixo dele, um filtro para cada etiqueta marcada em algum item. Busca, filtros e abas de categoria se combinam; sem resultado, aparece "Nenhum item encontrado" com o botão "Limpar filtros". As etiquetas do item aparecem como selos no card |
| **PN-01** | Seção **Etiquetas** na coluna lateral (criar, renomear e remover, com quantos itens usam cada uma) e coluna **Etiquetas** na tabela, com um botão por etiqueta para ligar ou desligar no item |

**Mudanças em relação ao projeto:**

| # | Mudança | Motivo |
|---|---|---|
| CO-D28 | **A etiqueta faz parte do agregado Cardápio** (`Etiqueta`, migração `0004`: tabelas `etiqueta` e `item_etiqueta`). Nome sem repetir, sem diferenciar acento nem maiúscula; até 24 caracteres, 20 etiquetas por loja e 4 por item | Os limites fazem os filtros e os selos caberem na tela do celular. Remover a etiqueta tira ela de todos os itens |
| CO-D29 | **O cadastro das etiquetas ficou na PN-01**, não numa tela nova | A PN-02 ainda não existe; marcar na própria tabela do cardápio é mais rápido para o operador |
| CO-D30 | **A busca roda no aparelho**, sobre o cardápio já carregado, no nome e na descrição (onde estão os ingredientes). Com mais de um filtro, o item precisa ter **todas** as etiquetas escolhidas | Resposta na hora, sem ida ao servidor a cada letra; filtros que estreitam o resultado são o que o cliente espera |

**Decisão técnica:**

| # | Decisão | Motivo |
|---|---|---|
| CO-T20 | O repositório do cardápio passa a apagar as etiquetas que saíram do agregado (a cascata tira as marcações dos itens) | Até aqui o cardápio só inseria e atualizava: categorias e itens não são excluídos |

**Testes desta parte:**
- unidade, em `cardapio.test.ts` (4 testes):
  - criar, listar em ordem alfabética e marcar no item;
  - nome repetido com acento ou maiúscula, nome vazio e nome longo;
  - remoção que limpa os itens e etiqueta inexistente;
  - limites por item e por loja;
- integração, em `repositorio-de-cardapios.integracao.test.ts`: grava as etiquetas marcadas, renomeia e remove, e a remoção tira dos itens;
- pela API do app: nome repetido (com acento, maiúscula ou espaços) recebe 422;
- pelo navegador (Chrome sem janela): filtro, busca por ingrediente, busca sem resultado e "Limpar filtros" na loja; cadastro e marcação no painel; sem erro no console.

Total: 98 testes de unidade e 11 de integração.

**Dados de exemplo:** a loja local ficou com as etiquetas Picante (na Calabresa) e Vegetariana (na Marguerita), só para mostrar os filtros. A Forneria define as suas pelo painel.

**Pendências desta parte:**

| Pendência | Quando |
|---|---|
| Filtro "Promoções e combos" | Nas partes 2 e 3 |
| A busca não acha por sinônimo nem com erro de digitação ("calabreza") | Se fizer falta no uso; o cardápio é pequeno |

## 12. Cardápio novo, parte 2 — promoções (20/11/2026)

Segunda parte do cardápio novo (RF-82, SRS §3.2.1.5). As promoções entram e saem sozinhas pelo relógio da loja. O preço sai sempre do servidor, e o pedido guarda o que valeu.

**O que roda:**

| Tela | O que faz |
|---|---|
| **LJ-01** | Aviso "Entrega grátis nos pedidos a partir de R$ X" acima da busca. Filtro **"Promoções e combos"** antes das etiquetas, só quando há promoção valendo. No card, preço promocional com o antigo riscado e selos em destaque ("Promoção", "2ª pizza −50%"). A faixa de preço da seção usa o preço promocional quando ele vale para a categoria inteira |
| **LJ-02** | Nome das promoções do item; cada tamanho em promoção mostra "De R$ 49,00" e o preço novo |
| **LJ-03** | Linha com o preço sem promoção riscado e o nome da promoção; linha de desconto da 2ª pizza; entrega com a taxa riscada e "Grátis"; "Faltam R$ X para a entrega grátis"; "Você economizou R$ X com as promoções" |
| **LJ-04** | O resumo do pedido confirmado mostra os descontos |
| **PN-02** | Tela nova **Promoções** no painel, com aba na barra. Lista em cartões com a situação ("Valendo agora", "Fora do horário", "Pausada"), o que a promoção faz e quando vale; editar, pausar ou retomar e apagar. Formulário com tipo, desconto, tamanho, categorias ou itens, dias da semana, horário, período e opções avançadas ("Acumula com outras promoções") |

**Mudanças em relação ao projeto:**

| # | Mudança | Motivo |
|---|---|---|
| CO-D31 | **"De/por" e "dia da semana" são um tipo só** (`Preco`), com a vigência completa em qualquer promoção: dias da semana, faixa de horário (pode passar da meia-noite) e período de/até. Os tipos ficaram três: `Preco`, `SegundaPizza` e `EntregaGratis` | As duas diferiam só no "quando". Com um tipo só, a loja monta "Terça da pizza" ou "Black Friday de 27 a 29/11" na mesma tela |
| CO-D32 | **A promoção faz parte do agregado Cardápio** (`Promocao`, migração `0005`), até 30 por loja. Preço fixo em categoria com tamanhos exige escolher o tamanho | O Cardápio já é dono do preço (`cotar`). "Por R$ 39" sem tamanho deixaria P, M e G pelo mesmo preço |
| CO-D33 | **A promoção de preço vale por sabor, antes do meio a meio, da borda e dos extras.** No meio a meio, cada sabor entra com o seu preço promocional e depois vale a regra da loja (maior valor ou média) | É o que "promoção na Calabresa G" quer dizer. A borda não fica mais barata por causa dela |
| CO-D34 | **2ª pizza sem acúmulo: o cálculo fica com o menor total para o cliente.** A pizza que já tem preço promocional fica com ele ou entra nos pares sem ele; o pedido testa as combinações (até 2^10) e escolhe a mais barata. Com "acumula", ela entra no par com o preço promocional. Os pares vão da mais cara para a mais barata, e a borda e os extras ficam fora da conta do desconto | Cumpre a regra 3 da SRS ("vale a que dá o menor preço") também quando uma promoção é de pares. Ordenar e parear em sequência dá o maior desconto possível |
| CO-D35 | **O pedido mínimo e a entrega grátis olham o valor dos itens já com os descontos** | É o que o cliente paga pelos itens; a loja não perde a taxa num pedido que só ficou grande no preço cheio |

**Decisões técnicas:**

| # | Decisão | Motivo |
|---|---|---|
| CO-T21 | A Fachada do Cardápio ganha `promocoesDoPedido()`: a 2ª pizza (com os ids dos itens que contam como pizza) e a entrega grátis de menor valor. O Pedidos pergunta a cada mudança na montagem, fora da sua transação (R6), e guarda a cópia em `pedido.promocoes` | O Pedidos calcula os próprios totais sem ler as tabelas do Cardápio. Depois da confirmação a cópia não muda mais (`PEDIDO_JA_CONFIRMADO`) |
| CO-T22 | A linha do pedido guarda `preco_base` (antes da borda e dos extras), `preco_sem_promocao` e as promoções aplicadas (`promocoes` jsonb). Linhas antigas usam o próprio preço como base | A 2ª pizza precisa da base e do preço cheio para escolher o menor total; tudo congelado como o resto da linha |
| CO-T23 | `momentoNaLoja` foi para `comum/dominio/data.ts` (data, dia da semana e minuto no fuso da loja) e serve ao horário de funcionamento e às promoções | Um relógio da loja só, no fuso `America/Sao_Paulo` |
| CO-T24 | Colunas jsonb tipadas com `ColumnType` do Kysely: o banco devolve objeto e recebe texto | Sem conversão forçada de tipo no repositório |

**Também nesta parte:**
- A barra do painel ficou marinha, com o logo horizontal do Comanda em ouro, como pede o README do design system. A barra virou um componente (`BarraDoPainel`), com as abas Cardápio e Promoções.
- O gerador de tokens (`gerar-tokens.mjs`) gravava `undefined` nos tokens iguais nos dois temas. Isso afetava o `--marca` vermelho da Forneria e as cores da barra. O gerador também não resolvia `{outro-token}`. Os dois foram corrigidos; token sem valor agora para a geração.

**Testes desta parte:**
- unidade, em `promocao.test.ts` (10 testes):
  - quando vale: dia, horário, horário depois da meia-noite, período e pausa;
  - validação do cadastro;
  - preço com promoção na cotação;
  - menor preço sem acúmulo e soma com "acumula";
  - meio a meio;
  - vitrine com preço riscado, selos e entrega grátis;
  - promoções do pedido;
  - conferência de categorias, itens e tamanho;
- unidade, em `promocoes-do-pedido.test.ts` (8 testes):
  - pares da 2ª pizza, com quantidade e ordem;
  - borda fora da conta e valor fixo;
  - escolha do menor total com a promoção do item;
  - acúmulo;
  - entrega grátis com desconto;
  - pedido mínimo;
  - nada muda depois da confirmação;
- integração: grava e lê vigência e alvo, cota com o banco, pausa e apaga;
- pela API, no ambiente local (`docker compose`):
  - preço fixo sem tamanho recebe 422;
  - Calabresa G a R$ 39 + Marguerita G: R$ 73,50, porque a 2ª pizza vale mais que a promoção;
  - com mais uma Calabresa G: R$ 112,50, uma em par e outra a R$ 39, e a entrega fica grátis;
- pelo navegador (Chrome sem janela):
  - aviso, filtro, selos e preço riscado na LJ-01;
  - "De R$ 49,00" na LJ-02;
  - sacola com desconto, entrega grátis e economia de R$ 39,50;
  - PN-02: criar (com o erro do servidor aparecendo), pausar e apagar pela tela;
  - sem erro no console.

Total: 116 testes de unidade e 12 de integração.

**Dados de exemplo:** a loja local ficou com três promoções, para mostrar a tela. A Forneria pausa ou apaga pelo painel:
- "2ª pizza com 50%", nas tradicionais e especiais, todo dia;
- "Entrega grátis acima de R$ 100", todo dia;
- "Sexta da Calabresa": Calabresa G por R$ 39 às sextas.

**Pendências desta parte:**

| Pendência | Quando |
|---|---|
| Combos no filtro "Promoções e combos" | ✅ Parte 3 (§13) |
| A comanda da cozinha e a mensagem do entregador não mostram as promoções; o valor a cobrar já vem certo | Rodada 4 (cozinha) e 5 (entrega) |
| Relatório de quanto cada promoção vendeu e quanto custou em desconto | Com o módulo de relatórios (RF-87) |

## 13. Cardápio novo, parte 3 — combos (20/11/2026)

Última parte do cardápio novo (RF-81, SRS §3.2.1.5). Com ela, RF-81 a RF-83 estão de pé.

**O que roda:**

| Tela | O que faz |
|---|---|
| **LJ-01** | Seção **Combos** no topo do cardápio, com aba própria. Card com selo "Combo", preço fechado ("a partir de" quando algum item tem acréscimo) e preço riscado quando há de/por. A busca acha o combo pelo nome e pela descrição. O filtro "Promoções e combos" mostra os combos; filtro de etiqueta os esconde (combo não tem etiqueta) |
| **LJ-02 do combo** | Folha `MontarCombo` com uma escolha por vaga ("Pizza grande", ou "Pizza grande 1" e "2"). Mostra o tamanho do grupo e o acréscimo de cada item. Depois do sabor, abre o meio a meio (2º sabor do mesmo grupo) e a borda. Grupo com um item só já vem escolhido. A prévia do preço segue a regra do servidor, e o botão avisa o que falta escolher |
| **LJ-03 / LJ-04** | A linha mostra o nome do combo e, embaixo, um item escolhido por linha ("Calabresa / Guadalupe (Grande) · Catupiry", "Coca-Cola 2 L") |
| **PN-02** | Aba **Combos** no painel. Lista em cartões com preço, resumo dos grupos, situação ("Valendo agora", "Fora do horário", "Pausado", "Fora da loja") e o aviso do grupo sem item disponível. O formulário tem nome, preço, descrição, foto, os grupos (nome, quantos escolhe, tamanho, categorias ou itens e acréscimo por item) e "Quando vale". Na tela **Promoções**, o "Vale para" do preço promocional passou a oferecer os combos |

**Mudanças em relação ao projeto:**

| # | Mudança | Motivo |
|---|---|---|
| CO-D36 | **O combo faz parte do agregado Cardápio** (`Combo`, migração `0006`), até 20 por loja e 6 grupos por combo, cada grupo com 1 a 10 escolhas. Os grupos ficam em jsonb dentro do combo | O grupo é parte do combo (objeto de valor), sem vida própria; o Cardápio já confere categorias e itens |
| CO-D37 | **A "validade" do combo é a mesma vigência das promoções**: dias da semana, horário e período, mais pausar e retomar | O combo de almoço ou de fim de semana sai com o mesmo cadastro; uma regra só para a loja aprender |
| CO-D38 | **Grupo com pizza exige o tamanho**; os itens oferecidos são os das categorias e da lista que têm esse tamanho | Sem tamanho, o preço fechado ficaria igual para P e G |
| CO-D39 | **Preço do combo = preço fechado (ou o de/por) + acréscimos + borda e extras.** No meio a meio, o acréscimo segue a regra da loja: o maior, ou a média | Regras 2 e 3 da SRS. A regra do meio a meio já é a que o cliente conhece nas pizzas avulsas |
| CO-D40 | **O combo não entra nos pares da 2ª pizza** | O preço do combo já é fechado; somar a 2ª pizza daria desconto em cima de desconto |
| CO-D41 | **Promoção de/por num combo só vale sem tamanho**, e apagar o combo tira ele das promoções | O tamanho já vem do grupo do combo |

**Decisões técnicas:**

| # | Decisão | Motivo |
|---|---|---|
| CO-T25 | A vigência saiu para `cardapio/dominio/vigencia.ts` (`valeNaVigencia`, `validarVigencia`), usada por `Promocao` e `Combo` | Uma implementação só para dias, horário depois da meia-noite e período |
| CO-T26 | A Fachada do Cardápio ganha `cotarCombo(idCombo, escolhas)`. O Pedidos guarda a linha do combo como as outras: `idItem` é o id do combo, e as escolhas ficam em `linha_item.componentes` (jsonb) | Preço e escolhas congelados (regra 5) sem tabela nova no Pedidos |
| CO-T27 | `LinhaDeItem.detalhes()` dá o que vai embaixo do nome: as escolhas do combo ou as opções do item. A comanda da cozinha usa esse método | Regra 6: a cozinha vê o combo desmembrado, com o nome do combo no título |
| CO-T28 | Os formatos e o bloco "Quando vale" das telas de promoções e combos foram para `telas/PainelComum.tsx` | As duas telas usam a mesma vigência |

**Testes desta parte:**
- unidade, em `combo.test.ts` (7 testes):
  - preço fechado, borda e componentes;
  - acréscimo e meio a meio pelas duas regras da loja;
  - grupo com duas escolhas;
  - escolha fora do grupo, tamanho escolhido à parte e combo fora do horário;
  - validação do cadastro;
  - vitrine e combo que sai quando um grupo fica sem item;
  - de/por no combo, e apagar o combo tira ele da promoção;
- unidade, em `promocoes-do-pedido.test.ts` (2 testes): a comanda da cozinha com o combo desmembrado, e o combo fora da 2ª pizza;
- integração: grava os grupos e a vigência, cota as escolhas com o banco, pausa e apaga;
- pela API, no ambiente local:
  - grupo de pizza sem tamanho recebe 422;
  - Calabresa / Guadalupe G com borda Catupiry e Coca-Cola 2 L: R$ 55 + R$ 15 (acréscimo da Guadalupe) + R$ 10 = R$ 80;
  - faltar um grupo recebe 422;
- pelo navegador (Chrome sem janela):
  - aba e seção Combos no topo;
  - folha do combo: aviso do que falta, meio a meio, borda e botão "Adicionar · R$ 80,00";
  - sacola com um item por linha;
  - PN-02: lista e edição;
  - combos no formulário de promoção;
  - sem erro no console.

Total: 125 testes de unidade e 13 de integração.

**Dados de exemplo:** a loja local ficou com o "Combo Família" (1 pizza grande, Especial + R$ 15, e 1 refrigerante 2 L por R$ 55). Hoje ele está **fora da loja**, porque os dois refrigerantes 2 L estão marcados como esgotados no painel; volta sozinho quando um deles for desmarcado. Para o teste, a Coca-Cola 2 L foi liberada e depois marcada como esgotada de novo.

**Pendências desta parte:**

| Pendência | Quando |
|---|---|
| Ordem dos combos na loja: hoje é a de cadastro | Se a Forneria pedir |
| O KDS ainda não existe; a comanda já sai com o combo desmembrado | Rodada 4 (cozinha) |

## 14. Rodada 4, parte 1 — cozinha por fases e tempo real (20/11/2026)

No início da rodada, o dono do produto pediu telas **muito intuitivas para os trabalhadores** e uma cozinha que cada loja organize do seu jeito. Ele decidiu:
- **fases configuráveis**, cada uma com a sua tela;
- **fila única por fase** por enquanto, com outras formas de dividir o trabalho depois;
- a **fase que envia ao entregador** escolhida pela loja;
- o **lançamento manual logo depois da cozinha**.

Ficou registrado na SRS §3.2.1.2 (regras 8 a 11, RF-89 a RF-91) e no artefato 15 §7.

**O que roda:**

| Tela | O que faz |
|---|---|
| **KD-01** (`/cozinha`) | Escolha da estação, tela de cada fase, visão geral, prontos e "A caminho", em tempo real, no tema grafite. Detalhes no artefato 15 §7 |
| **PN-05** (`/painel/cozinha`) | Fases da produção e links das telas |
| **LJ-04** | Status ao vivo pelo WebSocket, com a releitura de 60 s como reserva |

**Mudanças em relação ao projeto:**

| # | Mudança | Motivo |
|---|---|---|
| CO-D42 | **As etapas fixas Preparando/NoForno saíram.** A `FilaDeProducao` tem as fases da loja (`FaseDeProducao`: nome, tempo previsto, envia ao entregador). Cada comanda copia o roteiro de fases quando entra (migração `0007`) | Decisão de 20/11: cada loja organiza a cozinha do seu jeito; a configuração nova não mexe em pedido já na cozinha |
| CO-D43 | **Dois toques por fase**: "Começar" e concluir. Concluir passa o pedido para a próxima fase como "Aguardando"; a última fase deixa pronto | O "Começar" é o que marca quem pegou o pedido na fila única e mede o tempo real de cada fase (RF-21) |
| CO-D44 | **O toque leva o que o tablet mostrava** (fase e ação). Se outro tablet já mexeu no pedido, o servidor recusa com "já foi atualizado em outro tablet" | Fila única com mais de uma pessoa na mesma fase, sem avanço duplo |
| CO-D45 | **O cronômetro do ticket conta a situação atual**: desde a chegada à fase (aguardando) ou desde o "Começar" (em andamento), e o SLA é o tempo previsto da fase | É o que a estação precisa ver; o tempo total do pedido fica para os relatórios |

**Decisões técnicas:**

| # | Decisão | Motivo |
|---|---|---|
| CO-T29 | **Tempo real por Socket.IO** (DA-01), em `/api/tempo-real`, embaixo do `/api` para o Caddy repassar sem regra nova. `CanalTempoReal` no comum, assinado pelo `GatewayTempoReal`. Salas por loja (`fila:<tenant>`) e por pedido (`pedido:<id>`) | O artefato 18 §5 já previa o canal e o gateway; os pacotes `@nestjs/websockets`, `@nestjs/platform-socket.io` e `socket.io` (API) e `socket.io-client` (web) entraram nesta rodada |
| CO-T30 | **O aviso só diz que mudou**; a tela busca os dados pela API | A API confere o restaurante e o acesso; o WebSocket não carrega dado de cliente |
| CO-T31 | **Os controladores avisam depois de gravar**: a Cozinha a cada mudança na fila, e o Pedidos quando o status muda (confirmado, Pix aprovado, pronto). O Pedidos assina `PedidoPronto` | O aviso nunca chega antes da gravação; o status do pedido continua sendo só do Pedidos |
| CO-T32 | No Ciclo 1, **a loja da fila é o próprio restaurante** (uma loja por tenant). A posição continua da maior já usada, mesmo depois que os pedidos antigos saíram da fila | A posição é única por fila no banco |
| CO-T33 | Tocar ao mesmo tempo em pedidos diferentes dá conflito de versão na fila; o controlador **repete até 3 vezes** | A fila é um agregado só; a repetição resolve sem o operador perceber |
| CO-T34 | O teste de integração do fluxo do Pix passou a **esperar a mudança por até 5 s** | O distribuidor da API rodando no Docker pode pegar o evento antes do teste |

**Testes desta parte:**
- unidade, em `fila-de-producao.test.ts` (9 testes):
  - ordem de chegada com canal;
  - evento repetido;
  - posição que continua;
  - dois toques por fase até pronto;
  - fila única com dois tablets;
  - tempo real de cada fase e atraso;
  - troca de fases sem mexer em quem já está na fila;
  - validação das fases;
  - despacho dos prontos;
- integração, em `repositorio-de-filas.integracao.test.ts` (4 testes): fases, roteiro e etapas gravados; outbox do pronto; despacho e posição; inbox; conflito de versão;
- pela API, com um cliente Socket.IO ouvindo:
  - pedido em dinheiro confirmado entra na fila;
  - os quatro toques levam a "Pronto";
  - o toque repetido de outro tablet recebe 422;
  - o pedido passa a Pronto, e chegaram 7 avisos da fila e os do pedido (EmProducao, Pronto);
- pelo navegador, com dois tablets abertos (Preparo e Forno) e o acompanhamento do cliente:
  - o pedido novo aparece e pisca no Preparo sem recarregar;
  - o Forno mostra "A caminho";
  - depois de "Enviar para Forno", o pedido aparece no Forno;
  - "Pronto" leva o pedido para a faixa de prontos;
  - o cliente vê "Pronto para retirar";
  - sem erro no console.

Total: 126 testes de unidade e 17 de integração.

**Ferramentas de teste (pedido do dono do produto, 20/11):**

| # | O que | Motivo |
|---|---|---|
| CO-D46 | **O pedido guarda o canal de origem** (`Site`, `Balcão`, `Telefone`, `WhatsApp`; migração `0008`). A loja online é sempre `Site`; só o painel marca os outros (`PUT /api/pedidos/:id/canal`). A comanda leva o canal para a cozinha | Regra 11 da fila; é a base do lançamento manual (UC06), que vem a seguir |
| CO-T35 | **Aba Testes no painel** (`/painel/testes`, só no ambiente local, como todo o painel sem login). Gera 1, 3, 5 ou 10 pedidos com itens sorteados do cardápio (tamanho, meio a meio, borda, observação, combo). Escolhe entrega ou retirada, dinheiro (às vezes com troco), Pix já pago ou Pix esperando, o canal e o ritmo (de uma vez, ou um a cada 5 ou 20 s). Os pedidos passam pelo mesmo caminho da loja. "Esvaziar a cozinha" tira todos os pedidos das telas, sem mudar o status deles | Testar a cozinha e o tempo real sem montar pedido à mão |
| CO-T36 | **Pix simulado no ambiente local**: o `.env` local voltou a `PIX_GATEWAY=simulado` (as chaves do Mercado Pago continuam lá). Para testar o Mercado Pago de novo, troca para `mercado-pago` e abre o túnel (§10) | O teste com o Mercado Pago real precisa do túnel aberto |

Teste pelo navegador: "Esvaziar a cozinha" tirou 4 pedidos. Depois, 5 pedidos misturados: os de dinheiro e de Pix pago entraram na cozinha, e o do telefone mostra "Pedido do Telefone". Os de Pix esperando ficaram fora, como devem. Total: 128 testes de unidade e 17 de integração.

**Pendências desta parte:**

| Pendência | Quando |
|---|---|
| Fila do painel (PN-03) e retirada no balcão, que tira o pedido da faixa de prontos | Rodada 4, parte 2 |
| Botão "Enviar ao entregador" na estação que envia | Rodada 5 |
| Mudar a posição e o tempo de um pedido (RF-71, RF-72) | ✅ Feito em 01/12/2026 (§28) |
| Separar por categoria ou atribuir a um preparador (RF-91) | Fase 2 |
| Pedidos confirmados antes desta rodada não entraram na fila (os eventos já tinham sido entregues sem a cozinha) | Só no ambiente local; não afeta produção |

## 15. Rodada 4, parte 2 — fila do balcão e retirada (24/11/2026)

Fecha o ciclo do pedido de retirada: o balcão vê a fila do dia e marca a retirada. A cozinha tira o pedido dos prontos, e Pagamentos registra o dinheiro recebido.

**O que roda:**

| Tela | O que faz |
|---|---|
| **PN-03** (`/painel/fila`, aba **Fila**, antes apagada) | Lista com detalhe (opção C). Filtros com contagem: Em andamento, Esperando Pix, Na cozinha, Prontos e Concluídos hoje. Cada linha mostra número, cliente, tipo, canal, hora, a situação na cozinha (fase e se alguém começou), há quanto tempo e o valor. O detalhe mostra cliente com telefone, endereço, pagamento, itens com as escolhas do combo, descontos, taxa e total. Para pedido na cozinha, o botão "Cozinha: (próxima ação)" serve à cozinha sem tablet. Para retirada pronta: no dinheiro, o valor recebido (preenchido com o troco pedido ou o total) e o troco calculado; no Pix, um toque. Atualiza sozinha pelo tempo real |
| **LJ-04** | Retirada concluída aparece como "Retirado" |
| **PN-06** (Testes) | Botão "Encerrar pedidos de teste": encerra como cancelados os pedidos em andamento e esvazia a cozinha, para começar do zero |

**Mudanças em relação ao projeto:**

| # | Mudança | Motivo |
|---|---|---|
| CO-D47 | **A fila do painel junta dois módulos na tela**: a lista vem do Pedidos (`GET /api/painel/pedidos`, em andamento e os do dia) e a situação na cozinha vem da Cozinha (`/api/cozinha/fila`), unidas pelo id do pedido | Cada módulo continua dono dos seus dados; a tela é o coordenador (artefato 18 §5) |
| CO-D48 | **A situação do pagamento na lista é deduzida** do status do pedido e da forma: dinheiro "a receber" até a retirada, "recebido" depois; Pix "esperando" antes da cozinha e "pago" depois | Evita consultar Pagamentos pedido a pedido a cada atualização |
| CO-D49 | **O balcão também avança a cozinha** pelo detalhe do pedido, com a mesma proteção da fila única | Cozinha pequena, ou tablet fora do ar |

**Decisões técnicas:**

| # | Decisão | Motivo |
|---|---|---|
| CO-T37 | `POST /api/pedidos/:id/retirada` chama `Pedido.registrarRetirada` (que confere valor e troco) e publica `PedidoRetirado` com o valor recebido e o troco. A Cozinha despacha o pedido dos prontos; Pagamentos passou a assinar eventos (`AssinanteDeEventosDePagamentos`, com inbox) e registra o recebimento no dinheiro | O mesmo evento serve aos dois módulos; cada um com a sua inbox |
| CO-T38 | `Pedido.encerrarParaTeste()` e `POST /api/painel/testes/encerrar` (painel sem login, só local) | Os pedidos de teste de outros dias ficavam "em andamento" para sempre e enchiam a fila |

**Testes desta parte:**
- unidade: o encerramento de teste (carrinho e pedido entregue não mudam);
- integração, no `fluxo-do-pedido.integracao.test.ts`:
  - retirada antes de pronto é recusada;
  - o pedido aparece na lista do painel;
  - troco errado é recusado;
  - a retirada certa leva a "Entregue";
  - o toque repetido não publica de novo;
  - pelo distribuidor, o pagamento fica "Recebido";
- pelo navegador, dois pedidos de retirada prontos:
  - no dinheiro, com o campo vindo em R$ 100,00 e o troco de R$ 54,00, o pedido fica "Retirado", o pagamento "Recebido", e ele sai dos prontos da cozinha;
  - no Pix, um toque;
  - "Encerrar pedidos de teste" encerrou 15 pedidos antigos;
  - 3 retiradas geradas apareceram na fila, e "Cozinha: Começar" avançou o pedido;
  - sem erro no console.

Total: 129 testes de unidade e 18 de integração.

**Pendências:**

| Pendência | Quando |
|---|---|
| "Enviar ao entregador" (PN-04) na fila e na estação que envia | ✅ Feito em 25/11 (§17) |
| Mudar a posição e o tempo de um pedido na fila (RF-71, RF-72) | ✅ Feito em 01/12/2026 (§28) |
| Pix manual conferido pelo balcão (RF-42) | ✅ Feito em 25/11 no lançamento manual (§16) |

## 16. Lançamento manual — UC06 (25/11/2026)

O balcão lança no painel o pedido que chegou pelo telefone, pelo balcão ou por uma conversa do WhatsApp. O pedido segue as mesmas regras do site e entra na mesma fila. Decisões do dono do produto em 25/11/2026:
- a loja fechada aceita o lançamento, com confirmação;
- quatro formas de pagamento: dinheiro, Pix com código para o cliente, Pix já pago na chave da loja e cartão na entrega;
- o cliente é achado pelo telefone;
- pedido mínimo e taxa iguais aos do site.

### 16.1 Método: TDD, DDD e teste de regressão

Pedido do dono do produto em 25/11/2026, válido daqui em diante:

- **TDD.** Cada regra nova começa por um teste que falha (vermelho). Depois vem o código que o faz passar (verde) e, por fim, a arrumação.
- **Teste de regressão.** Todo erro encontrado ganha primeiro um teste que o reproduz. A correção vem depois, e o teste fica no projeto para o erro não voltar.
- **DDD.** As regras moram nos agregados (`Pedido`, `Loja`, `Pagamento`); o controlador só coordena. Os termos novos entraram no glossário ([02](02-glossario.md)) com o mesmo nome do código: lançamento manual, lançamento fora do horário, modalidade do cartão, fase de produção e estação.
- **Telas.** A lógica que dá para testar sem navegador saiu dos componentes para funções puras em `apps/web/src/regras/`, com Vitest.

### 16.2 O que roda

| Tela | O que faz |
|---|---|
| **PN-07** (`/painel/novo`, aba **Novo pedido**) | Cardápio com busca e combos à esquerda; montagem do item na mesma tela. À direita, canal, telefone (busca o cliente), nome, retirada ou entrega, itens, totais e as quatro formas de pagamento. "Falta informar…" mostra o que ainda falta. Detalhes no artefato 15 §8 |
| **PN-03** | Atalho "+ Novo pedido"; o pagamento na fila mostra "Pix na chave da loja · pago" e "Cartão de crédito · a receber" |
| **KD-01** | O ticket mostra o canal (Telefone, Balcão, WhatsApp), como já fazia desde a rodada 4 |

### 16.3 Regras no domínio

| Regra | Onde | Teste |
|---|---|---|
| Pix já pago na chave da loja só fora do site, e sem troco | `Pedido.definirPagamento`, `Pedido.definirCanal` | `lancamento-manual.test.ts` |
| Cartão na entrega exige crédito ou débito e não tem troco | `Pedido.definirPagamento`, `Pagamento.registrarRecebimento` | `lancamento-manual.test.ts`, `pagamento.test.ts` |
| Pix já pago nasce aprovado, e o pedido vai direto à cozinha | `Pagamento.criar`, `Pedido.registrarCobranca` | `pagamento.test.ts`, `lancamento-manual.test.ts` |
| Loja fechada: o site é recusado; o balcão aceita o aviso e o pedido fica marcado | `Loja.confirmar(pedido, agora, { foraDoHorario })` | `lancamento-manual.test.ts` |
| Retirada no cartão: o balcão só confirma que passou o cartão | `Pedido.registrarRetirada` | `lancamento-manual.test.ts` |
| O entregador cobra o total no cartão e leva a maquininha certa | `Pedido.resumoParaEntrega` | `lancamento-manual.test.ts` |

### 16.4 Mudanças em relação ao projeto

| # | Mudança | Motivo |
|---|---|---|
| CO-D50 | **O Pix manual do Ciclo 1 é só do balcão** e nasce `Aprovado`, sem passar por `AguardandoConferencia`. O atendente confere o comprovante no extrato antes de lançar | O comprovante chega pela conversa do WhatsApp e é conferido na hora. O anexo pelo site (RF-42 completo) vem depois |
| CO-D51 | **Cartão na entrega com modalidade obrigatória** (crédito ou débito). No recebimento, o valor é o total exato, sem troco | O entregador leva a maquininha certa, e a reconciliação separa crédito de débito |
| CO-D52 | **Lançamento fora do horário com confirmação**, marcado no pedido | Decisão do dono do produto: é uma exceção consciente e fica registrada |
| CO-D53 | **Cliente achado pelo telefone**, com o último endereço de entrega | Quem liga de novo não precisa ditar o endereço |

### 16.5 Decisões técnicas

| # | Decisão | Motivo |
|---|---|---|
| CO-T39 | Migração `0009`: as CHECKs de forma de `pedidos.pedido`, `pagamentos.pagamento` e `entregas.entrega` passam a aceitar as 4 formas; colunas `modalidade_cartao` e `fora_do_horario`; restrição `pedido_cartao_tem_modalidade` | O banco também recusa cartão sem modalidade |
| CO-T40 | `GET /api/painel/clientes/:telefone` (GuardaDoPainel). O `Telefone.de` normaliza o que foi digitado; cliente novo devolve nulo | O telefone é a chave do cliente no Ciclo 1 |
| CO-T41 | `POST /api/pedidos/:id/confirmacao` aceita `autorizarForaDoHorario`. O painel confirma sem ele; se vier `FORA_DO_HORARIO`, mostra o aviso do servidor e, aceito, reenvia | Quem decide se a loja está fechada é o servidor, não a tela |
| CO-T42 | As contas da sacola (taxa, entrega grátis, economia) saíram da `Sacola.tsx` para `regras/lancamento.ts` (`totaisDaSacola`), usada pela loja e pelo balcão; `pendenciasDoLancamento` lista o que falta | Uma conta só, com teste |
| CO-T43 | O carrinho do lançamento fica no servidor; o painel guarda só o id (`comanda:lancamento`) | Recarregar a página no meio do telefonema não perde os itens |
| CO-T44 | Limite de 15 s por teste de integração (era o padrão de 5 s) | O primeiro teste abre as conexões, e o do Pix espera o distribuidor até 5 s |

### 16.6 Erros encontrados e os testes de regressão

| Erro | Como apareceu | Teste que o reproduz | Correção |
|---|---|---|---|
| A busca do cliente com telefone inválido lançava exceção na hora, em vez de devolver uma promessa rejeitada | Integração | `fluxo-do-pedido.integracao.test.ts`, "busca o cliente pelo telefone" | `buscarCliente` passou a ser `async` |
| Para cliente novo, a API responde 200 sem corpo; o painel quebrava ao ler o JSON e não mostrava "Cliente novo." | Navegador | `apps/web/src/api.test.ts` | `pedir` lê o texto e trata corpo vazio |
| O aviso saía "A loja está fechada agora (fechada · abre hoje às 18:00)" | Navegador | `lancamento-manual.test.ts`, "o aviso diz quando a loja abre" | `Loja.confirmar` tira o "Fechada ·" do texto da situação |
| O teste do carrinho caiu pelo limite de 5 s | Integração | a própria suíte de integração | CO-T44 |
| No celular, as abas do painel quebravam em duas linhas e cortavam Cozinha e Testes; a montagem do item abria fora da vista | Navegador a 390 px | `apps/web/e2e/painel-celular.e2e.ts` (Playwright) | Faixa de abas rolável, sem quebra; a aba atual e a montagem rolam para a vista |
| A aba atual ficava 11% fora da tela quando a fonte da marca chegava depois do primeiro desenho | Playwright, de vez em quando; depois sempre, com a fonte atrasada 2 s no teste | `painel-celular.e2e.ts`, "abas do painel numa linha só" | A barra reposiciona a aba quando as fontes terminam de carregar |

Erros das rodadas anteriores que já têm teste de regressão:
- tokens `undefined` no tema (`tokens-do-tema.test.mjs`);
- componentes do combo emendados na sacola (`visao-do-pedido.test.ts`);
- estimativa de preparo depois de pronto (`situacao-do-pedido.test.ts`);
- na fila, "Dinheiro · —", o telefone cru e "5946 min" (`situacao-do-pedido.test.ts`, `formatos.test.ts`);
- promoção alterada depois da confirmação (`promocoes-do-pedido.test.ts`).

### 16.7 Verificado no navegador

Quatro lançamentos, um por forma de pagamento:
- **Telefone, entrega, cliente de volta, cartão de crédito.** O telefone preencheu o nome, o bairro (Jardim das Flores, R$ 10,00), a rua e o número. Sem a modalidade, apareceu "Falta informar crédito ou débito". Total R$ 53,00; foi direto à cozinha.
- **Balcão, retirada, cliente novo, Pix já pago.** Apareceu "Cliente novo.". Sem a caixa marcada, apareceu "Falta informar a conferência do comprovante do Pix". Foi direto à cozinha.
- **WhatsApp, retirada, Pix.** Apareceu o copia e cola; "Simular pagamento" levou o pedido à cozinha.
- **Loja fechada (horário trocado no banco e depois restaurado), dinheiro com troco para R$ 100.** O selo "Loja fechada agora" apareceu, e o aviso "A loja está fechada agora. Lançar mesmo assim?" foi aceito. O resultado mostrou "lançado com a loja fechada".

Também conferido:
- a fila mostra o atalho e os pedidos lançados com o canal;
- a 390 px, a página não tem rolagem lateral, as abas ficam numa linha e a montagem aparece ao tocar num item lá embaixo;
- o console não teve erros.

Total: 141 testes de unidade e 21 de integração na API, mais 21 no web e 3 de navegador.

**Testes de navegador (Playwright 1.65.0, 25/11/2026, a pedido do dono do produto).** Ficam em `apps/web/e2e/*.e2e.ts` e rodam contra a pilha do docker compose com o Chrome instalado na máquina (`channel: 'chrome'`, sem baixar navegadores), um teste por vez: `corepack pnpm --filter @comanda/web test:e2e`. Servem para o que o Vitest não alcança: layout, celular e fluxos entre telas. As saídas (`test-results/`, rastros) ficam fora do git.

### 16.8 Pendências

| Pendência | Quando |
|---|---|
| Pix manual pelo site, com o anexo do comprovante (RF-42 completo) | Depois do Ciclo 1 |
| Lançamento sem internet (curso alternativo do UC06) | Depois do Ciclo 1 |
| "Enviar ao entregador" (PN-04) na fila e na estação que envia | ✅ Feito em 25/11 (§17) |

## 17. Rodada 5, parte 1 — entrega pelo WhatsApp (25/11/2026)

O pedido de entrega pronto vai ao WhatsApp do entregador. O entregador abre o link no celular, sem login, e marca a saída. Depois dá baixa (dinheiro com troco, cartão ou já pago) ou registra que não conseguiu entregar. Decisões do dono do produto em 25/11/2026:
- **vários pedidos numa mensagem:** o operador marca os pedidos da saída e sai uma mensagem só, com um link por pedido;
- **entregadores guardados:** o primeiro envio pede nome e WhatsApp; depois o entregador é um botão;
- **insucesso volta à fila:** o pedido volta a Pronto, com o motivo em destaque, e pode ser reenviado;
- **forno e balcão enviam:** o aparelho do forno terá o WhatsApp da loja conectado.

O ponto de entrega (localização do cliente, RF-78 a RF-80) fica para a parte 2.

### 17.1 O que roda

| Tela | O que faz |
|---|---|
| **PN-04** (folha "Enviar ao entregador") | Abre na fila e na estação que envia. Mostra os prontos de entrega que ainda não saíram, com caixas para marcar; os entregadores guardados como botões e "+ Novo" (nome e WhatsApp); e "Trocar número ou tirar da lista". "Enviar pelo WhatsApp · N pedidos" abre o WhatsApp da loja com a mensagem pronta. Se o navegador bloquear a janela, aparece o botão "Abrir o WhatsApp" |
| **EN-01** (`/entrega/<token>`) | No celular, sem login: pedido, cliente, endereço, "Abrir rota", ligar e WhatsApp do cliente, itens e a cobrança numa linha. Uma ação por vez: "Saí para entrega"; depois "Entreguei" (no dinheiro, com o valor recebido e o troco calculado) ou "Não consegui entregar" (motivo em botões ou escrito). Fechada, fica só leitura |
| **PN-03** | Botão "Enviar ao entregador · N" no topo e no detalhe do pronto de entrega. Filtro novo "Na rua". A situação diz "Enviado a Marcos · esperando sair", "Com Marcos · saiu há 8 min" e "Entregue por Marcos". "Não entregue (Marcos): Cliente ausente" aparece em vermelho, com "Reenviar ao entregador" |
| **KD-01** | Na estação que envia (o forno, na Forneria) e na visão geral, cada pronto de entrega tem o botão grande "Enviar ao entregador", ou "Com Marcos" se já foi enviado |
| **LJ-04** | O cliente vê "Saiu para entrega" e "Entregue" sem recarregar (tempo real, já existente) |

### 17.2 Regras no domínio

| Regra | Onde | Teste |
|---|---|---|
| O link é a credencial: só o hash do token fica no banco, e o link expira quando a entrega fecha | `Entrega.criar`, `Entrega.exigirAberta` | `entrega.test.ts` |
| Baixa por forma: já pago (Pix ou Pix na chave da loja) sem valor; cartão com o valor exato e sem troco; dinheiro com o troco que fecha a conta | `Entrega.concluir` | `entrega.test.ts` |
| A mesma linha de cobrança vai na mensagem e na página | `oQueCobrar` | `entrega.test.ts` |
| Mensagem agrupada, saudação sem "da" ou "do" antes do nome da loja, e o link wa.me com o número do entregador | `mensagemDoEntregador`, `linkDoWhatsApp` | `mensagem-do-entregador.test.ts` |
| O entregador guardado troca nome e número, sai da lista e volta quando recebe de novo pelo mesmo número | `Entregador` | `entregador.test.ts` |
| "Não consegui entregar" devolve o pedido a Pronto com o motivo; a nova saída apaga o aviso; evento repetido ou atrasado não muda nada; entregue não volta | `Pedido.registrarEntregaNaoFeita`, `Pedido.registrarSaida(idEntrega)` | `entrega-do-pedido.test.ts` |
| Só uma entrega aberta por pedido; só pedido de entrega pronto sai | `ControladorDeEntregas.enviarEntregas`, índice `entrega_uma_aberta_por_pedido`, `Pedido.resumoParaEntrega` | `fluxo-da-entrega.integracao.test.ts` |

### 17.3 Mudanças em relação ao projeto

| # | Mudança | Motivo |
|---|---|---|
| CO-D54 | **Envio agrupado:** `enviarEntregas(idsPedidos, entregador)` cria uma Entrega por pedido e uma mensagem só (até 8 pedidos). O DC-22 previa um pedido por envio | Pizzaria manda vários pedidos por saída (decisão de 25/11/2026) |
| CO-D55 | **Entregadores guardados**, com `ativo` e `ultimo_envio_em`: os botões vêm do último usado para o mais antigo. O mesmo WhatsApp reaproveita o registro | Envio em um toque; tirar da lista não apaga o histórico |
| CO-D56 | **Reenvio depois do insucesso:** sai o `UNIQUE(pedido_id)` da entrega; entram os índices "uma aberta por pedido" e "um sucesso por pedido". O Pedido guarda `entregaNaoFeita` (id da entrega, motivo e quando) | O pedido não pode ficar perdido quando a entrega falha (decisão de 25/11/2026) |
| CO-D57 | **Os eventos da entrega levam `idEntrega`** (`EntregaIniciada`, `EntregaConcluida`, `EntregaMalSucedida`) | Separa a saída de um reenvio da tentativa que já falhou |
| CO-D58 | **Cartão na entrega tem baixa própria** (`RecebidoCartao`), e a cópia do resumo guarda a modalidade | A reconciliação separa dinheiro e cartão, e o entregador leva a maquininha certa |
| CO-D59 | **A cozinha não recebe o pedido de volta no insucesso**: o reenvio sai do balcão | A pizza volta fisicamente ao balcão com o entregador |

### 17.4 Decisões técnicas

| # | Decisão | Motivo |
|---|---|---|
| CO-T45 | Módulo `entregas` no monólito: `RepositorioDeEntregas` (Kysely, bloqueio otimista por versão), `ControladorDeEntregas` e `RotasDeEntregas`. Pedidos virou `@Global` e oferece a `FachadaDePedidos` (`resumoParaEntrega`) pelo token `FACHADA_DE_PEDIDOS` | Regra R1: Entregas não importa nada de Pedidos |
| CO-T46 | Os resumos são pedidos ao Pedidos **antes** da transação de Entregas | Regra R6: nenhuma transação de um módulo fica esperando outro |
| CO-T47 | Rotas do entregador sem login (`/api/entregas/:token`, `/saida`, `/baixa`, `/insucesso`), com token conferido pelo formato antes de ir ao banco. As do envio e dos entregadores ficam no painel (GuardaDoPainel) | RF-76; o link é a credencial |
| CO-T48 | Os links da mensagem usam o endereço da loja como o navegador a vê (`X-Forwarded-Proto` e `Host`, repassados pelo Caddy) | O restaurante já é resolvido pelo mesmo Host |
| CO-T49 | O painel abre a janela do WhatsApp no próprio toque e só depois troca o endereço pelo wa.me; se o navegador bloquear, mostra o botão "Abrir o WhatsApp" | O navegador só deixa abrir janela no toque, e a chamada à API vem antes do link |
| CO-T50 | Migração `0010`: entregador com `ativo` e `ultimo_envio_em`; entrega com `cartao` e os índices parciais; baixa com `RecebidoCartao` e as regras de valor; pedido com `entrega_nao_feita_*` | CO-D54 a CO-D58 |
| CO-T51 | Regras de tela em `apps/web/src/regras/entrega.ts` (`baixaDoEntregador`, `valorSugerido`, `podeEnviar`, `entregaNaFila`) e `centavosDe` em `regras/formatos.ts` | Testáveis no Vitest, sem navegador |

### 17.5 Erros encontrados e os testes de regressão

| Erro | Como apareceu | Teste que o reproduz | Correção |
|---|---|---|---|
| Na entrega, o Pix já pago na chave da loja caía no ramo do dinheiro e gravava a baixa "RecebidoDinheiro" de R$ 0,00 | Escrevendo os testes da rodada (teste antes do código) | `entrega.test.ts`, "Pix já pago na chave da loja: baixa como já pago" | `Entrega.concluir` trata Pix e Pix na chave da loja como já pagos |
| Na retirada no balcão, o cartão e o Pix na chave da loja apareciam como "Pago pelo Pix: é só entregar", e no cartão ainda falta passar a maquininha | Lendo a fila para encaixar o envio | `situacao-do-pedido.test.ts`, "Retirada no balcão" | `retiradaNoBalcao`: "Passe R$ 46,00 no débito e entregue." |

### 17.6 Verificado no navegador (Playwright)

`apps/web/e2e/entrega.e2e.ts` monta pela API um pedido de entrega pronto na cozinha e intercepta o wa.me, para ler a mensagem sem sair da máquina:
- **envio, saída e baixa:**
  - a fila envia ao entregador novo e o WhatsApp abre para 5531955550000;
  - a mensagem traz o pedido, o cliente e "troco para R$ 100,00";
  - no celular, o link mostra o pedido; depois de "Saí para entrega", o valor vem preenchido com R$ 100,00 e o troco é calculado;
  - "Entreguei" fecha a entrega e o link vira só leitura;
  - a API mostra Entregue e Recebido, e a fila, "Entregue por Moto E2E";
- **insucesso:**
  - no cartão de débito, a mensagem diz "Levar a maquininha";
  - "Não consegui entregar" com "Cliente ausente" leva o pedido de volta a Pronto;
  - a fila mostra "Voltou sem entregar: Cliente ausente" e "Reenviar ao entregador";
- **estação que envia:** o forno mostra "Enviar ao entregador" no pronto, e a folha abre com o pedido marcado e o entregador guardado.

Total: 157 testes de unidade e 28 de integração na API, mais 29 no web e 6 de navegador.

### 17.7 Pendências

| Pendência | Quando |
|---|---|
| Ponto de entrega: "Usar minha localização" ou link do Maps na sacola, salvo e sugerido; rota para o ponto no Maps e no Waze (RF-78 a RF-80) | ✅ Feito em 25/11 (§18) |
| O link de rota busca o endereço em texto, sem a cidade; o Maps procura perto de quem abre | Resolvido quando o cliente marca o ponto (§18); sem ponto, continua assim |
| Página única da saída inteira, com a ordem das paradas | Depois, se a loja pedir |
| Modos automáticos de envio (API oficial e cliente não oficial, RF-77) | Fase 2 |
| Cancelar o pedido que voltou sem entregar, com estorno (UC08) | Ciclo 2 |

## 18. Rodada 5, parte 2 — ponto de entrega (25/11/2026)

O cliente marca onde quer receber o pedido, e o entregador chega pelo Maps ou pelo Waze até o ponto, não só até o endereço em texto (RF-78 a RF-80, SRS §3.2.1.4). Decisão do dono do produto em 25/11/2026: o balcão também cola a localização que o cliente mandou pela conversa do WhatsApp, e a busca pelo telefone traz o último ponto.

### 18.1 O que roda

| Tela | O que faz |
|---|---|
| **LJ-03** (sacola) | Abaixo do endereço, "Localização para o entregador (opcional)". "Usar minha localização" pede a permissão só no toque; logo abaixo, "ou cole o link do Google Maps". Marcado, mostra "✓ Localização marcada (± 15 m)", "Ver no mapa" e "Remover". Com precisão pior que 100 m, avisa e sugere o link. Sem permissão ou sem sinal, explica e oferece o link. No próximo pedido, no mesmo aparelho, pergunta "Entregar no mesmo lugar?" com o endereço e a localização. Se a rua, o número ou o bairro mudarem, o ponto deixa de valer: "O endereço mudou: marque a localização de novo." |
| **PN-07** (lançamento manual) | O campo "Link do Google Maps (a localização que o cliente mandou)", **sem o botão de GPS**: no balcão, o GPS daria a localização da loja. A busca pelo telefone preenche o último ponto junto com o endereço |
| **PN-03** | No detalhe do pedido, "Ver no mapa · Localização marcada (± 15 m)", em vermelho quando aproximada |
| **EN-01** | Com o ponto: "Rota no Maps" e "Rota no Waze" até ele, e "Localização aproximada (± 350 m): confirme com o cliente". Sem o ponto: "Abrir rota", que busca o endereço em texto. Fechada a entrega, nenhuma rota aparece |
| **Mensagem ao entregador** | "Rota:" até o ponto, mais "Waze:" e o aviso de aproximada, quando é o caso |

### 18.2 Regras no domínio

| Regra | Onde | Teste |
|---|---|---|
| Latitude e longitude com 6 casas (cerca de 10 cm), precisão em metros; fora do mapa e (0, 0) são recusados | `PontoDeEntrega.de` (núcleo comum) | `ponto-de-entrega.test.ts` |
| Pior que 100 m é aproximado (regra 4); do link do Maps não vem precisão | `PontoDeEntrega.aproximado` | `ponto-de-entrega.test.ts` |
| Rota até o ponto no Maps e no Waze, pelos endereços públicos, sem chave de API (regra 8) | `PontoDeEntrega.linkDoMaps`, `linkDoWaze` | `ponto-de-entrega.test.ts` |
| O link colado: coordenadas digitadas; link do Google Maps com o alfinete (`!3d!4d`, que vale mais que o centro do mapa), com `@lat,lng` ou com a localização na consulta (`q`, `query`, `destination`); links do Waze e do Apple Mapas; link curto (`maps.app.goo.gl`) para o servidor abrir; link só com o nome do lugar é recusado com a explicação | `lerPontoDoTexto` | `leitura-do-ponto.test.ts` |
| O link curto é aberto seguindo cada redirecionamento à mão, só para https do Google, com tempo limite de 4 s e no máximo 5 saltos | `ResolvedorDeLinkCurto` | `resolvedor-de-link-curto.test.ts` |
| O ponto vai com o endereço; sem ponto, o pedido segue só com o endereço (regras 1 e 2) | `EnderecoDeEntrega`, `Pedido.definirEntrega`, `Pedido.resumoParaEntrega` | `entrega-do-pedido.test.ts` |
| Fechada a entrega, a página não mostra mais o ponto nem a rota (regra 7) | `Entrega.visao` | `entrega.test.ts` |

### 18.3 Mudanças em relação ao projeto

| # | Mudança | Motivo |
|---|---|---|
| CO-D60 | **`PontoDeEntrega` no núcleo comum** (`comum/dominio`), ao lado de `Quantia` e `Telefone`: Pedidos guarda e Entregas monta a rota com o mesmo objeto de valor. Entre os módulos, o ponto viaja como `PontoNoMapa` (contratos) | Regra R1: nenhum módulo importa o interior de outro |
| CO-D61 | **O balcão cola o link, sem GPS** (decisão de 25/11/2026). A busca pelo telefone devolve o último ponto ao painel | O GPS do balcão marcaria a loja; o cliente manda a localização pela conversa |
| CO-D62 | **O ponto vale para o endereço em que foi marcado.** Mudou a rua, o número ou o bairro, a tela descarta e pede de novo | Ponto de um endereço antigo levaria o entregador ao lugar errado |
| CO-D63 | **"Entregar no mesmo lugar?" só pelo aparelho** (localStorage), antes do login (regra 7) | O servidor não devolve endereço nem ponto a quem só digitou um telefone no site |
| CO-D64 | **Aceita também Waze e Apple Mapas** no campo do link | Quem usa iPhone compartilha pelo Apple Mapas |

### 18.4 Decisões técnicas

| # | Decisão | Motivo |
|---|---|---|
| CO-T52 | `POST /api/localizacao/leitura` (sem login: a loja usa) devolve o ponto lido do texto. `PUT /api/pedidos/:id/entrega` aceita `ponto` (latitude, longitude e precisão) junto com o endereço | O cliente vê na hora se o link serviu |
| CO-T53 | O link curto é aberto pelo `ResolvedorDeLinkCurto`, atrás da porta `AberturaDeLinkCurto` do controlador, **fora da transação**. Nos testes de integração, um resolvedor falso | Regra R6; o teste não sai da máquina |
| CO-T54 | Migração `0011`: `latitude`, `longitude` (numeric(9,6)) e `precisao_m` em `pedidos.endereco_entrega` e na cópia de `entregas.entrega`, com as faixas válidas e "os dois ou nenhum" | — |
| CO-T55 | Componente `CampoDoPonto` para a sacola e o lançamento (`comGps`); regras de tela em `regras/ponto.ts` (`descreverPonto`, `pontoAproximado`, `linkParaVer`, `erroDaLocalizacao`, `pontoAindaVale`) | Testáveis no Vitest |
| CO-T56 | No Playwright, o GPS é simulado (`grantPermissions` e `setGeolocation`); sem a permissão, o Chrome nega, e o teste confere a mensagem | O caminho do erro também é testado |

### 18.5 Erros encontrados e os testes de regressão

| Erro | Como apareceu | Teste que o reproduz | Correção |
|---|---|---|---|
| Na sacola, o texto de "Ver no mapa" (link) ficava 8 px acima do de "Remover" (botão) | Captura de tela do celular | `ponto.e2e.ts`, que mede o centro do texto dos dois. A primeira versão do teste media as caixas, que coincidiam, e passava com o erro presente; corrigida para medir o texto | `.ponto__link` com `inline-flex` e o texto centralizado |

### 18.6 Verificado no navegador (Playwright)

`apps/web/e2e/ponto.e2e.ts` e um caso novo em `entrega.e2e.ts`:
- **sacola com GPS (± 15 m):**
  - o ponto chega à API e ao detalhe do painel;
  - no próximo pedido, no mesmo aparelho, aparece "Entregar no mesmo lugar? Rua do Ponto, 7 · Centro · com a localização marcada";
  - mudar o número descarta o ponto;
- **sem permissão:**
  - aparece a explicação;
  - o link só com o nome do lugar é recusado;
  - o link do WhatsApp Web marca o ponto;
- **balcão:**
  - não há o botão de GPS;
  - as coordenadas coladas marcam o ponto;
  - mudar o número pede de novo;
- **entregador:** com o ponto aproximado (± 350 m), aparecem "Rota no Maps", "Rota no Waze" e o aviso.

Total: 182 testes de unidade e 31 de integração na API, mais 34 no web e 10 de navegador.

### 18.7 Pendências

| Pendência | Quando |
|---|---|
| Mapa para o cliente arrastar o alfinete (regra 8) | Depois de escolher um provedor de mapas e avaliar o custo |
| Sugestão do endereço e do ponto pelo cadastro do cliente, com login (regra 7) | Rodada 6 (cadastro e login) |
| Taxa de entrega por distância a partir do ponto (RF-51) | Fase 2 |
| O link curto do Google Maps foi testado com um resolvedor falso; falta conferir com um link real, que só abre com internet | No próximo teste com a loja no ar |

## 19. Rodada 6, parte 1 — login da equipe e dos tablets (25/11/2026)

Até aqui, o painel e a cozinha só abriam porque o `.env` local liberava tudo. Agora pedem login sempre, inclusive na máquina do desenvolvedor. Decisões do dono do produto em 25/11/2026:
- **e-mail e senha** por pessoa, com senha temporária trocada no primeiro acesso; quem esquece pede ao gestor uma senha nova (sem serviço de e-mail);
- **papéis Gestor e Balcão** (as permissões ação por ação do RF-74 ficam para o Ciclo 2);
- **tablets da cozinha conectados por código** de 6 dígitos, sem senha na cozinha;
- **console para cadastrar restaurantes** (parte 2);
- **login do cliente depois.**

### 19.1 O que roda

| Tela | O que faz |
|---|---|
| **PN-00** (`/entrar`) | E-mail e senha. Com a senha temporária, "Crie a sua senha" antes de qualquer outra tela. Depois, volta para a tela de onde a pessoa veio (só caminhos do próprio site). "Esqueceu a senha? Peça ao gestor da loja uma senha nova." |
| **Barra do painel** | Mostra quem entrou e "Sair"; só as seções do papel. O balcão vê Fila e Novo pedido; se abrir uma página do gestor, vai para a fila |
| **PN-08** (`/painel/equipe`, só o gestor) | Pessoas: nome, e-mail, papel, situação ("Ativa", "Ainda não trocou a senha", "Fora da equipe"), "Gerar senha nova" e "Tirar da equipe". "Adicionar pessoa" com nome, e-mail e papel; a senha temporária aparece uma vez, com "Copiar". Tablets: "Conectar tablet" mostra o código de 6 dígitos (vale 10 minutos) e a lista dos conectados, com "Desconectar" |
| **KD-01** | Tablet sem conexão: "Conectar este tablet", com o código e o nome do tablet (opcional). Desconectado no painel, volta para essa tela |

### 19.2 Regras no domínio

| Regra | Onde | Teste |
|---|---|---|
| O que cada papel pode: Gestor tudo; Balcão fila, novo pedido, retirada, entregas e a cozinha pelo detalhe; Cozinha (tablet) a cozinha e o envio ao entregador | `pode` (núcleo comum) | `permissoes.test.ts` |
| Senha guardada só como hash (scrypt); 5 erradas seguidas bloqueiam por 15 minutos; a certa zera a contagem | `ContaDeAcesso.entrar` | `conta-de-acesso.test.ts` |
| Senha com pelo menos 8 caracteres, diferente da temporária e não fácil (lista das mais usadas, o próprio e-mail, um caractere repetido); depois do primeiro acesso, trocar pede a atual | `ContaDeAcesso.trocarSenha` | `conta-de-acesso.test.ts` |
| Senha nova pelo gestor desbloqueia e pede troca; conta desativada não entra | `ContaDeAcesso.gerarSenhaTemporaria`, `desativar` | `conta-de-acesso.test.ts` |
| E-mail único na loja; a loja nunca fica sem gestor ativo | `Tenant.criarAcesso`, `Tenant.desativarAcesso` | `tenant.test.ts` |
| Sessão de pessoa: 12 h desde o último uso, no máximo 7 dias; de tablet: 90 dias desde o último uso; renova no máximo a cada 5 minutos; token só no cookie, hash no banco | `Sessao` | `sessao.test.ts` |
| Código do tablet: 6 dígitos, 10 minutos, uso único, 5 erros invalidam | `CodigoDeConexao` | `sessao.test.ts` |
| Cada requisição: sem sessão 401; senha temporária 403; sem permissão 403; mudança vinda de outro site 403; aba Testes fora do ambiente local 404 | `decidirAcesso` | `acesso.test.ts` |

### 19.3 Mudanças em relação ao projeto

| # | Mudança | Motivo |
|---|---|---|
| CO-D65 | **Papéis Gestor e Balcão** na `ContaDeAcesso`, com nome, situação e bloqueio; o tablet não tem conta, conecta por código e ganha o papel Cozinha | Decisão de 25/11/2026 |
| CO-D66 | **Sessão no servidor** (`Sessao`), e não token assinado (JWT). Sair, desconectar o tablet, gerar senha nova e tirar da equipe derrubam o acesso na hora | Um tablet perdido ou uma pessoa que saiu não pode continuar com acesso até a sessão vencer |
| CO-D67 | **Equipe dentro do agregado `Tenant`**: a regra "a loja nunca fica sem gestor ativo" mora nele | É a invariante da equipe; a equipe de uma loja é pequena |
| CO-D68 | **Quem esquece a senha pede ao gestor**, que gera uma temporária nova; não há "esqueci a senha" por e-mail | Custo zero e sem serviço de e-mail (decisão de 25/11/2026). Se o único gestor esquecer, o provedor gera pelo console (parte 2) |
| CO-D69 | **Login vale também no ambiente local.** `PAINEL_SEM_LOGIN` virou `AMBIENTE_LOCAL` (o nome antigo ainda vale) e só libera o Pix simulado e a aba Testes | Testar o que vai para a internet |

### 19.4 Decisões técnicas

| # | Decisão | Motivo |
|---|---|---|
| CO-T57 | `@Exige(acao)` em cada rota do painel e da cozinha (`GuardaDeAcesso`), no lugar da `GuardaDoPainel`. A guarda pergunta à Plataforma pela porta `VerificadorDeSessao` (token `VERIFICADOR_DE_SESSAO`) e decide pela função pura `decidirAcesso` | Regra R1: nenhum módulo importa a Plataforma |
| CO-T58 | Cookie `comanda_sessao`: HttpOnly, SameSite=Lax, Secure no HTTPS; Max-Age de 7 dias (pessoa) ou 400 dias (tablet), mas quem vale é o vencimento no servidor. Mudanças conferem o cabeçalho Origin | O JavaScript da página não lê o token; pedido de outro site não passa |
| CO-T59 | E-mail desconhecido e senha errada têm a mesma resposta e o mesmo tempo (um scrypt de fachada); "acesso desativado" só aparece a quem acertou a senha | Ninguém descobre quem tem conta na loja |
| CO-T60 | Um código errado conta contra todos os códigos valendo da loja | Quem tenta adivinhar não sabe qual código existe |
| CO-T61 | Migração `0012`: `conta_acesso` com nome, `Balcao`, `ativa`, tentativas e bloqueio; tabelas `sessao`, `tablet` e `codigo_tablet`, todas com isolamento por tenant | — |
| CO-T62 | O tempo real só põe na sala da fila quem tem sessão com a fila ou a cozinha | O aviso só diz "a fila mudou", mas não é para qualquer um |
| CO-T63 | Gestor local criado pela carga inicial com `GESTOR_INICIAL_EMAIL` e `GESTOR_INICIAL_SENHA` (no `.env`, nunca no git, nunca no log) | Entrar no painel local e rodar os testes de navegador |
| CO-T64 | Playwright: um `globalSetup` entra como o gestor local e guarda a sessão em `apps/web/e2e/.sessao/` (fora do git); os testes de login abrem um navegador sem sessão | Todos os testes passam pelo login de verdade |

### 19.5 Erros encontrados e os testes de regressão

| Erro | Como apareceu | Teste que o reproduz | Correção |
|---|---|---|---|
| Na tela Equipe, as linhas de quem saiu da equipe deslocavam as colunas Papel e Situação 200 px para a direita | Captura de tela | `login.e2e.ts`, que confere a posição da coluna Papel em todas as linhas | Coluna das ações com largura fixa |

Nota de processo: a regra `decidirAcesso` e o teste dela foram escritos no mesmo passo, sem ver o teste falhar antes. As outras peças da rodada seguiram a ordem do TDD.

### 19.6 Verificado

- **HTTP:**
  - sem sessão, a fila do painel e a da cozinha respondem 401;
  - senha errada recebe "E-mail ou senha incorretos.";
  - login vindo de outro site: 403;
  - o cookie sai com HttpOnly e SameSite;
  - depois de sair, 401.
- **Navegador (`login.e2e.ts`):**
  - o painel sem login vai para `/entrar` e volta para a mesma tela;
  - o gestor cadastra uma pessoa do balcão, que troca a senha temporária (a fácil é recusada) e só vê Fila e Novo pedido;
  - a página de promoções leva o balcão para a fila;
  - tirada da equipe, a pessoa perde o acesso na hora;
  - o tablet recusa o código errado, conecta com o certo e volta para a tela do código quando o gestor desconecta.

Total: 209 testes de unidade e 38 de integração na API, mais 37 no web e 13 de navegador.

### 19.7 Pendências

| Pendência | Quando |
|---|---|
| Console do provedor: cadastrar restaurante e o gestor dele (UC20, CP-01 e CP-02), e gerar senha nova se o único gestor esquecer | ✅ Feito em 25/11 (§20) |
| Permissões ação por ação e o registro de quem alterou o quê (RF-74 completo) | O registro foi feito em 01/12/2026 (§29); as permissões ação por ação esperam a Forneria pedir (CO-D101) |
| ~~Limite de tentativas de login por endereço de rede (hoje o bloqueio é por conta)~~ | ✅ 27/11/2026 (§23) |
| Login do cliente (código por WhatsApp ou e-mail) | Depois, por decisão de 25/11/2026 |
| ~~A aba Testes aparece para o gestor também fora do ambiente local (a API responde 404)~~ | ✅ 27/11/2026 (§23) |

## 20. Rodada 6, parte 2 — console do provedor (25/11/2026)

O console é onde quem opera a plataforma cuida das lojas. Fica em `console.<domínio da plataforma>`; no ambiente local, `console.localhost:8080`. Decisões do dono do produto em 25/11/2026:
- **funções:** cadastrar a loja e o gestor (UC20), a lista das lojas, senha nova para o gestor e suspender ou reativar a loja (UC22);
- **login:** e-mail, senha **e o código do app autenticador**;
- **a configuração da loja (UC10)** vem logo depois, antes do Ciclo 2.

### 20.1 O que roda

| Tela | O que faz |
|---|---|
| **Entrar** (`/entrar`) | E-mail, senha e o código de 6 dígitos do app. No primeiro acesso, com a senha temporária, o código fica em branco |
| **Configurar** (`/configurar`, primeiro acesso) | 1. A senha própria. 2. O QR para o app autenticador (ou a chave em blocos de 4, para digitar) e o primeiro código, que liga o app |
| **Lojas** (`/`) | Todas as lojas: nome, endereço, contratante, situação (Suspensa em destaque), quantas pessoas, "sem gestor" quando é o caso, e desde quando |
| **CP-01** (`/lojas/nova`) | Nome da loja, contratante (razão social), CPF ou CNPJ e o endereço, sugerido pelo nome ("Pizzaria Bella" → `pizzaria-bella`) com o domínio fixo |
| **Loja** (`/lojas/<id>`) | Dados e endereços (site e painel); a equipe; **CP-02**, o acesso do gestor, com a senha temporária e o endereço do painel para repassar; "Gerar senha nova" para o gestor; "Suspender loja" e "Reativar loja" |

A conta do provedor nasce pelo terminal do servidor e é redefinida por ele, se o celular ou a senha se perderem:
- `node dist/ferramentas/provedor.js criar <e-mail> <nome>`;
- `node dist/ferramentas/provedor.js redefinir <e-mail>`.

A senha temporária aparece só nesse terminal.

### 20.2 Regras no domínio

| Regra | Onde | Teste |
|---|---|---|
| Código do app autenticador (TOTP, RFC 6238): HMAC-SHA1, 30 s, 6 dígitos; aceita o passo vizinho; o mesmo código não entra duas vezes | `codigoDoAutenticador`, `conferirCodigo` | `autenticador.test.ts`, com os vetores oficiais da RFC |
| Primeiro acesso só configura; configurado, entra com senha e código; 5 erros (senha ou código) bloqueiam por 15 min; redefinir desliga o app e gera senha temporária | `ContaDoProvedor` | `conta-do-provedor.test.ts` |
| Sessão do console: 1 h sem uso, no máximo 12 h; a de configuração vale 15 min e não abre o console | `SessaoDoConsole` | `conta-do-provedor.test.ts` |
| Endereço da loja: só letras minúsculas, números e hífen; os da plataforma (console, www, api…) não servem | `enderecoDaLoja` | `endereco-da-loja.test.ts` |
| Suspender e reativar; repetir não muda nada | `Tenant.suspender`, `Tenant.reativar` | `tenant.test.ts` |
| Regras de senha, iguais para a equipe e o provedor | `senha.ts` (`conferirSenhaNova`) | `conta-de-acesso.test.ts`, `conta-do-provedor.test.ts` |

### 20.3 Mudanças em relação ao projeto

| # | Mudança | Motivo |
|---|---|---|
| CO-D70 | **`TenantProvisionado` monta a loja nova nos módulos donos dos dados**: Pedidos cria a `Loja` com o horário vazio (fechada até o UC10) e Cardápio, o cardápio vazio. Cada um com a sua caixa de entrada | Regra R1 e EDA; sem horário, a Loja abriria sozinha |
| CO-D71 | **O tenant guarda o contratante (razão social) separado do nome da loja** (CP-01 · A e C) | O nome da loja é o que o cliente vê; a razão social é de quem paga |
| CO-D72 | **Conta do provedor fora das lojas** (`conta_provedor` e `sessao_provedor`, sem RLS), criada e redefinida só pelo terminal do servidor | Não há "esqueci a senha" pela internet para quem controla todas as lojas |
| CO-D73 | **O segredo do app fica cifrado** (AES-256-GCM) com a `CHAVE_DO_CONSOLE`, que só existe no ambiente | Quem copiar o banco não gera os códigos |
| CO-D74 | **Senha nova do gestor pelo console** encerra as sessões dele na loja | Resolve o caso do único gestor que esqueceu a senha |

### 20.4 Decisões técnicas

| # | Decisão | Motivo |
|---|---|---|
| CO-T65 | O resolvedor de loja deixa `/api/console/*` passar só no endereço `console.<DOMINIO_DA_PLATAFORMA>`; em qualquer outro, 404. No endereço do console, as rotas de loja também respondem 404 | O console não é de nenhuma loja |
| CO-T66 | Cookie `comanda_console`: HttpOnly, SameSite=Strict, 12 h, Secure no HTTPS; mudanças conferem o Origin. `GuardaDoConsole` só aceita a sessão completa | Acesso mais poderoso, sessão mais restrita |
| CO-T67 | Sem `CHAVE_DO_CONSOLE`, o console fica desligado (503) e a API sobe normalmente | Quem não usa o console não precisa da chave |
| CO-T68 | Migração `0013`: `tenant.contratante`, `conta_provedor` e `sessao_provedor` | — |
| CO-T69 | QR do app com a biblioteca `qrcode-generator` 2.0.4 (MIT, sem dependências), como imagem; a chave também aparece em blocos de 4 | Ler pelo celular; sem câmera, digitar |
| CO-T70 | Ambiente local: a carga inicial cria o provedor do `.env` (`PROVEDOR_INICIAL_EMAIL`, `_SENHA` e `_SEGREDO`) já com o app ligado; o teste de navegador calcula o código pelo segredo | Entrar no console local e testar sem celular |

### 20.5 Erros encontrados e os testes de regressão

| Erro | Como apareceu | Teste que o reproduz | Correção |
|---|---|---|---|
| Na lista do console, a marca da loja suspensa (borda à esquerda) empurrava o texto da linha 3 px | Captura de tela | `console.e2e.ts`, que confere onde começa o nome em cada linha | Sombra interna no lugar da borda |

### 20.6 Verificado

- **HTTP:**
  - o console no endereço da loja dá 404;
  - sem login, 401;
  - sem o código do app, "E-mail, senha ou código incorretos.";
  - com o código, a sessão abre, com SameSite=Strict;
  - rota de loja no endereço do console dá 404.
- **Terminal:** `provedor.js criar` gerou a conta; a senha temporária saiu só no terminal.
- **Navegador (`console.e2e.ts`):**
  - sem o código, o login é recusado; com o código, entra;
  - a lista mostra a Forneria;
  - a loja nova é criada com o endereço sugerido;
  - o acesso do gestor sai com o endereço do painel;
  - o gestor entra no painel da loja nova, troca a senha e chega à fila com o nome da loja;
  - a loja é suspensa, e "Reativar loja" aparece.
- **Primeiro acesso:** com um provedor criado pelo terminal (e apagado depois), a tela de configuração mostrou o QR e a chave em blocos.

Total: 231 testes de unidade e 44 de integração na API, mais 41 no web e 14 de navegador.

### 20.7 Pendências

| Pendência | Quando |
|---|---|
| Configurações da loja pelo gestor (UC10): horário, bairros e taxas, pedido mínimo, tempo de preparo, fechar na hora | ✅ Feito em 26/11/2026 (§21) |
| A suspensão leva até 1 minuto para valer (o resolvedor guarda o endereço por 60 s) | Aceito; rever se incomodar |
| ~~Limite de tentativas por endereço de rede, no console e no painel~~ | ✅ 27/11/2026 (§23) |
| Marca da loja (logo, cores, UC21) | Ciclo 2 |
| As lojas criadas pelos testes de navegador ficam no banco local (suspensas) | Limpeza local quando necessário |

## 21. UC10 — configurações da loja (26/11/2026)

O gestor passa a configurar a loja pelo painel, sem carga pelo terminal. Decisões do dono do produto em 26/11/2026:
- **pausar com volta sozinha:** 30 min, 1 h, 2 h ou até o próximo turno. A loja reabre sozinha no fim (ninguém esquece a loja fechada) e dá para reabrir antes. O site mostra "Pausada · volta às 20:30";
- **pedido mínimo:** um só para a loja;
- **tempo prometido:** o preparo mais o tempo até o bairro (ex.: 40 + 15 = 55 min, RF-22). Na retirada, só o preparo.

### 21.1 O que roda

| Tela | O que faz |
|---|---|
| **PN-09 · Loja** (`/painel/loja`) | **Pedidos agora:** a situação (aberta, pausada ou fechada), os botões de pausa e "Reabrir agora". **Horário:** os sete dias, de segunda a domingo, com um ou mais turnos por dia, "+ Turno", "Tirar" e "Repetir em todos". **Pedido mínimo e preparo.** **Bairros atendidos:** taxa, tempo até lá, "Editar", "Parar de atender" e "Voltar a atender", e o formulário para adicionar |
| Barra do painel | Aba "Loja" para o gestor (tudo) e para o balcão (só "Pedidos agora") |
| LJ-01 (cabeçalho) | A faixa de tempo pelos bairros: "50–65 min" |
| LJ-03 (sacola) | Com o bairro escolhido: "Chega em cerca de 55 min." Sem tempo de bairro: "Fica pronto em cerca de 40 min, mais o caminho até você." Só os bairros atendidos aparecem |
| LJ-04 (pedido confirmado) | O mesmo texto, com o tempo gravado no pedido |

### 21.2 Regras no domínio

| Regra | Onde | Teste |
|---|---|---|
| Pausa de 1 a 720 minutos ou até o próximo início de turno; acaba sozinha; "Reabrir agora" desfaz | `Loja.pausar`, `pausarAteOProximoTurno`, `retomar` | `configuracoes-da-loja.test.ts` |
| Situação com a pausa: dentro do horário, "Pausada · volta às 20:30" (ou "amanhã às", ou o dia da semana). A volta é o fim da pausa; se a loja estiver fechada nesse momento, é a abertura seguinte. Fora do horário, a pausa só aparece se passar da próxima abertura | `Loja.situacao`, `quandoNaLoja` | `configuracoes-da-loja.test.ts` |
| Pausada, o site é recusado; o balcão lança depois do aviso "A loja está fechada agora (volta às 20:30). Lançar mesmo assim?" | `Loja.confirmar` | `configuracoes-da-loja.test.ts` |
| Tempo prometido: preparo + tempo do bairro; na retirada, o preparo | `Loja.tempoEstimado` | `configuracoes-da-loja.test.ts` |
| Bairro: nome único (também contra um bairro parado), taxa não negativa, tempo de 0 a 180 min; alterar; parar de atender e voltar | `Loja.cadastrarZona`, `alterarZona`, `pararDeAtender`, `voltarAAtender`, `ZonaDeEntrega` | `configuracoes-da-loja.test.ts` |
| Bairro parado fora da sacola e da confirmação | `Loja.zonaQueAtende`, `Loja.confirmar` | `configuracoes-da-loja.test.ts` |
| Preparo de 5 a 180 minutos | `Loja.definirRegrasDeEntrega` | `configuracoes-da-loja.test.ts` |
| Horário montado pela tela, dia a dia; turnos que se sobrepõem são recusados, no mesmo dia ou quando o turno da noite invade o dia seguinte | `HorarioDeFuncionamento.dosDias`, `porDia` | `configuracoes-da-loja.test.ts` |
| Próxima abertura depois de agora | `HorarioDeFuncionamento.proximaAbertura` | `configuracoes-da-loja.test.ts` |
| Ações novas: `loja` (configurar, só o gestor) e `loja.pausar` (gestor e balcão) | `permissoes.ts` | `permissoes.test.ts` |

Durante o TDD, a regra da pausa fora do horário mudou. O primeiro teste esperava "Pausada · volta às 18:00" às 17h, com a loja fechada pelo horário e a pausa acabando na abertura. A regra ficou assim: nesse caso, vale o texto de sempre ("Fechada · abre hoje às 18:00"), porque a pausa não muda nada. Dois casos ganharam teste próprio:
- a pausa que passa do fim do turno volta na abertura seguinte;
- a pausa que passa da abertura avisa a hora da volta.

### 21.3 Mudanças em relação ao projeto

| # | Mudança | Motivo |
|---|---|---|
| CO-D75 | **A pausa é estado da Loja** (`pausadaAte`), com fim marcado, no lugar do "fechamento manual" do UC10 original | Decisão de 26/11/2026: ninguém esquece a loja fechada |
| CO-D76 | **`ZonaDeEntrega` ganha o tempo até o bairro e a marca de atendida.** Parar de atender não apaga o bairro | Os pedidos antigos apontam para o bairro (chave estrangeira) |
| CO-D77 | **O tempo prometido soma o bairro** (RF-22 completo na entrega). A visão do pedido diz se o tempo já inclui o caminho (`tempoIncluiCaminho`), para a tela escolher entre "Chega em" e "mais o caminho" | Decisão de 26/11/2026 |
| CO-D78 | **O balcão também pausa e reabre** (ação `loja.pausar`); configurar é do gestor (ação `loja`) | A correria acontece no balcão. Escolha feita na construção e confirmada pelo dono do produto em 26/11/2026 |
| CO-D79 | **`ControladorDaLoja`** no módulo Pedidos, separado do `ControladorDePedidos`, no mesmo repositório | A Loja é agregado do Pedidos; o UC10 tem controlador próprio, como o Larman indica por caso de uso |

### 21.4 Decisões técnicas

| # | Decisão | Motivo |
|---|---|---|
| CO-T71 | Migração `0014`: `zona_entrega.tempo_deslocamento_min` (0 a 180) e `ativa`; `loja.pausada_ate`; o preparo passa a ter faixa de 5 a 180 no banco | — |
| CO-T72 | Rotas em `/api/painel/loja`:<br>• `GET`;<br>• `PUT horario` e `PUT regras`;<br>• `POST bairros`, `PUT bairros/:id` e `PUT bairros/:id/atendimento`;<br>• `POST pausa` e `DELETE pausa`.<br>Cada mudança devolve as configurações inteiras | A tela redesenha sem outra ida ao servidor |
| CO-T73 | O campo de hora do navegador não tem 24:00: a tela mostra 00:00 e devolve 24:00 (`horarioParaATela`, `horarioParaOServidor`) | O horário carregado da Forneria (10:00 às 24:00) aparecia com o fim vazio |
| CO-T74 | O cabeçalho do site mostra a faixa de tempo pelos bairros (`faixaDoTempo`) | O cliente vê de quanto a quanto, antes de escolher o bairro |
| CO-T75 | `data-pedido` com o id na linha da fila, no pronto do KDS e na folha de envio ao entregador | Os testes de navegador acham o pedido pelo id (§21.5) |

### 21.5 Erros encontrados e os testes de regressão

| Erro | Como apareceu | Teste que o reproduz | Correção |
|---|---|---|---|
| Os testes de navegador achavam o pedido pelo número. "#1" pegava também o #10 a #19, e a fila mostra pedidos em aberto de outros dias com o mesmo número | A numeração do dia no banco local passou de 10 em 26/11/2026, e 5 testes caíram por "strict mode violation" | `entrega.e2e.ts` e `ponto.e2e.ts`, que caíam do mesmo jeito | `seletorDoPedido` pelo id (`data-pedido`, CO-T75) |
| O teste do balcão esperava as abas "Fila" e "Novo pedido" | A aba "Loja" do balcão (CO-D78) | `login.e2e.ts`, que agora também confere que o balcão vê só a pausa e recebe 403 ao mudar as regras | Teste atualizado com a regra nova |

### 21.6 Verificado

- **Integração (`configuracoes-da-loja.integracao.test.ts`), no PostgreSQL:**
  - a loja nasce sem horário e sem bairros;
  - o horário com dois turnos no sábado volta como foi gravado;
  - turnos sobrepostos são recusados;
  - bairro com taxa e tempo; nome repetido recusado;
  - o bairro parado some da vitrine e volta;
  - a pausa fecha a vitrine com a hora da volta, e "reabrir" devolve a loja;
  - a pausa até o próximo turno grava a abertura seguinte.
- **Navegador (`loja.e2e.ts`):**
  - "Pausar 30 min", e o site mostra "Pausada · volta às …";
  - "Reabrir agora", e o site volta a "Aberto agora";
  - bairro adicionado e editado, com a vitrine trazendo a taxa e o tempo;
  - as colunas dos bairros alinhadas;
  - "Parar de atender" tira o bairro da vitrine;
  - os campos de hora preenchidos, inclusive o fim à meia-noite;
  - no celular (390 px), a página não rola de lado.
- **Capturas de tela** no computador e no celular conferidas.

Total: 245 testes de unidade e 48 de integração na API, mais 49 no web e 18 de navegador.

### 21.7 Pendências

| Pendência | Quando |
|---|---|
| ~~Confirmar com o dono do produto se o balcão pausa (CO-D78)~~ | ✅ Confirmado em 26/11/2026: o balcão pausa e reabre |
| A tela do cliente já aberta só vê a pausa ao recarregar; na confirmação, o servidor recusa | Aceito; tempo real para o site, se incomodar |
| Pedido antigo: a marca "já inclui o caminho" usa o tempo atual do bairro | Aceito; o pedido é acompanhado por poucas horas |
| O resto do UC10 original: retirada ligada e desligada, formas de pagamento aceitas, modo de envio ao entregador (RF-77) | Ciclo 2 |
| O "Bairro de Teste E2E" fica guardado e parado na Forneria local | Limpeza local quando necessário |
| As pendências de §20.7 que continuam: limite por endereço de rede, suspensão em até 1 min, marca da loja (UC21) | Ver §20.7 |

## 22. Antes do piloto, parte 1 — o Pix que expira, o aviso perdido e o valor diferente (26 e 27/11/2026)

Em 26/11/2026 o dono do produto pediu para fazer só o que falta **antes do piloto**, sem o Ciclo 2. O que depende da Forneria (bairros e horário reais, fotos originais, preços das pizzas doces, CNPJ e domínio) fica pendente. A parte 1 fecha três buracos do Pix registrados na §10. Decisões do dono do produto:
- **Pix expirado:** o pedido é cancelado sozinho, depois de o sistema conferir no gateway que o Pix não foi pago. O cliente vê "O Pix expirou" e o botão "Fazer o pedido de novo", que volta a sacola com os mesmos itens e dados;
- **Pix pago com valor diferente:** o pedido aparece em vermelho na fila, com o valor que entrou e o que devia entrar. Só o gestor libera para a cozinha, depois de conferir no Mercado Pago, e a liberação guarda quem foi.

### 22.1 O que roda

| Onde | O que faz |
|---|---|
| **Conferência dos Pix** (no servidor, de minuto em minuto) | Passa loja por loja e pergunta ao gateway pelos Pix pendentes há mais de 2 min. Pago: aprova, como o webhook faria (pega o aviso perdido com o servidor fora do ar). Vencido: expira o pagamento e cancela o pedido. Pago com outro valor: deixa à espera do gestor |
| Webhook do Pix | O mesmo caminho da conferência: além de aprovar, agora expira e marca o valor diferente |
| LJ-04 (pedido confirmado) | Pix vencido: selo "Pix expirado", "O Pix expirou" e "Fazer o pedido de novo", que leva à sacola com o carrinho novo. Pix com outro valor: selo "Pagamento em conferência" e "Recebemos um Pix com valor diferente. A loja vai conferir…" |
| PN-03 (fila) | Pix com outro valor: "Pix com valor diferente" em destaque na lista; no detalhe, o aviso em vermelho ("entrou R$ 6,40, e o pedido é de R$ 64,00. Confira no Mercado Pago antes de liberar.") e, só para o gestor, "Liberar para a cozinha". O pedido cancelado mostra "Cancelado · o Pix expirou" em "Concluídos hoje" |

### 22.2 Regras no domínio

| Regra | Onde | Teste |
|---|---|---|
| Só o Pix pendente expira; aprovado, divergente ou já expirado não muda | `Pagamento.expirar` | `pagamento.test.ts` |
| Pago com outro valor: "Divergente", com o valor que entrou; não aprova sozinho e não expira | `Pagamento.marcarDivergente` | `pagamento.test.ts` |
| Só o divergente é liberado, uma vez, e guarda quem liberou | `Pagamento.liberar` | `pagamento.test.ts` |
| O Pix vencido cancela só o pedido que espera o pagamento; o aviso atrasado de pagamento não ressuscita o pedido cancelado | `Pedido.cancelarPorPixExpirado` | `pedido.test.ts` |
| O aviso de valor diferente fica no pedido, que continua esperando; ao ser liberado, o pedido vai à cozinha e o aviso some | `Pedido.registrarPixDivergente`, `registrarPagamentoAprovado` | `pedido.test.ts` |
| "Fazer o pedido de novo": carrinho novo, com as linhas copiadas (preço congelado, como em todo carrinho), a entrega e o pagamento. Bairro que parou de ser atendido fica para o cliente escolher na sacola. Só vale para o pedido cancelado pelo Pix vencido | `Loja.refazerPedido`, `Pedido.copiarLinhasDe`, `LinhaDeItem.copiaParaOutroPedido` | `pedido.test.ts` |
| Ação nova `pagamento.liberar`, só do gestor | `permissoes.ts` | `permissoes.test.ts` |
| Gateway simulado: o Pix vence 30 min depois de criado, como no Mercado Pago, pelo instante gravado no id (UUID v7), então a conta vale depois de reiniciar o app; Pix vencido não pode mais ser pago | `GatewaySimulado`, `instanteDoId` | `gateway-pix.test.ts`, `id.test.ts` |
| A conferência passa loja por loja, cada uma no próprio contexto (o isolamento por linha continua valendo); a falha de uma não para as outras; uma rodada por vez | `ConferenciaDosPix` | `conferencia-dos-pix.test.ts` |

### 22.3 Mudanças em relação ao projeto

| # | Mudança | Motivo |
|---|---|---|
| CO-D80 | **Pix vencido cancela o pedido sozinho** (`Pedido.cancelamento`, motivo `PixExpirado`), sem o UC08 | Decisão de 26/11/2026. A cozinha nunca viu o pedido, então não há o que desfazer |
| CO-D81 | **Status de pagamento novo, `Divergente`**, e a liberação à mão com o nome de quem liberou (`Pagamento.liberadoPor`) | Decisão de 26/11/2026: dinheiro com valor errado não entra na cozinha sem alguém conferir |
| CO-D82 | **Eventos novos `PagamentoExpirado` e `PagamentoDivergente`**, do Pagamentos para o Pedidos | O Pedidos continua a única fonte do status do pedido; o Pagamentos só avisa |
| CO-D83 | **Conferência periódica dos Pix** (`ConferenciaDosPix`), como rede de segurança do webhook. O webhook e a conferência usam a mesma regra (`aplicarSituacao`) | A pendência do "aviso perdido" da §10 |
| CO-D84 | **"Fazer o pedido de novo" copia as linhas** do pedido cancelado, sem cotar de novo no Cardápio | O combo guarda só os nomes do que o cliente escolheu, não os ids; e todo carrinho já guarda o preço congelado |

### 22.4 Decisões técnicas

| # | Decisão | Motivo |
|---|---|---|
| CO-T76 | Migração `0015`: o status `Divergente`; `pagamento.liberado_por_conta` e `liberado_por_nome`; índice parcial dos Pix pendentes; `pedido.cancelado_motivo`, `cancelado_em`, `pix_divergente_valor` e `pix_divergente_em` | — |
| CO-T77 | A lista de lojas chega ao Pagamentos pela porta `ListaDeLojas` (token `LISTA_DE_LOJAS`), que o repositório de lojas da Plataforma implementa | Regra R1: nenhum módulo importa outro |
| CO-T78 | Rotas novas:<br>• `POST /api/pedidos/:id/refazer` (cliente, sem login, como o resto da LJ-04);<br>• `POST /api/painel/pedidos/:id/liberar-pix` (`@Exige('pagamento.liberar')`), que grava quem liberou a partir da sessão;<br>• no ambiente local, `POST /api/pagamentos/:id/pix-simulado` aceita `valorCentavos`, e `POST …/pix-simulado/expiracao` vence o Pix na hora | Os testes de navegador simulam o Mercado Pago |
| CO-T79 | A conferência roda de 60 em 60 s e só olha o Pix criado há mais de 2 min, em lotes de 50 por loja | O webhook costuma chegar antes; menos consultas ao gateway |

### 22.5 Erros encontrados e os testes de regressão

| Erro | Como apareceu | Teste que o reproduz | Correção |
|---|---|---|---|
| Os testes de navegador que confirmam pedido pelo site caem fora do horário da loja | A suíte rodou depois da meia-noite, com a Forneria local fechada (10h às 24h) | `confirmar` em `e2e/apoio.ts` | Com a loja fechada, o pedido entra pelo balcão, por telefone, com o aviso confirmado (UC06); o teste que precisa do site (`ponto.e2e.ts`) é pulado com o motivo |
| O teste do console passou dos 5 s com todos os arquivos rodando juntos | O hash de senha é lento de propósito | `conta-do-provedor.test.ts`, na suíte inteira | Limite de 15 s nos testes de unidade, como na integração |
| O teste do lançamento no celular rolava antes de o cardápio terminar de montar | Caiu na suíte inteira e passou sozinho | `painel-celular.e2e.ts` | Rola de novo até o topo sair da tela |

### 22.6 Verificado

- **Integração (`fluxo-do-pedido.integracao.test.ts`), no PostgreSQL:**
  - o Pix vence: a conferência não olha antes de 2 min, expira uma vez e não repete; o pedido fica "Cancelado" com o motivo, e "fazer de novo" monta outro carrinho com os mesmos itens e o mesmo total;
  - o Pix pago com o aviso perdido: a conferência aprova e o pedido vai à cozinha;
  - o Pix com outro valor: "Divergente" uma vez só, o aviso na fila, o gestor libera, o pedido vai à cozinha e o nome de quem liberou fica gravado;
  - liberar e refazer recusados fora do caso certo.
- **Navegador (`pix.e2e.ts`):** o cliente vê "O Pix expirou" e "Fazer o pedido de novo" leva à sacola com os mesmos itens; com outro valor, o cliente vê "Pagamento em conferência", a fila mostra o aviso em vermelho e o gestor libera.
- Na API do Docker, a conferência cancelou sozinha 3 Pix de teste antigos que tinham ficado pendentes na Forneria local.

Total: 262 testes de unidade e 52 de integração na API, mais 51 no web e 20 de navegador.

### 22.7 Pendências

| Pendência | Quando |
|---|---|
| Pix divergente que a loja resolve devolvendo o dinheiro (em vez de liberar): o pedido fica em "Esperando Pix" até o cancelamento à mão | UC08, Ciclo 2 |
| O distribuidor marca como entregue o evento que nenhum assinante conhece. Numa troca de versão com duas instâncias no ar, a antiga pode engolir um evento novo | Antes de rodar mais de uma instância |
| O cliente não vê até que horas o Pix vale | Se fizer falta no piloto |
| ~~Limite de login por endereço de rede, aba Testes fora do ambiente local, link do pedido que esconde os dados ao terminar~~ | ✅ §23 |
| Tela de editar o cardápio com fotos, mensagens com falha no console, site instalável no celular e a implantação | §24 em diante |

## 23. Antes do piloto, parte 2 — entrada protegida e o link do pedido (27/11/2026)

Três itens pequenos do bloco antes do piloto. A decisão do link é do dono do produto (26/11/2026): **o link mostra tudo enquanto o pedido anda; entregue, cancelado ou 12 h depois de confirmado, só os itens, o total e a situação, com o telefone mascarado e o bairro.** O limite por endereço e a aba Testes seguem o padrão comum.

### 23.1 O que roda

| Onde | O que faz |
|---|---|
| Entrada da equipe, do tablet e do console | O endereço de rede que erra demais fica de fora por 15 min, com a mensagem "Muitas tentativas erradas deste endereço. Tente de novo em X min." (429). Na loja, 20 erros em 15 min; no console, 10 |
| LJ-04 pelo link | Pedido terminado (ou 12 h depois): sem a rua, o complemento, o ponto e o telefone inteiro. A linha da entrega diz "Entrega no bairro Centro." |
| Barra do painel | A aba Testes só aparece no ambiente local |

### 23.2 Regras e testes

| Regra | Onde | Teste |
|---|---|---|
| Tentativas erradas contadas numa janela de 15 min; o erro que chega ao máximo bloqueia por 15 min; erros fora da janela não contam; cada endereço conta sozinho; no máximo 10 mil endereços guardados (sai o mais antigo) | `LimiteDeTentativas` | `limite-de-tentativas.test.ts` |
| Só senha ou código errado conta (`ACESSO_NEGADO`, `CODIGO_INVALIDO`); campo faltando não. Bloqueado, o pedido é recusado antes de conferir a senha, mesmo a certa | `LimitePorEndereco.proteger` | `limite-por-endereco.test.ts` |
| O link do pedido esconde os dados pessoais ao terminar ou depois de 12 h; o carrinho em montagem mostra tudo; telefone "(31) •••••-4321"; só o primeiro nome | `paraOLinkDoCliente`, `telefoneMascarado` | `link-do-cliente.test.ts` |
| A linha da entrega na LJ-04: a rua enquanto o pedido anda, o bairro depois | `ondeEntrega` | `situacao-do-pedido.test.ts` |
| A aba Testes só com o ambiente local | `secoesDoPapel(papel, ambienteLocal)` | `acesso.test.ts` (regressão da pendência de 25/11) |

### 23.3 Decisões técnicas

| # | Decisão | Motivo |
|---|---|---|
| CO-T80 | O limite fica em memória, num `LimitePorEndereco` só para o app (`ModuloComum`), e completa o bloqueio por conta (5 erros, §19) | Basta com uma instância do app; com mais de uma, vai para o banco ou para um cache compartilhado |
| CO-T81 | `trust proxy` = 1 no Express: o endereço é o que o Caddy põe no `X-Forwarded-For` | A API só recebe pelo Caddy, que não repassa o `X-Forwarded-For` que vem de fora. Com outro proxy na frente (ex.: CDN), o número muda |
| CO-T82 | O link passa por `consultarPeloLink`; a fila do painel usa a própria lista, sem máscara | O painel precisa do telefone e do endereço para atender |
| CO-T83 | `GET /api/sessao` diz se é o ambiente local (`ambienteLocal`) | A barra decide a aba Testes sem outra rota |

### 23.4 Verificado

- Unidade, integração e navegador verdes. A suíte de navegador inteira roda com o limite ligado (cada rodada erra o login umas 3 vezes, longe dos 20).
- Navegador (`pix.e2e.ts`): o pedido cancelado pelo Pix vencido volta pelo link sem a rua, com "Cliente" e "(31) •••••-4242", e a tela mostra "Entrega no bairro Centro."

Total: 272 testes de unidade e 52 de integração na API, mais 53 no web e 20 de navegador.

### 23.5 Pendências

| Pendência | Quando |
|---|---|
| Limite por endereço guardado em memória: some ao reiniciar e não vale entre instâncias | Antes de rodar mais de uma instância |
| O link continua mostrando tudo nas primeiras 12 h a quem o receber repassado | Login do cliente (depois, decisão de 25/11/2026) |
| ~~Mensagens com falha no console e site instalável no celular~~ | ✅ §24 |
| ~~Tela de editar o cardápio com fotos~~ | ✅ §25 |
| ~~A implantação~~ | ✅ Preparada e testada (§26); a subida segue o artefato 21 |

## 24. Antes do piloto, parte 3 — mensagens com falha e o site instalável (27/11/2026)

Dois itens que dão segurança ao piloto, sem decisão do dono do produto além do padrão comum:
- **mensagens com falha:** o evento entre módulos que esgota as 10 tentativas aparece no console do provedor, com o último erro, e volta a ser distribuído com um toque;
- **site instalável:** a loja do cliente, o painel e a cozinha instalam no celular como apps à parte, e a tela abre sem internet, com o aviso, em vez da página de erro do navegador.

### 24.1 O que roda

| Onde | O que faz |
|---|---|
| CP · Mensagens com falha (`console.<domínio>/mensagens`) | A lista das mensagens paradas de todas as lojas: o tipo, a loja, o módulo de origem, quando, o último erro e "Tentar de novo". A lista de lojas avisa em vermelho quando há alguma parada |
| Distribuidor de eventos | Grava o último erro de cada tentativa que falha |
| Loja do cliente | Instala com o nome e o ícone da loja (Forneria: o logo branco sobre o vermelho da marca); abre no cardápio |
| Painel e cozinha | Instalam como "Painel · Forneria Guadalupe" e "Cozinha · Forneria Guadalupe", com a marca Comanda; abrem na fila e no KDS |
| Todas as telas da loja | Sem internet, abrem do aparelho (a última versão guardada) com a faixa "Sem internet…", que some quando a conexão volta. A loja do cliente avisa que o pedido só vai com a conexão; o link do entregador, que a saída e a baixa só vão com ela |

### 24.2 Regras e testes

| Regra | Onde | Teste |
|---|---|---|
| Lista as mensagens que esgotaram as tentativas, com o último erro; "tentar de novo" zera as tentativas só da mensagem parada e acorda o laço; módulo inexistente é recusado | `DistribuidorDeEventos.mensagensComFalha`, `tentarDeNovo` | `fluxo-do-pedido.integracao.test.ts` |
| Manifesto de cada app: nome, nome curto, início, escopo, cores do tema e ícones; a loja sem ícone usa o do Comanda | `manifestoDoApp` | `manifesto.test.ts` |
| O ícone do app é parte da identidade da loja, com a mesma regra de endereço da capa e do logo | `Loja.definirIdentidade` | `pedido.test.ts` |
| O service worker nunca guarda a API; a tela sai da rede e, sem ela, da última versão guardada; os arquivos do build ficam guardados para sempre (têm o hash no nome) | `public/sw.js` | `instalavel.e2e.ts` |

### 24.3 Decisões técnicas

| # | Decisão | Motivo |
|---|---|---|
| CO-T84 | Migração `0016`: `ultimo_erro` em cada outbox, que o distribuidor grava; índice das mensagens paradas | O console mostra o motivo sem abrir o log do servidor |
| CO-T85 | Rotas do console `GET /api/console/mensagens-com-falha` e `POST …/:modulo/:id/nova-tentativa`, com a guarda do console. O console usa o distribuidor, que já lê as outbox com o papel `comanda_distribuidor`; nenhum módulo lê a tabela do outro | Regra R1 e o artefato 19, regra 5 |
| CO-T86 | Migração `0017`: `loja.icone`; a carga inicial põe o ícone da Forneria sem mexer na capa e no logo | O ícone chegou depois da identidade |
| CO-T87 | O manifesto sai da API (`GET /api/loja/manifesto?app=loja\|painel\|cozinha`), com o nome da loja do contexto da Plataforma | O nome e o ícone mudam de loja para loja no mesmo build |
| CO-T88 | Ícones do Comanda copiados do design system para `apps/web/public/icones/`; o da Forneria gerado do logo branco em `public/fotos/forneria/icone-512.png` (zona segura do ícone adaptável) | O manifesto pede PNG; o ícone da loja é trocado pela marca da loja (UC21) |
| CO-T89 | Service worker escrito à mão (`public/sw.js`), sem biblioteca; o aviso de sem internet entra uma vez, no `main.tsx`, acima de qualquer tela | Pouca coisa a guardar; nada a mais no pacote |

### 24.4 Verificado

- **Integração:** a mensagem parada aparece com o tipo, a loja e as tentativas; volta a ser distribuída uma vez só; a nova falha grava o erro.
- **Navegador:**
  - `console.e2e.ts`: a seção "Mensagens com falha" abre pela barra do console;
  - `instalavel.e2e.ts`: o manifesto de cada app, com ícones que existem; a página liga o manifesto certo; a loja passa o próprio ícone ao iPhone; o Chrome não aponta nada que impeça instalar a loja e o painel (fora o modo anônimo do próprio teste); sem internet, o painel abre do aparelho com o aviso, que some quando a conexão volta.
- A suíte de navegador inteira roda com o service worker ligado.

Total: 277 testes de unidade e 53 de integração na API, mais 53 no web e 24 de navegador.

### 24.5 Pendências

| Pendência | Quando |
|---|---|
| Sem internet, a tela abre, mas nada novo chega e o pedido não vai: o lançamento sem internet é outra coisa (curso alternativo do UC06) | Depois do Ciclo 1 |
| O ícone de cada loja nova é o do Comanda até a marca da loja | UC21, Ciclo 2 |
| Mensagem parada não avisa ninguém: só aparece quando o provedor abre o console | Aviso por e-mail ou WhatsApp, se fizer falta |
| Próximas partes: tela de editar o cardápio com fotos e a implantação | §25 em diante |

## 25. Antes do piloto, parte 4 — a tela de editar o cardápio, com fotos (27/11/2026)

A loja passa a mexer no próprio cardápio pelo painel, sem carga pelo terminal: categorias, itens, preços, faixas de tamanho, opções e fotos. A decisão das fotos é do dono do produto (26/11/2026): **ficam numa pasta do próprio servidor, atrás de uma interface (trocar para a nuvem depois é outro adaptador), e a foto é reduzida no navegador antes de enviar.**

### 25.1 O que roda

| Tela | O que faz |
|---|---|
| PN-01 · Cardápio | "Nova categoria" embaixo da lista de categorias; "Renomear categoria" (nome e posição) e "+ Novo item" no alto da categoria; "Editar" em cada item |
| **PN-02 · Item do cardápio** | Nome, descrição, categoria (mudar leva o item junto), faixa de tamanhos ("Tradicionais · P 43 · M 46 · G 49") ou "Sem tamanho" com o preço, foto ("Enviar foto", "Trocar foto", "Tirar foto"), meio a meio, bordas e extras do catálogo. Sem nome ou sem preço, a mensagem diz o que falta e o cursor vai para o campo. No celular, a tela rola até o formulário |
| Loja do cliente | O item novo, o preço e a foto aparecem na vitrine |

### 25.2 Regras e testes

| Regra | Onde | Teste |
|---|---|---|
| Editado com outra categoria, o item muda de categoria e leva o id, o esgotado, as etiquetas e a foto; dado inválido não move nada | `Cardapio.salvarItem`, `CategoriaDeCardapio.retirar` e `receber` | `cardapio.test.ts` |
| A foto é reconhecida pelo começo do arquivo (JPEG, PNG ou WebP), não pelo nome nem pelo tipo que o navegador diz; SVG fica de fora; até 5 MB; nome novo a cada envio, na pasta da loja | `tipoDaImagem`, `FotosEmPasta` | `fotos-em-pasta.test.ts` |
| As faixas de tamanho do catálogo, em ordem de preço; o item abre no formulário com a faixa, os adicionais e a foto dele; o que vai ao servidor (com faixa, os tamanhos dela; sem faixa, o preço); o que falta e em que campo | `faixasDeTamanhos`, `formDoItem`, `paraOServidor` | `item-do-cardapio.test.ts` |
| A foto é reduzida no navegador a no máximo 1600 px, em WebP (JPEG onde o navegador não gera WebP) | `reduzirFoto` (`EditarItem.tsx`) | `cardapio.e2e.ts` |

### 25.3 Decisões técnicas

| # | Decisão | Motivo |
|---|---|---|
| CO-T90 | Porta `ArmazemDeFotos` e o adaptador `FotosEmPasta`; a pasta vem de `PASTA_DAS_FOTOS` (no Docker, `/dados/fotos`, um volume) | Decisão de 26/11/2026; trocar pela nuvem é outro adaptador |
| CO-T91 | `POST /api/cardapio/fotos` recebe o próprio arquivo (`image/jpeg`, `image/png` ou `image/webp`, até 5 MB) e devolve o caminho, que vai no item ao salvar | Sem formulário multipart nem base64 (um terço maior) |
| CO-T92 | O Caddy serve a pasta em `/fotos-da-loja/` só para leitura, com `X-Content-Type-Options: nosniff`, e foto que não existe é 404 (não cai no `index.html`) | A foto enviada nunca vira página nem script |
| CO-T93 | A pasta das fotos nasce com o dono `node` na imagem da API | A API roda sem root (DA-04) e precisa gravar no volume |

### 25.4 Erros encontrados e os testes de regressão

| Erro | Como apareceu | Teste que o reproduz | Correção |
|---|---|---|---|
| O teste contava as categorias antes de o cardápio carregar e tentava criar uma que já existia | Caiu na suíte inteira, na segunda rodada | `cardapio.e2e.ts` (`garantirCategoria`), rodado duas vezes seguidas | Espera a lista aparecer antes de contar |
| O formulário ficava dentro de dois cartões, e no celular abria lá embaixo, depois das etiquetas | Capturas de tela no computador e no celular | — (visual) | Um cartão só; a tela rola até o formulário ao abrir |

### 25.5 Verificado

- **Navegador (`cardapio.e2e.ts`):** sem nome e sem preço, a mensagem e o cursor no campo; o item novo com foto, reduzida e guardada na pasta da loja; a vitrine com o preço, a descrição e a foto, que o Caddy serve com o tipo certo e o `nosniff`; editar o preço e mudar de categoria leva o id e a foto junto; um texto que diz ser PNG é recusado; no celular, a tela não rola de lado.
- **Capturas de tela** da PN-02 no computador e no celular conferidas.

Total: 283 testes de unidade e 53 de integração na API, mais 58 no web e 27 de navegador.

### 25.6 Pendências

| Pendência | Quando |
|---|---|
| Tirar um item ou uma categoria do cardápio de vez (hoje, só o "esgotado hoje") | Se a Forneria pedir; vira "arquivar", porque os pedidos antigos apontam para o item |
| Cadastrar e mudar o catálogo de opções (faixas de tamanho, bordas e extras) pelo painel; hoje vem da carga inicial | Se a Forneria pedir |
| A foto trocada fica na pasta (o nome é novo a cada envio) | Limpeza das fotos sem uso, de tempos em tempos |
| ~~A pasta das fotos precisa entrar no backup, junto com o banco~~ | ✅ `scripts/backup.sh` (§26) |
| Ordem dos itens dentro da categoria: a do cadastro | Se a Forneria pedir |
| As "Categoria E2E" e os itens dos testes de navegador ficam na Forneria local | Limpeza local quando necessário |

## 26. Antes do piloto, parte 5 — a implantação preparada (27/11/2026)

O último item do bloco: tudo o que o servidor do piloto precisa, pronto e testado na máquina de desenvolvimento. O roteiro de operação (preparar o servidor, primeira subida, backup, atualização) virou o [artefato 21](21-implantacao-do-piloto.md). Falta só o que depende do dono do produto: contratar o servidor e o domínio (21 §2).

### 26.1 O que foi feito

| Peça | O que faz |
|---|---|
| `docker-compose.producao.yml` | Por cima do arquivo local: reinício automático, verificação de saúde da API, logs com limite, `AMBIENTE_LOCAL=false` forçado, portas 80 e 443 (e só elas) para a web, volume dos certificados, o Caddyfile de produção |
| `apps/web/Caddyfile.producao` | HTTPS sob demanda por endereço de loja, cabeçalhos de segurança (HSTS, `nosniff`, `X-Frame-Options`), `/api/interno` fechado para a internet, portas altas sem root |
| `GET /api/interno/dominio-permitido` | O Caddy pergunta antes de pedir o certificado: só a loja cadastrada e o console ganham |
| `scripts/backup.sh` e `scripts/restaurar.sh` | Backup diário cifrado (banco, papéis e fotos), com retenção e cópia fora do servidor pelo `rclone`; conferência mensal num banco à parte; restauração de desastre |
| `.gitattributes` | Scripts e Caddyfiles sempre com a quebra de linha do Linux |

### 26.2 Regras e testes

| Regra | Onde | Teste |
|---|---|---|
| Certificado só para a loja cadastrada ou para o console; endereço vazio, desconhecido ou comprido demais é recusado | `podeTerCertificado` | `certificado.test.ts` |
| O Pix simulado só sobe no ambiente local, mesmo escrito no `.env` | `lerConfiguracao` | `configuracao.test.ts` (regressão, §26.3) |
| As rotas internas passam sem loja no endereço | `criarResolvedorDeTenant` | Verificado com `curl` (§26.4) |

### 26.3 Erros encontrados e os testes de regressão

| Erro | Como apareceu | Teste que o reproduz | Correção |
|---|---|---|---|
| Com `PIX_GATEWAY=simulado` escrito no `.env` de um servidor de verdade, a API subia, e o botão de teste "pagava" o Pix | Revisão da configuração antes da implantação | `configuracao.test.ts` | Fora do ambiente local, o simulado derruba a subida com a explicação |

### 26.4 Verificado

- `docker compose config` com os dois arquivos; `caddy validate` do Caddyfile de produção dentro da imagem.
- `/api/interno/dominio-permitido`: 200 para `forneria.localhost` e `console.localhost`, 404 para `qualquer.localhost`.
- Backup e conferência contra o ambiente local: os três arquivos cifrados, e o banco restaurado à parte igual ao em uso (15 lojas, 184 pedidos, 14 itens) e as 4 fotos.

Total: 287 testes de unidade e 53 de integração na API, mais 58 no web e 27 de navegador.

### 26.5 Pendências

| Pendência | Quando |
|---|---|
| Contratar o servidor e o domínio e seguir o artefato 21 | Decisão do dono do produto |
| Certificado de verdade, Pix de produção e webhook do Mercado Pago | Só no servidor (21 §4) |
| Mercado Pago por loja (hoje uma conta para a plataforma) | Antes da segunda loja |

## 27. MVP antes do piloto — cancelar pedido e fechamento do dia (27 e 28/11/2026)

Conferidos os requisitos MVP contra o código (27/11/2026), faltavam a impressão automática (RF-46), mudar ordem e tempo na fila (RF-71/72), cancelar o pedido (RF-18, UC08) e o acerto com os entregadores (RF-52). O dono do produto escolheu fazer antes do piloto só **cancelar o pedido** e o **fechamento do dia**. Decisões dele:
- **quem cancela:** o gestor e o balcão, com o motivo obrigatório, e fica registrado quem;
- **Pix já pago:** na hora de cancelar, o painel pergunta ao lojista o que fazer com o dinheiro: devolver (estorno automático pelo Mercado Pago; recusado, a loja devolve à mão) ou compensar o cliente (crédito, brinde, refazer), escrevendo o que foi combinado. A resposta dele foi em texto livre ("pergunta ao lojista… ele pode dar compensação… ou só enviar o estorno"); esta leitura foi confirmada pelo dono do produto em 28/11/2026. No Pix pago na chave da loja, as escolhas são devolver à mão ou compensar;
- **o cliente não cancela pelo link:** liga para a loja, e o pedido mostra o telefone dela;
- **acerto do entregador:** ele fica com a taxa de entrega de cada corrida e acerta o dinheiro e o cartão que recebeu.

### 27.1 O que roda

| Tela | O que faz |
|---|---|
| PN-03 · Fila | "Cancelar pedido" no detalhe, até o pedido sair para entrega: atalhos de motivo ("Cliente desistiu", "Pedido duplicado", "Fora da área de entrega", "Item em falta", "Erro no lançamento") ou o motivo escrito; com o dinheiro dentro, a escolha da devolução e, na compensação, o que foi combinado. O cancelado mostra "Cancelado por Ana às 20:30: Cliente desistiu" e o destino do dinheiro, em vermelho quando a loja ainda precisa devolver à mão |
| KD-01 · Cozinha | A comanda do pedido cancelado sai das telas na hora |
| EN-01 · Link do entregador | Entrega aberta de pedido cancelado: "A loja cancelou este pedido. Não precisa entregar; se já saiu, volte com ele para a loja." |
| LJ-04 · Pedido do cliente | Em andamento: "Precisa mudar ou cancelar? Ligue para a loja: (31) 3333-4444". Cancelado pela loja: "Pedido cancelado", com o que acontece com o dinheiro ("O Pix volta para a sua conta.", "vai devolver o Pix", "Combinado com você: …"); nunca o motivo interno nem quem cancelou |
| PN-09 · Loja | "Telefone para o cliente" |
| **PN-10 · Fechamento** (`/painel/fechamento`, só o gestor) | O dia (hoje, ou outro pelo calendário): vendas, pedidos e ticket médio; taxas de entrega pagas pelos clientes; promoções; o que ainda está em aberto; por forma de pagamento; por canal; o **acerto com cada entregador** (entregas, as taxas dele, o dinheiro e o cartão recebidos e quem paga quem); o caixa (dinheiro no balcão, com os entregadores, taxas a pagar, Pix a devolver); os cancelados com o motivo, quem e o dinheiro; os Pix expirados e os que ainda esperam. "Imprimir" sai sem a barra |

### 27.2 Regras e testes

| Regra | Onde | Teste |
|---|---|---|
| Cancela até sair para entrega, com o motivo (até 200) e quem; sem dinheiro dentro, sem devolução; com dinheiro, a escolha é obrigatória: Pix pelo app, estornar ou compensar; Pix na chave, devolver à mão ou compensar; a compensação pede o combinado | `Pedido.cancelar`, `devolucoesPossiveis`, `cancelavel` | `pedido.test.ts` |
| O pagamento: sem dinheiro, "Cancelado"; estorno em dois passos ("EstornoPedido" e "Estornado"); recusado, "ADevolver" com o motivo; "Compensado"; Pix pago depois do cancelamento volta pelo estorno | `Pagamento.cancelar`, `pedirEstorno`, `confirmarEstorno`, `devolverAMao`, `compensar`, `pagoDepoisDeCancelado` | `pagamento.test.ts` |
| Estorno no Mercado Pago: `POST /v1/orders/{id}/refund` sem corpo, com a chave de idempotência; já estornada conta como feito; recusa definitiva (4xx) vira "devolver à mão"; falha de rede, tentar de novo; a ordem estornada (`processed` com `refunded`) é lida como "Estornada", não como paga; a cobrança não paga é cancelada (`/cancel`), e 409 não quebra nada | `GatewayMercadoPago.estornarPix`, `cancelarCobrancaPix` | `gateway-mercado-pago.test.ts` (contra a documentação conferida em 27/11/2026) |
| O gateway simulado estorna, recusa quando o teste pede e cancela a cobrança | `GatewaySimulado` | `gateway-pix.test.ts` |
| A comanda cancelada sai das telas, esteja onde estiver; repetido não muda nada | `FilaDeProducao.cancelar` | `fila-de-producao.test.ts` |
| A entrega aberta fecha como "Cancelada", sem rota; a fechada não muda | `Entrega.cancelar` | `entrega.test.ts` |
| O link do cliente nunca leva o motivo interno, quem cancelou nem as escolhas do painel | `paraOLinkDoCliente` | `link-do-cliente.test.ts` |
| Telefone da loja com DDI; vazio tira; sem DDD é recusado | `Loja.definirTelefone` | `configuracoes-da-loja.test.ts` |
| Fechamento: vendas só dos confirmados no dia que valem; por forma (o cartão pela modalidade) e por canal; em aberto; cancelados com o destino do dinheiro; o acerto pela taxa do bairro, inclusive o pedido de ontem entregue hoje; o caixa; dia vazio sem dividir por zero | `montarFechamento` | `fechamento.test.ts` (API) |
| Textos do painel e do cliente; o acerto "Marcos entrega R$ 38,00 à loja"; o dia de hoje no fuso da loja | `textoDoCancelamento`, `destinoDoDinheiro`, `avisoParaOCliente`, `textoDoAcerto`, `diaDeHoje` | `cancelamento.test.ts`, `fechamento.test.ts` (web) |
| Ações novas: `pedido.cancelar` (gestor e balcão) e `fechamento` (só o gestor) | `permissoes.ts` | `permissoes.test.ts` |

### 27.3 Mudanças em relação ao projeto

| # | Mudança | Motivo |
|---|---|---|
| CO-D85 | **O cancelamento é do Pedido**, com o motivo, quem e a escolha da devolução; o evento `PedidoCancelado` leva a escolha: a Cozinha tira a comanda, a Entregas fecha a entrega aberta e o Pagamentos cuida do dinheiro | O Pedidos continua a única fonte do status; cada módulo cuida do seu |
| CO-D86 | **Status novos do pagamento:** `Cancelado`, `EstornoPedido`, `Estornado`, `ADevolver` e `Compensado` | Decisão de 27/11/2026: o lojista escolhe o destino do dinheiro, e o fechamento mostra o que aconteceu |
| CO-D87 | **Estorno em dois passos**, fora da transação do banco: se o gateway não responder, a conferência periódica (§22) refaz; a chave de idempotência impede devolver duas vezes | Dinheiro não pode sumir nem sair duas vezes |
| CO-D88 | **Pix pago depois do cancelamento volta pelo estorno**, sozinho | O cliente pagou o QR antigo: o dinheiro não é da loja |
| CO-D89 | **A Entregas passa a assinar eventos** (inbox própria) e oferece as entregas do dia pela Fachada | O pedido cancelado fecha a entrega; o fechamento precisa das baixas |
| CO-D90 | **Relatórios num módulo à parte**, sem tabela, lendo Pedidos, Entregas e Pagamentos pelas Fachadas, na hora. A regra R8 do [artefato 18](18-arquitetura-camadas-implantacao.md) pede tabela própria alimentada por eventos: o fechamento segue o espírito dela (nenhum SQL entre schemas), mas lê sob demanda | Um dia tem poucas centenas de pedidos; a tabela por eventos fica para o dashboard (UC14), com o histórico. No módulo Pedidos daria ciclo, porque a Entregas já depende dele |
| CO-D91 | **O acerto usa a taxa do bairro**, mesmo quando o cliente ganhou a entrega grátis | A corrida existiu, e a promoção é da loja, não do entregador. Escolha da construção, confirmada pelo dono do produto em 28/11/2026 |

### 27.4 Decisões técnicas

| # | Decisão | Motivo |
|---|---|---|
| CO-T94 | Migração `0018`: o cancelamento no pedido (texto, quem, devolução, compensação); os status e as colunas do estorno no pagamento; `comanda_producao.cancelada_em`; o resultado `Cancelada` na entrega; a inbox da Entregas. O telefone da loja usa a coluna que já existia desde a `0001` | — |
| CO-T95 | Rotas: `POST /api/painel/pedidos/:id/cancelamento` (`@Exige('pedido.cancelar')`), `PUT /api/painel/loja/telefone` e `GET /api/painel/fechamento?dia=AAAA-MM-DD` (`@Exige('fechamento')`) | — |
| CO-T96 | A fila pede ao Pagamentos, de uma vez e fora da transação, a situação dos pagamentos dos cancelados do dia (`situacoesDosPagamentos`) | O painel avisa quando o estorno foi recusado |
| CO-T97 | A barra do painel: as abas encolhem e rolam dentro dela em qualquer largura, e o "Sair" fica sempre à vista | §27.5 |

### 27.5 Erros encontrados e os testes de regressão

| Erro | Como apareceu | Teste que o reproduz | Correção |
|---|---|---|---|
| Com a aba Fechamento, a barra do gestor passou da tela a 1280 px: o "Sair" ficava cortado e a página rolava de lado | Captura de tela do fechamento | `painel-barra.e2e.ts`, a 1280 e a 1024 px | As abas encolhem e rolam dentro da barra |
| O teste do ponto pegava dois alertas fora do horário da loja (o do campo e o de loja fechada) | A suíte rodou depois da meia-noite | `ponto.e2e.ts` | O aviso é procurado dentro do campo do ponto |
| A migração criaria de novo o telefone da loja, que já existia desde a `0001` | O `tsc` acusou o campo repetido no repositório | — (o banco recusaria a migração) | A migração usa a coluna existente |

### 27.6 Verificado

- **Integração:** o pedido em dinheiro cancelado na cozinha grava o motivo e quem, publica `PedidoCancelado` com o pagamento, e o pagamento fica "Cancelado"; o cancelamento repetido é recusado; o Pix pago exige a escolha e, na compensação, o combinado; o estorno pelo gateway devolve, e o recusado vira "devolver à mão" com o motivo; o fechamento traz o cancelado com o motivo e quem.
- **Navegador (`cancelar.e2e.ts`):** o balcão cancela com o atalho de motivo, a cozinha tira a comanda e a fila mostra "Cancelado por … às …"; no Pix pago, o cliente vê o telefone da loja, cancelar sem escolher é recusado, compensar mostra o campo do combinado, o estorno devolve, o cliente vê "O Pix volta para a sua conta." sem o motivo interno, e o fechamento lista o cancelado com "Pix devolvido pelo estorno"; no celular, o fechamento não rola de lado.
- **Capturas de tela** do fechamento e do cancelamento conferidas.

Total: 315 testes de unidade e 56 de integração na API, mais 64 no web e 32 de navegador (2 pulados fora do horário da loja).

### 27.7 Pendências

| Pendência | Quando |
|---|---|
| O estorno e o cancelamento de verdade no Mercado Pago só rodaram com o gateway simulado e com respostas montadas pela documentação | No servidor do piloto, com um Pix de R$ 1,00 (artefato 21 §4) |
| ~~Confirmar com o dono do produto a leitura da devolução (CO-D86) e o acerto pela taxa do bairro na entrega grátis (CO-D91)~~ | ✅ Confirmados em 28/11/2026 |
| A compensação é um texto: não vira crédito automático no próximo pedido | Fidelidade e cupons, Fase 2 |
| O fechamento é um relatório: não registra a conferência do caixa nem o pagamento ao entregador | Se a Forneria pedir |
| Impressão automática (RF-46) e mudar a ordem e o tempo na fila (RF-71/72) | Fora do piloto, por decisão de 27/11/2026. RF-71/72 feito em 01/12/2026 (§28) |
| O acerto usa a taxa atual do bairro | Aceito; muda pouco num dia |

## 28. Terminar localmente, parte 1 — a ordem na cozinha e o tempo prometido (01/12/2026)

Em 01/12/2026, o dono do produto pediu para **terminar tudo localmente antes de subir o piloto**: a construção segue sem perguntar o que tem um padrão razoável, registra cada escolha e ele corrige depois. As escolhas desta parte estão marcadas com **(a revisar)**.

Primeiro item: os dois requisitos MVP da fila que tinham ficado para depois, **mudar a posição de um pedido na fila** (RF-71) e **mudar o tempo prometido** (RF-72), na mesma tela onde o balcão já cancela e envia ao entregador.

### 28.1 O que roda

| Tela | O que faz |
|---|---|
| PN-03 · Fila | No detalhe do pedido ainda na cozinha: "Na cozinha: 3º de 5" e o grupo **Ordem na cozinha**, com "Passar para o primeiro", "Subir" e "Descer" (o botão que não muda nada fica desligado). Para todo pedido que ainda pode ser cancelado: "Tempo prometido: 40 min · previsto para 21:15" e o grupo **Tempo prometido**, com "−10 min", "+10 min" e "+20 min". A mensagem confirma: "Pedido nº 12 passou para o primeiro da fila." ou "Pedido nº 12: tempo prometido agora é 50 min, previsto para 21:25." |
| KD-01 · Cozinha | A nova ordem aparece na hora em todos os tablets, pelo tempo real que já existia (RF-73) |
| LJ-04 · Pedido do cliente | O tempo novo aparece na hora, com a linha "A loja atualizou o tempo às 20:47." |

### 28.2 Regras e testes

| Regra | Onde | Teste |
|---|---|---|
| Só o pedido que ainda está na fila da cozinha (nem pronto, nem cancelado) muda de posição; "primeiro", "subir" e "descer" trocam as posições entre os que estão na fila, sem mexer nos prontos; no topo, "subir" não muda nada | `FilaDeProducao.mover`, `ComandaDeProducao.trocarPosicao` | `fila-de-producao.test.ts` |
| O tempo prometido vai de 5 a 240 minutos, em minutos inteiros, e só muda enquanto o pedido pode ser cancelado (até sair para entrega); guarda quando mudou | `Pedido.alterarTempoEstimado` | `pedido.test.ts` |
| A posição entre os que estão na cozinha e o horário previsto (a confirmação mais o tempo, no fuso da loja) | `posicaoNaCozinha`, `previstoPara` | `ordem-da-fila.test.ts` (web) |

### 28.3 Escolhas da construção (a revisar)

| # | Escolha | Motivo |
|---|---|---|
| CO-D92 | **Quem muda a ordem e o tempo: o gestor e o balcão** (a permissão `fila`, a mesma de quem vê a fila). A cozinha não muda a ordem pelo tablet **(a revisar)** | O RF-71 diz "usuário com permissão"; quem conversa com o cliente é o balcão. Se a Forneria quiser só o gestor, basta uma ação nova em `permissoes.ts` |
| CO-D93 | **A ordem é a da cozinha** (a fila de produção), não uma fila à parte no Pedidos. O detalhe do pedido no balcão mostra a posição que a cozinha usa **(a revisar)** | Uma fila só, como na decisão de 12/11/2026 (SRS §3.2.1.2); duas ordens diferentes confundiriam o forno |
| CO-D94 | **Ajuste do tempo por botões de −10, +10 e +20 min**, sem campo para digitar **(a revisar)** | No balcão, com a mão ocupada, um toque resolve; o limite de 5 a 240 min fica no domínio, se um dia houver campo |
| CO-D95 | **O cliente vê o tempo novo e "A loja atualizou o tempo às …"**, sem o motivo e sem mensagem pelo WhatsApp **(a revisar)** | O aviso pelo WhatsApp depende do agente (Fase 2); a tela do pedido já atualiza sozinha |
| CO-D96 | **Não fica registrado quem mudou** a ordem ou o tempo | O registro de quem fez o quê é o RF-74, o próximo item da lista (§28.6). Feito em §29 |

### 28.4 Decisões técnicas

| # | Decisão | Motivo |
|---|---|---|
| CO-T98 | Migração `0019`: `pedidos.pedido.tempo_alterado_em`. A posição já existia em `comanda_producao.posicao` | — |
| CO-T99 | Rotas: `POST /api/cozinha/comandas/:idPedido/posicao` com `{para}` e `PUT /api/painel/pedidos/:id/tempo` com `{minutos}`, as duas com `@Exige('fila')` | Cada módulo muda o que é dele: a ordem é da Cozinha, o tempo prometido é do Pedido |

### 28.5 Verificado

- **Integração:** o balcão muda o tempo de 40 para 70 min, o link do cliente relê 70 min com o horário da mudança, e 300 min é recusado.
- **Navegador (`fila-ordem.e2e.ts`):** o balcão passa o pedido para o primeiro, a fila da cozinha começa por ele, o tempo vai de 40 para 50 min, e o cliente, no celular, vê "A loja atualizou o tempo às …".

Total: 321 testes de unidade e 57 de integração na API, mais 66 no web e 33 de navegador (2 pulados fora do horário da loja).

### 28.6 O que falta terminar localmente

Lista da construção, na ordem em que vai ser feita; o dono do produto pode reordenar ou cortar:

| # | Item | Requisito |
|---|---|---|
| 1 | Registro de quem fez o quê no painel (cancelar, mudar ordem e tempo, pausar, liberar Pix, mexer no cardápio) | RF-74 · ✅ §29 |
| 2 | Impressão automática da comanda (80 mm), pelo Chrome do balcão | RF-46 · ✅ §30 |
| 3 | Tirar item e categoria do cardápio sem apagar o histórico dos pedidos | ✅ §31 |
| 4 | Entregáveis da disciplina: C4 até o C3, matrizes de rastreabilidade e o documento 42010 | Artefato 04 |

Fica para a subida do piloto (artefato 21): o servidor e o domínio, as credenciais de produção do Mercado Pago e os dados reais da Forneria.

## 29. Terminar localmente, parte 2 — o registro de quem fez o quê (01/12/2026)

Segundo item de §28.6: a metade do **RF-74** que faltava, *registrar quem alterou o quê*. Cada ação de uma pessoa da equipe no painel vira uma linha com a hora, quem (nome e papel daquele momento) e uma frase: "Ana (Balcão) cancelou o pedido nº 12: Cliente desistiu; Pix: estorno pelo app". O gestor vê o dia numa tela nova, aberta pela tela Equipe. Como em §28, as escolhas desta parte estão marcadas com **(a revisar)**.

### 29.1 O que roda

| Tela | O que faz |
|---|---|
| **PN-11 · Registro do dia** (`/painel/registro`, só o gestor) | As ações do dia, da mais nova para a mais antiga: a hora, quem e o que fez. Filtros: o **dia** (calendário) e **quem** (as pessoas que fizeram algo naquele dia). Até 2.000 linhas por dia, com aviso se passar |
| PN-08 · Equipe | O link "Registro do dia: o que cada um fez" |
| PN-10 · Fechamento | No celular, o título fica em cima e o campo do dia mostra a data inteira (§29.5) |

O que entra no registro (38 ações):

| Área | Ações |
|---|---|
| Pedido | cancelar (com o motivo e o destino do dinheiro), mudar o tempo prometido, liberar o Pix com valor diferente, entregar no balcão (com o valor recebido e o troco) |
| Cozinha | passar para o primeiro, subir e descer na fila; mudar as fases |
| Entrega | enviar ao entregador; mudar e tirar entregador da lista |
| Loja | pausar e reabrir os pedidos; horário; pedido mínimo e preparo; telefone; bairros (cadastrar, mudar, parar e voltar a atender) |
| Cardápio | categorias e itens (com o preço), etiquetas, promoções, combos, esgotado e disponível de novo |
| Equipe | adicionar pessoa, gerar senha nova, tirar da equipe, gerar código de tablet, desconectar tablet |

O que não entra, com o motivo escrito na própria rota (`@NaoRegistra`): a foto do item (entra quando o item é salvo), os toques da cozinha (a comanda já guarda a hora de cada fase), o canal do lançamento manual (marcado antes de o pedido existir) e as duas rotas da aba Testes (só no ambiente local).

### 29.2 Regras e testes

| Regra | Onde | Teste |
|---|---|---|
| A linha guarda quem, a ação, a frase, o pedido (quando há) e o **dia na loja**: a ação das 23h30 não cai no dia seguinte. A frase sai numa linha só, até 300 caracteres, cortada com reticências; frase vazia é recusada. O nome fica como era, mesmo que a pessoa mude depois | `novaLinha` | `registro-de-acao.test.ts` |
| Só registra depois que a rota deu certo e com uma sessão; a rota que falhou não entra; se gravar o registro falhar, a resposta sai normalmente e o erro vai para o log | `InterceptadorDoRegistro` | `registro-de-acoes.test.ts` |
| **Toda rota da equipe que muda algo diz se registra ou por que não**; as que mexem no dinheiro, no pedido e na equipe registram. Rota nova sem a marca derruba o teste | `@Registra`, `@NaoRegistra` | `registro-cobertura.test.ts` |
| As peças da frase: reais, "o pedido nº 12" ou "os pedidos nº 12, 13 e 14", a hora no fuso da loja e o papel | `emReais`, `oPedido`, `osPedidos`, `horaNaLoja`, `nomeDoPapel` | `registro-de-acoes.test.ts` |
| A hora no fuso da loja, "Ana (Balcão)", as pessoas do dia para o filtro, uma vez cada | `horaDoRegistro`, `quemFez`, `pessoasDoDia`, `doQuem` | `registro.test.ts` (web) |

### 29.3 Escolhas da construção (a revisar)

| # | Escolha | Motivo |
|---|---|---|
| CO-D97 | **Só o gestor vê o registro**, numa tela aberta pela Equipe, sem aba nova na barra **(a revisar)** | Quem confere a equipe é o gestor; a barra já está no limite da largura (§27.5) |
| CO-D98 | **O registro só cresce:** nem a aplicação muda ou apaga uma linha (o papel do banco não tem `UPDATE` nem `DELETE`). Por enquanto, guardado sem prazo **(a revisar: prazo de guarda)** | Um registro que a própria equipe pode apagar não serve para conferir. O nome das pessoas é dado pessoal (LGPD): o prazo de guarda entra na política de privacidade da Fase 2 |
| CO-D99 | **A frase leva o que ajuda a conferir** (o motivo do cancelamento, o combinado na compensação, o valor recebido no balcão), **nunca senha, código de tablet ou dado de pagamento** | O gestor entende o que aconteceu sem abrir o pedido |
| CO-D100 | **Quem lançou o pedido manual não entra no registro** **(a revisar)** | O canal é marcado antes de o pedido existir; registrar ali encheria o registro de pedidos desistidos. Se a Forneria quiser, entra na confirmação do pedido lançado |
| CO-D101 | **As permissões continuam por papel** (Gestor e Balcão, decisão de 25/11/2026); ligar e desligar ação por ação para cada pessoa fica para quando a Forneria pedir **(a revisar)** | Com duas funções na loja, os papéis bastam; o registro já mostra quem fez cada coisa |

### 29.4 Decisões técnicas

| # | Decisão | Motivo |
|---|---|---|
| CO-T100 | Porta `RegistroDeAcoes` (token `REGISTRO_DE_ACOES`), implementada pela Plataforma e chamada por um **interceptador global**. Cada rota descreve a sua frase com `@Registra(({ params, corpo, resposta }) => …)` | Regra R1 do [artefato 18](18-arquitetura-camadas-implantacao.md): nenhum módulo importa a Plataforma, e o registro não se espalha pelos controladores |
| CO-T101 | A gravação é **fora da transação da ação** (regra R6), depois da resposta pronta; a resposta espera os milissegundos da gravação | Se o registro falhar, a ação já valeu e não é desfeita; o erro vai para o log |
| CO-T102 | Migração `0020`: `plataforma.registro_de_acao`, com o dia na loja, índice por dia e por pedido, RLS e só `SELECT` e `INSERT` para `mod_plataforma`. `ON DELETE CASCADE` na loja serve só para apagar a loja dos testes; loja de verdade é suspensa, não apagada | — |
| CO-T103 | Rotas que respondiam 204 sem corpo (esgotado, apagar promoção, tirar da equipe…) passam a devolver o nome ao interceptador; o HTTP continua 204, sem corpo | A frase precisa do nome, e o navegador não muda nada |
| CO-T104 | `GET /api/painel/registro?dia=AAAA-MM-DD` com `@Exige('equipe')` | — |
| CO-T105 | Os tipos do registro ficam em `comum/dominio`; a porta e o interceptador, em `comum/api` | O teste de fronteiras recusou o domínio da Plataforma importando de `comum/api` (§29.5) |

### 29.5 Erros encontrados e os testes de regressão

| Erro | Como apareceu | Teste que o reproduz | Correção |
|---|---|---|---|
| No celular, o título e os campos do Fechamento dividiam a linha, e o campo do dia ficava com 84 px, cortando a data ("01/12/2") | Captura de tela do registro a 390 px; o Fechamento tinha o mesmo problema desde §27 | `registro.e2e.ts`, a 390 px, no registro e no fechamento | Abaixo de 720 px, o título fica em cima e os campos ocupam a linha toda |
| O domínio da Plataforma importava os tipos do registro de `comum/api` | O teste de fronteiras (`fronteiras.test.ts`) falhou | O próprio teste de fronteiras | Os tipos foram para `comum/dominio` (CO-T105) |

### 29.6 Verificado

- **Integração:** duas ações gravadas voltam no dia certo, da mais nova para a mais antiga, com o pedido; o dia anterior vem vazio; o papel do módulo tenta mudar e apagar uma linha e o banco recusa (`permission denied`); senha nova e tirar da equipe devolvem o nome.
- **Navegador (`registro.e2e.ts`):** o gestor muda o tempo de um pedido na fila, abre a Equipe, segue o link e acha "Gestor (Gestor) mudou o tempo prometido do pedido nº … para 50 min" com a hora; filtrando por quem, a linha continua; no celular, a tela não rola de lado e o campo do dia mostra a data inteira, também no Fechamento.
- **Suíte inteira de navegador** (cancelar, entrega, cardápio, loja, Pix e o resto) passou com o interceptador ligado.
- **Capturas de tela** do registro a 1280 e 390 px conferidas.

Total: 334 testes de unidade e 60 de integração na API, mais 68 no web e 36 de navegador (2 pulados fora do horário da loja).

### 29.7 O que falta terminar localmente

| # | Item | Requisito |
|---|---|---|
| ~~1~~ | ~~Registro de quem fez o quê~~ | ✅ RF-74, §29 |
| ~~2~~ | ~~Impressão automática da comanda (80 mm), pelo Chrome do balcão~~ | ✅ RF-46, §30 |
| ~~3~~ | ~~Tirar item e categoria do cardápio sem apagar o histórico dos pedidos~~ | ✅ RF-02, §31 |
| 4 | Entregáveis da disciplina: C4 até o C3, matrizes de rastreabilidade e o documento 42010 | Artefato 04 |

## 30. Terminar localmente, parte 3 — a impressão automática da comanda (01 e 02/12/2026)

Segundo item de §29.7: o **RF-46**, *imprimir pedidos automaticamente*. O computador do balcão, com a tela da Fila aberta, imprime sozinho a comanda de cada pedido que entra na cozinha, numa térmica de 80 ou 58 mm, sem programa instalado: quem imprime é o próprio Chrome. Como em §28 e §29, as escolhas desta parte estão marcadas com **(a revisar)**. Os entregáveis da disciplina (item 4 de §29.7) ficam fora por agora, por decisão do dono do produto em 01/12/2026.

### 30.1 O que roda

| Tela | O que faz |
|---|---|
| PN-03 · Fila | Painel novo, fechado por padrão: **"Impressora deste computador: desligada"** ou **"imprime sozinha · 80 mm · completa"**. Aberto, mostra a caixa "Imprimir sozinho cada pedido que entra na cozinha", a **largura do papel** (80 ou 58 mm), o **formato da comanda** ("Completa" ou "Reduzida (produção)"), o botão "Imprimir teste" e a dica do atalho do Chrome. No detalhe de cada pedido que já passou da montagem, o botão **"Imprimir comanda"**, com a mensagem "Comanda do pedido nº 12 enviada para a impressora." |
| PN-03 · Fila, no celular | A linha do título quebra: o título fica em cima, cada filtro numa linha só e o "+ Novo pedido" inteiro (§30.5) |

A comanda impressa:

| Formato | O que leva |
|---|---|
| **Completa** (balcão e entrega) | A loja, "Pedido nº 12" em letra grande, "ENTREGA" ou "RETIRADA NO BALCÃO" com o canal, a hora da confirmação e a prevista, o cliente e o telefone, o endereço com a referência e "Ponto marcado no mapa", os itens com as opções, os itens do combo e a observação sublinhada, os valores (itens, descontos, entrega e total), o pagamento ("Dinheiro · a receber · troco para R$ 200,00", "Pix · pago") e "Impressa às 20:21" |
| **Reduzida** (produção) | O número, o tipo, os horários e os itens com as observações; sem cliente, endereço nem valores |

O "Imprimir teste" sai com uma régua de números: se a linha sai inteira, a largura escolhida está certa.

### 30.2 Regras e testes

| Regra | Onde | Teste |
|---|---|---|
| Sai sozinho cada pedido que **entrou na cozinha** (Pix confirmado, dinheiro ou cartão) e ainda não saiu nesta impressora, do mais antigo para o mais novo; o que espera o Pix não sai | `pedidosParaImprimir` | `impressora.test.ts` (web) |
| Só sai sozinho o pedido **confirmado nas últimas 2 horas**; o mais antigo, só pelo botão | `pedidosParaImprimir` | `impressora.test.ts` (web) |
| Ao ligar, o que **já está na cozinha conta como impresso**: só saem os pedidos que entrarem dali para frente | `jaNaCozinha` | `impressora.test.ts` (web) |
| A configuração é deste computador: desligada, 80 mm e completa por padrão; o que estiver estranho no navegador volta ao padrão. Os impressos ficam guardados dois dias | `lerImpressora`, `lerImpressos` | `impressora.test.ts` (web) |
| A comanda completa e a reduzida, a largura da página (80 ou 58 mm), retirada e Pix pago, o telefone numa linha só; todo texto do pedido é escapado (o nome do cliente não vira HTML) | `htmlDaComanda`, `htmlDoTeste` | `comanda-impressa.test.ts` (web) |
| Com **várias abas da Fila** abertas no mesmo computador, **só uma imprime sozinha**; fechada essa aba, a vez passa para a outra; ligar ou desligar numa aba vale nas outras | `esperarAVezDeImprimir`, `anotarImpressos` | `impressao.e2e.ts` |

### 30.3 Escolhas da construção (a revisar)

| # | Escolha | Motivo |
|---|---|---|
| CO-D102 | **Quem imprime é o Chrome do balcão**, aberto com a opção `--kiosk-printing` e a térmica como impressora padrão; sem programa instalado no computador e sem servidor de impressão **(a revisar)** | Custo zero e funciona com qualquer térmica que tenha driver no Windows. Um programa de impressão local (com várias impressoras e impressão pela rede) fica para quando a loja tiver mais de uma impressora |
| CO-D103 | **A configuração é de cada computador** (fica no navegador) e começa **desligada** **(a revisar)** | Cada balcão tem a sua impressora; o celular do gestor e os tablets da cozinha abrem o mesmo painel e não podem imprimir |
| CO-D104 | **Sai quando o pedido entra na cozinha**, não quando é feito **(a revisar)** | O pedido que espera o Pix pode nunca ser pago; a cozinha só começa o que está confirmado (RF-69) |
| CO-D105 | **Ao ligar, o que já está na cozinha não sai**, e **só sai sozinho o pedido confirmado nas últimas 2 horas**; o resto, pelo botão "Imprimir comanda" **(a revisar: o prazo)** | Ligar a impressora não pode despejar a fila inteira no papel (§30.5). Com a tela da Fila fechada, o pedido não sai; reaberta dentro de 2 horas, sai |
| CO-D106 | **Dois formatos, completa e reduzida, e duas larguras, 80 e 58 mm** **(a revisar)** | O RF-46 pede os dois formatos e as duas larguras; a completa serve ao balcão e à entrega, a reduzida à produção |
| CO-D107 | **Sem setores de produção:** a comanda sai inteira numa impressora. O RF-47 continua atendido pelas fases da cozinha (§14) **(a revisar)** | A Forneria tem uma cozinha só. Rotear item por setor, com uma impressora por setor, entra quando uma loja tiver mais de uma praça |
| CO-D108 | **Só a tela da Fila (PN-03) imprime sozinha**, e só uma aba por computador **(a revisar)** | É a tela que fica aberta no balcão o dia todo; os tablets da cozinha não têm impressora |

### 30.4 Decisões técnicas

| # | Decisão | Motivo |
|---|---|---|
| CO-T106 | A comanda é uma **página HTML pequena, do tamanho do papel** (`@page { size: 80mm auto; margin: 0 }`), em letra monoespaçada preta e grossa, montada por funções puras (`regras/comanda-impressa.ts`) | A térmica clareia o cinza; a página pura se testa sem navegador |
| CO-T107 | A página vai num **quadro (iframe) fora da tela**, e o navegador imprime só ele, um de cada vez, na ordem; o quadro sai depois de 1,5 s | A tela do painel não muda, e duas comandas não se misturam |
| CO-T108 | A configuração e os impressos ficam no **`localStorage`** (`comanda:impressora`, `comanda:impressos`); se o navegador recusar o armazenamento, a impressão continua, só que lembrando na memória da tela | Nada novo no servidor, nem migração; a configuração é da máquina, não da loja |
| CO-T109 | **Uma aba imprime por vez**, por uma trava do navegador (Web Locks, `comanda:impressao-automatica`); os impressos são relidos e somados a cada impressão; o evento `storage` leva a configuração às outras abas | Duas abas abertas imprimiam o pedido duas vezes (§30.5). A trava só existe em endereço com HTTPS ou em `localhost`; sem ela, cada aba imprime, como antes |
| CO-T110 | No teste de navegador, o `print` de cada quadro é trocado por uma função que guarda o texto da comanda | Não há impressora no teste; o texto é o que sairia no papel |

### 30.5 Erros encontrados e os testes de regressão

| Erro | Como apareceu | Teste que o reproduz | Correção |
|---|---|---|---|
| Ligar a impressão antes de a lista carregar fazia sair **de uma vez todos os pedidos parados na cozinha**, até de outros dias | Teste de navegador: saíram várias comandas, não uma | `impressora.test.ts` (pedido de outro dia não sai) e `impressao.e2e.ts` (só uma comanda no total) | A caixa de ligar só funciona com a lista carregada; só sai sozinho o pedido das últimas 2 horas (CO-D105) |
| No papel de 58 mm, o **telefone ao lado do nome quebrava no meio** | Comanda renderizada nas duas larguras | `comanda-impressa.test.ts` (telefone numa linha só) | O telefone ganhou uma linha só dele, sem quebra |
| Com **duas abas da Fila abertas**, o pedido saía **uma vez em cada aba**; desligar numa aba não desligava na outra | Revisão do código, confirmada pelo teste: saíram 2 comandas | `impressao.e2e.ts` (duas abas: sai uma vez; desligar numa desliga na outra; fechada a primeira, a outra imprime) | A trava do navegador e os impressos relidos a cada vez (CO-T109) |
| No celular, o título da Fila dividia a linha com os filtros, e **os filtros quebravam em três linhas** ("Em / andamento / 92"), com o "+ Novo pedido" espremido | Captura de tela da Fila a 390 px | `painel-celular.e2e.ts` (cada filtro numa linha, o "+ Novo pedido" com menos de 56 px de altura, sem rolagem lateral) | Abaixo de 720 px, a linha do título de todas as telas do painel quebra, e o filtro não encolhe |

### 30.6 Verificado

- **Navegador (`impressao.e2e.ts`):** ligada, o pedido que entra na cozinha sai uma vez, na completa; recarregar a tela não imprime de novo, e o pedido seguinte sai; pelo botão, sai na reduzida, sem valores. Desligada, nada sai. Com duas abas, sai uma vez só; desligar numa desliga na outra; fechada a aba que imprimia, a outra assume.
- **Comanda renderizada** nas duas larguras e nos dois formatos, conferida por captura de tela.
- **Captura de tela** da Fila a 390 px, com os filtros e o "+ Novo pedido" inteiros.

Total: 334 testes de unidade e 60 de integração na API, mais 79 no web e 40 de navegador. Na suíte inteira, dois testes do ponto de entrega estouraram o tempo porque outros testes rodavam ao mesmo tempo e a máquina ficou sem memória; rodados de novo, sozinhos, passaram.

### 30.7 O que falta terminar localmente

| # | Item | Requisito |
|---|---|---|
| ~~1~~ | ~~Registro de quem fez o quê~~ | ✅ RF-74, §29 |
| ~~2~~ | ~~Impressão automática da comanda~~ | ✅ RF-46, §30 |
| ~~3~~ | ~~Tirar item e categoria do cardápio sem apagar o histórico dos pedidos~~ | ✅ RF-02, §31 |
| 4 | Entregáveis da disciplina: C4 até o C3, matrizes de rastreabilidade e o documento 42010 | Artefato 04 · fora por agora (decisão de 01/12/2026) |

## 31. Terminar localmente, parte 4 — tirar item e categoria do cardápio sem apagar o histórico (02/12/2026)

Terceiro item de §30.7. Até aqui, o painel criava e editava itens e categorias, mas não tirava: o "D" do CRUD do RF-02 faltava. O histórico dos pedidos nunca dependeu do item, porque a linha do pedido guarda a cópia do nome, das opções e do preço, sem chave estrangeira para o cardápio (regra R5). Por isso **tirar do cardápio não apaga**: o item e a categoria ficam guardados com a data em que saíram, somem da loja e podem voltar. Como em §28 a §30, as escolhas desta parte estão marcadas com **(a revisar)**.

### 31.1 O que roda

| Tela | O que faz |
|---|---|
| PN-02 · Item do cardápio | **"Tirar do cardápio"**, à direita, longe do "Salvar", só para item que já existe. Pede confirmação ("Ele some da loja, das promoções e dos combos. Os pedidos feitos não mudam…") e avisa: "Calabresa saiu do cardápio. Os pedidos feitos não mudam." |
| PN-01 · Cardápio | **"Tirar a categoria do cardápio"**, ao lado de "Renomear categoria", com confirmação que conta os itens ("…com os 3 itens dela?"). Na coluna da esquerda, a seção **"Fora do cardápio"**, só quando há algo fora: as categorias (com quantos itens saíram junto) e os itens (com a categoria), do mais recente para o mais antigo, cada um com **"Pôr de volta"** |
| LJ-01, PN-07 · Lançamento, promoções e combos | O que saiu não aparece. O pedido com o item é recusado: "Calabresa saiu do cardápio." |
| PN-11 · Registro do dia | "tirou Calabresa do cardápio", "pôs Calabresa de volta no cardápio", e o mesmo para a categoria (RF-74) |
| PN-01 no celular | A página não alarga mais: a tabela de itens rola de lado dentro do cartão (§31.5) |

### 31.2 Regras e testes

| Regra | Onde | Teste |
|---|---|---|
| O item tirado sai da loja e não é mais pedido, nem como 2º sabor do meio a meio; continua guardado e volta como estava, com o preço, as opções, as etiquetas e o esgotado. Tirar de novo guarda a primeira data | `Cardapio.tirarItem`, `voltarComItem`, `ItemDeCardapio.tirar`, `voltar` | `cardapio.test.ts` |
| A categoria tirada leva os itens junto; ao voltar, voltam os que não tinham saído um a um. O item não volta enquanto a categoria dele estiver fora | `tirarCategoria`, `voltarComCategoria` | `cardapio.test.ts` |
| Nenhum item é criado ou movido para categoria fora do cardápio; o nome dela continua ocupado, com o aviso "Já existe a categoria Bebidas, fora do cardápio: volte com ela…" | `salvarItem`, `salvarCategoria` | `cardapio.test.ts` |
| No combo, o item tirado some do grupo e não é escolhido; grupo sem item tira o combo da loja; o combo guardado continua podendo ser salvo | `opcoesDoGrupo`, `cotarCombo`, `conferirCombo` | `combo.test.ts` |
| Na promoção, a 2ª pizza deixa de contar o item tirado; a promoção guardada continua podendo ser salva | `itensAlcancados`, `conferirAlvo` | `promocao.test.ts` |
| A data fica no banco, relida igual; pôr de volta apaga a data | `RepositorioDeCardapios` | `repositorio-de-cardapios.integracao.test.ts` |

### 31.3 Escolhas da construção (a revisar)

| # | Escolha | Motivo |
|---|---|---|
| CO-D109 | **Tirar do cardápio não apaga:** o item e a categoria ficam guardados com a data em que saíram e voltam com um toque. Não existe apagar de vez **(a revisar)** | O histórico já está a salvo na cópia da linha do pedido; guardar permite voltar com o item da estação (o panetone de dezembro) com a foto, as opções e as etiquetas |
| CO-D110 | **A categoria sai com os itens dela;** ao voltar, voltam os que não tinham saído um a um **(a revisar)** | Tira a categoria inteira de uma vez, e o item tirado antes, de propósito, não volta sem querer |
| CO-D111 | **O que saiu continua citado nas promoções e nos combos guardados, só não conta;** pondo de volta, volta a contar **(a revisar)** | Tirar um sabor não estraga a promoção nem o combo; o combo que fica sem escolha num grupo sai da loja sozinho, como com o esgotado (RF-81, regra 4) |
| CO-D112 | **Só o gestor tira e põe de volta** (a permissão `cardapio`), com a confirmação na tela **(a revisar)** | A mesma permissão de criar e editar o cardápio |
| CO-D113 | **A sacola que já tinha o item antes de ele sair segue até a confirmação**, como com o esgotado **(a revisar)** | A recusa vale ao pôr o item na sacola; conferir de novo na confirmação vale para os dois casos e entra quando a Forneria pedir |
| CO-D114 | **No celular, a tabela de itens rola de lado dentro do cartão**, e a chave "Esgotado hoje" fica à direita **(a revisar: trazer o esgotado para antes das etiquetas)** | A mesma solução do Fechamento; mudar a ordem das colunas mexe também na tela do computador |

### 31.4 Decisões técnicas

| # | Decisão | Motivo |
|---|---|---|
| CO-T111 | Migração `0021`: `cardapio.categoria.tirada_em` e `cardapio.item_cardapio.tirado_em` (nulo: está no cardápio) | — |
| CO-T112 | Rotas `PUT` e `DELETE /api/cardapio/itens/:id/fora` e `/api/cardapio/categorias/:id/fora` (204, `@Exige('cardapio')`, `@Registra`) e `GET /api/cardapio/fora` | O mesmo molde do esgotado (`PUT` e `DELETE …/esgotado`) |
| CO-T113 | A visão do cardápio (`GET /api/cardapio`), lida pela loja e pelo painel, não leva o que saiu; o painel pede o que saiu à parte | A loja, o lançamento, as promoções e os combos deixam de mostrar sem mudar nada neles |
| CO-T114 | A cotação recusa com `ITEM_FORA_DO_CARDAPIO` ("Calabresa saiu do cardápio."), antes de olhar o esgotado | A mensagem certa para a sacola guardada no celular do cliente |

### 31.5 Erros encontrados e os testes de regressão

| Erro | Como apareceu | Teste que o reproduz | Correção |
|---|---|---|---|
| No celular, a **tabela de itens do cardápio alargava a página para 486 px**, e a tela inteira rolava de lado | Captura de "Fora do cardápio" a 390 px; o defeito vinha de antes (o teste do celular abria o "+ Novo item", que esconde a tabela) | `cardapio.e2e.ts` ("no celular, a lista de itens não alarga a página") | A coluna do painel passa a `minmax(0, 1fr)` e a tabela rola dentro do cartão |
| A checagem "sem rolagem lateral" de `painel-celular.e2e.ts` **nunca falhava**: no modo celular, a janela cresce junto com a página | Medindo o erro de cima | O próprio `painel-celular.e2e.ts`, que agora compara com os 390 px da tela | Erro do teste; as telas que ele mede (lançamento, Testes e Fila) não tinham o defeito |

### 31.6 Verificado

- **Integração:** o item e a categoria tirados voltam do banco com a data, fora da loja; postos de volta, a loja mostra os dois de novo.
- **Navegador (`cardapio-fora.e2e.ts`):** o gestor tira um item pela tela de editar; ele some da tabela e da loja e aparece em "Fora do cardápio"; pôr o item numa sacola nova é recusado com "… saiu do cardápio."; o pedido antigo com ele continua com o nome na fila; tirar a categoria tira o outro item da loja; pondo de volta a categoria e o item, os dois voltam à tabela.
- **Capturas de tela** do cardápio, da seção "Fora do cardápio" e da tela de editar, a 1280 e a 390 px.

Total: 340 testes de unidade e 61 de integração na API, mais 79 no web e 42 de navegador. Na suíte inteira, rodada às 23h, o teste de entrega pela fila falhou uma vez: o filtro "Concluídos hoje" foi clicado antes de a tela receber a baixa do entregador; rodado de novo, passou 7 vezes seguidas.

### 31.7 O que falta terminar localmente

| # | Item | Requisito |
|---|---|---|
| ~~1~~ | ~~Registro de quem fez o quê~~ | ✅ RF-74, §29 |
| ~~2~~ | ~~Impressão automática da comanda~~ | ✅ RF-46, §30 |
| ~~3~~ | ~~Tirar item e categoria do cardápio sem apagar o histórico dos pedidos~~ | ✅ RF-02, §31 |
| 4 | Entregáveis da disciplina: C4 até o C3, matrizes de rastreabilidade e o documento 42010 | Artefato 04 · fora por agora (decisão de 01/12/2026) |

A lista de §28.6 está feita, menos o item 4. Próximo: o dono do produto revisa as escolhas marcadas **(a revisar)** de §28 a §31; depois, a subida do piloto ([21](21-implantacao-do-piloto.md)).
