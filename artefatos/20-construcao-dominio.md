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
| 3 | Implementar janelas | 🟡 LJ-01 e PN-01 rodando (§8); as demais telas do [15](15-casos-de-uso-reais.md) nas próximas rodadas |
| 4 | Implementar relatórios | — não há relatórios no Ciclo 1 |
| 5 | Implementar o esquema do banco | ✅ migração 0001, aplicada na subida do container (§8) |
| 6 | Escrever código de teste | ✅ 75 testes de unidade e de fronteira + 4 de integração com o banco |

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
| **Cardápio novo** | Busca e etiquetas ✅ (§11), promoções e combos (RF-81 a RF-83), cada parte com o cadastro no painel |
| **4. Cozinha** | KDS em tempo real (UC16), WebSocket, fila do painel |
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
| Tela PN-02 (editar item e categoria): a API já existe, a tela não | Junto com a configuração da loja (UC10, Ciclo 2) ou antes, se a Forneria precisar |
| **Fotos** (18/11): só 4 itens têm foto, que são recortes de baixa resolução do Instagram da loja. Guadalupe, Sertaneja e Nutella com M&M seguem o README do design system; a foto de milho, cebola e azeitona (sabor não identificado) foi para a Portuguesa. Por decisão do dono do produto, as pizzas sem foto própria **repetem a mais parecida, provisoriamente** (Calabresa, Camarão, Marguerita e KitKat). Os refrigerantes 2 L (Coca-Cola e Guaraná Antarctica) ganharam fotos de produto enviadas pelo dono do produto em 19/11. Entram pela carga inicial (`ItemDeCardapio.definirFoto`), sem trocar foto já definida | **Confirmar com a Forneria** e pedir as fotos originais; o envio de fotos pelo painel vem com a PN-02 |
| Capa (forno) e logo da loja no cabeçalho: os arquivos já estão no design system | Com a marca do restaurante (UC21, Ciclo 2) ou antes, se o dono do produto pedir |
| Manifesto e funcionamento offline da PWA | Antes do piloto |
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
| Quem tem o link do pedido vê nome, telefone e endereço (não há login de cliente no Ciclo 1) | Rever na rodada 6, com o login |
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
| **Aviso perdido:** se o servidor está fora do ar quando o Mercado Pago avisa, o pedido espera a próxima tentativa dele (a cada 15 min). Aconteceu no teste com o pedido nº 2, criado com o túnel fechado | Conciliação: de tempos em tempos, consultar no gateway os Pix pendentes; junto com o aviso ao operador do UC04 |
| O Pix expira em 30 min, mas o pedido continua "Aguardando pagamento" | Tratar a expiração (cancelar ou gerar outro Pix) junto com o aviso ao operador do UC04 |
| Pix pago com valor diferente do pedido só vai para o log | Aviso no painel, com o UC04 |
| Evento que esgota as 10 tentativas fica parado na outbox, só com erro no log | Tela de eventos com falha, junto com o painel |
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
