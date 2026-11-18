A Forneria Guadalupe é uma pizzaria de forno a lenha que abre à noite. A marca vive do fogo: fotos escuras iluminadas pela brasa, tijolo, o vermelho do letreiro e o âmbar das faixas do cardápio impresso. Este sistema é o **tema da Forneria** aplicado à loja online do Comanda.

## Como o sistema se divide

- **Componentes são da plataforma.** `window.Comanda` (Botao, CardProduto, BarraCarrinho…) é igual para todo restaurante do Comanda. Nunca crie componente exclusivo da Forneria. Se faltar algo, o componente entra para todos.
- **Tokens têm nome de papel, não de cor.** `marca`, `marca-acao`, `destaque`, `fundo`. Outro restaurante troca os *valores* e mantém os *nomes*. Por isso nenhum componente pode citar um hexadecimal.
- **É da Forneria:** os valores de cor, o logo, as fotos, a fonte de títulos (`display`) e a de assinatura (`script`).
- **É da plataforma:** componentes, a fonte de interface (`sans`), espaçamento, raios, sombras e tamanhos.
- Este tema vale só para as **telas do cliente** (loja, sacola, pagamento, acompanhamento). Cozinha (KDS), painel da loja e app do entregador usam a marca Comanda.

## Voz e conteúdo

A voz dos posts é calorosa e apetitosa: *"A clássica Calabresa Cheese, um sabor surpreendente, irresistível e cheio de personalidade!"*, *"Pizza artesanal e assada no forno a lenha"*, *"Celebre o amor com sabor que fica na memória"*.

- Na interface, seja direto e sem exclamação: "Adicionar à sacola", "Pedido confirmado", "Saiu para entrega". Exclamação fica para a assinatura e para campanhas ("DIA DE PROMOÇÃO").
- Fale com o cliente por "você".
- Nome de sabor como está no cardápio da loja ("Guadalupe", "Nutella com M&M", "Carne seca com banana da terra"). Erros de digitação do impresso ("Chesse") são corrigidos no digital ("Cheese") só depois de confirmar com a loja.
- Escreva "mussarela", como a loja escreve.
- Na descrição, liste só o que diferencia o sabor. A base que se repete (mussarela, molho e orégano) aparece uma vez, na nota do `TituloSecao`. No impresso ela ocupa o começo de toda descrição; no celular, isso gastaria as duas linhas do card.
- Tamanhos: **Pequena, Média, Grande**. O preço segue a faixa da categoria (Tradicionais 43/46/49, Especiais 49/54/59, Especiais do Chef 60/64/69). O card mostra "a partir de" com o preço da Pequena.
- Mais de um sabor: *"cobrada pelo preço cheio do sabor mais caro"*. Diga isso na escolha de sabores, antes do preço mudar.
- Preço sempre no formato `R$ 43,00` (`Comanda.formatarPreco`).
- Horário como nos posts: "Ter a Qui · 19h às 22h", "Sex a Dom · 19h às 23h".
- Na tela do cliente diga **sacola**. "Carrinho" é o termo do domínio e do código.
- Os posts usam emoji nas legendas (😋 🤤). A interface não usa nenhum.

## Cor

