# BarraCarrinho

Barra fixa no rodapé com a quantidade de itens, "Ver sacola" e o total. É o caminho principal para fechar o pedido.

- **O consumidor fornece:** `quantidade`, `total` (em reais), `onAbrir`; `rotulo` opcional.
- Aparece assim que entra o primeiro item e some com a sacola vazia (o componente devolve `null`).
- Fica fixa no rodapé, com margem `espaco-4` e `sombra-flutuante`, sobre um degradê até `fundo`, para não cobrir o último card.
- Na interface do cliente o rótulo é "Ver sacola", o termo que quem pede delivery já conhece. "Carrinho" fica no código e nos artefatos.
- O total é dos itens. Taxa de entrega e desconto aparecem só na sacola, nunca somados escondidos aqui.
