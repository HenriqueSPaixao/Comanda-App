# TicketPedido

O pedido como a cozinha lê: número, cronômetro, tipo, itens com sabores e borda, observação e o próximo passo.

- **O consumidor fornece:** `numero`, `tipo` (`Entrega`/`Retirada`), `hora`, `status` (`novo`, `preparo`, `forno`, `pronto`), `segundos` e `slaMinutos`, `itens` (`qtd`, `nome`, `detalhes`), `observacao` e `acao` (`rotulo`, `onClick`).
- O cabeçalho mostra o estado: azul quando é novo, neutro em andamento, âmbar a partir de 80% do tempo, vermelho quando atrasa, verde quando fica pronto. O componente escala sozinho pelo tempo; quem consome só informa o status do fluxo.
- Nome do item com o tamanho entre parênteses: "Guadalupe (G)". Meio a meio: nome "Meio a meio (M)" e cada metade nos `detalhes` ("½ Calabresa"). A borda também vai nos detalhes.
- Observação do cliente vai em `observacao`, com fundo âmbar: é o que mais se perde na cozinha.
- Um único botão no rodapé: o próximo passo ("Iniciar preparo", "Marcar como pronto", "Despachar"). Desfazer e cancelar ficam no painel, longe da mão da cozinha.
- Não mostra preço nem dados do cliente: a cozinha não precisa deles.