- O tema padrão é `brasa` (escuro), porque a loja funciona à noite e o Instagram é escuro e iluminado pelo fogo. O tema `massa` (claro) atende quem prefere fundo claro e o uso de dia.
- `marca` é o vermelho exato do logo (#EB3238). Use no logo, em ícones grandes e em títulos de 24px ou mais. Ele **não** serve de fundo de botão: com texto branco, fica em 4,16:1.
- Ação = `marca-acao` com `sobre-marca` (5,0:1). O vermelho cheio é reservado para o que leva ao pedido: botão +, aba ativa, `BarraCarrinho`, botão de confirmar.
- Vermelho como texto (link, preço promocional, botão fantasma) = `marca-texto`.
- `marca-profunda` (#970303) é o vermelho escuro das etiquetas de preço do cardápio impresso. Ele aparece só na etiqueta de preços do `TituloSecao`.
- `destaque` (#FCAC2E) é o âmbar das faixas do cardápio impresso. Use só como fundo de selo, com `sobre-destaque`, no máximo um por card.
- Texto principal em `texto`, apoio em `texto-suave`, sobre `fundo`, `fundo-elevado` ou `fundo-suave`. Todas as combinações passam de 4,5:1 nos dois temas.
- `erro` sempre vem com ícone ou palavra: o vermelho da marca já está na tela inteira, então a cor sozinha não avisa nada.
- Nenhum estado depende só de cor: "Aberto agora" tem ponto **e** palavra.

## Tipografia

- Títulos em **Anton** (`titulo-1`, `titulo-2`, `titulo-3`), sempre em CAIXA ALTA, como o letreiro e os títulos do cardápio. Títulos de seção usam `titulo-2` dentro do `TituloSecao`.
- A interface inteira usa **Montserrat**, a sans dos posts de horário: `nome-item`, `preco`, `corpo`, `botao`, `rotulo`, `legenda`.
- **Yellowtail** (`assinatura`) é só para a frase de assinatura, uma vez por tela. Nunca em botão, preço ou parágrafo. A cursiva original do logo não foi identificada, e a Yellowtail é a substituta mais próxima.
- As três fontes vêm do Google Fonts (`components/bundle.css` importa).

## Imagens

- Use fotos reais da casa: pizza de perto, forno aceso, brasa, tijolo. Luz quente e fundo escuro, como no Instagram. Nunca use banco de imagens.
- Foto de produto quadrada (`foto-produto`, 104px), com `raio-md`, e o recheio ocupando o quadro.
- Sabor sem foto mantém o espaço da foto reservado, com um marcador (`CardProduto` sem `imagem`), até a loja enviar a foto. Nunca use a foto de outro sabor.
- Texto ou logo sobre foto só com degradê até `sobreposicao`, e o texto em `sobre-foto`.
- As fotos de `Fotos` são recortes de capturas do Instagram, em baixa resolução. Só 3 dos cerca de 40 sabores têm foto. Prioridade de fotografia: Especiais do Chef e os mais vendidos.

## Logo

- `logo-vermelho.png` (tinta `marca`) sobre fundo claro. `logo-branco.png` sobre foto ou fundo escuro, como nos posts e no rodapé do cardápio.
- Largura mínima de 120px, com espaço livre de `espaco-4` em volta.
- Nunca recolorir, esticar, contornar ou colocar sobre foto sem `sobreposicao`.
- A marca não tem símbolo quadrado. O ícone do app (PWA) e o favicon ainda precisam ser desenhados. Hoje a loja na Bigdim usa um print de tela de celular como ícone.

## Espaço, forma e elevação

- Grade de 4px. Margem lateral da tela em `espaco-4`, entre cards `espaco-3`, entre seções `espaco-6`.
- `raio-md` em botões, cards e fotos. `raio-pilula` em abas, seletor de quantidade e botão +. `raio-lg` em folha inferior e banner. `raio-sm` em selos e etiqueta de preços.
- `sombra-cartao` nos cards. `sombra-flutuante` em tudo que flutua (barra da sacola, folha inferior).
- Todo controle tem ao menos `alvo-toque` (44px). O foco de teclado usa o token `foco`: 2px da cor do fundo e depois 2px sólidos (âmbar no escuro, carvão no claro).
- Mobile primeiro: a tela de referência tem 390px.

## Iconografia

- A Forneria não tem ícones próprios. Os componentes usam `Comanda.Icone`: traço de 2px, pontas redondas, 20px, no estilo Lucide (licença ISC). Ícones disponíveis: `mais`, `menos`, `sacola`, `relogio`, `moto`, `recibo`, `imagem`. *Substituição sinalizada:* ícones novos seguem o mesmo traço.
- Ícone herda a cor do texto ao lado. Ícone sozinho, sem texto, sempre tem `aria-label`.

## Componentes

React 18, expostos em `window.Comanda`, com estilos em `components/bundle.css`.

- `CabecalhoLoja`: capa com logo, status, horário e condições de entrega.
- `AbasCategoria`: categorias do cardápio que grudam no topo.
- `TituloSecao`: título da seção com a etiqueta de preços por tamanho.
- `CardProduto`: item do cardápio, com ou sem foto.
- `GrupoOpcoes`: tamanho, borda, sabores.
- `SeletorQuantidade`: menos e mais.
- `BarraCarrinho`: "Ver sacola" fixa no rodapé.
- `Botao` e `Selo`: as peças básicas.
- `TelaCardapio` (em Telas) é a tela de referência montada com o cardápio real. Tempo de entrega, taxa e pedido mínimo nela ainda são exemplos.
