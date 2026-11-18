# GrupoOpcoes

Grupo de escolha única para montar a pizza: tamanho, borda, sabores.

- **O consumidor fornece:** `titulo`, `opcoes` (`id`, `nome`, `detalhe`, e `preco` **ou** `acrescimo`), `selecionada`/`onSelecionar`; `descricao` ("Escolha 1 opção") e `obrigatorio`.
- Tamanhos da Forneria: Pequena, Média e Grande, com o preço final da faixa do sabor (`preco`).
- Bordas mostram o acréscimo (`acrescimo`, exibido como "+ R$ 10,00"). A primeira opção é "Sem borda recheada", já marcada.
- Grupo obrigatório recebe o selo "Obrigatório" e começa sem nada marcado. O botão de adicionar só libera depois da escolha. Nunca deixe pré-marcada uma opção que custa mais.
- Mais de um sabor: um grupo por sabor ("1º sabor", "2º sabor"). A regra da Forneria vai na `descricao`: "Cobrada pelo preço cheio do sabor mais caro." Ela precisa aparecer antes do preço mudar.
- Cabeçalho em `fundo-suave`, opções em `fundo-elevado` separadas por `linha`. Radio marcado em `marca-acao`.
