# AbasCategoria

Faixa de categorias do cardápio que rola na horizontal e marca a seção atual.

- **O consumidor fornece:** `categorias` (na ordem do cardápio), `ativa` e `onSelecionar` para rolar até a seção; `fixas` para grudar no topo.
- Use logo abaixo do `CabecalhoLoja`, com `fixas`, para a faixa acompanhar a rolagem.
- Nome da categoria igual ao título da seção, em frase comum ("Pizzas doces"). O título da seção é que vai em CAIXA ALTA (`titulo-2`).
- Ativa em `marca-acao`/`sobre-marca`; inativas em `fundo-suave`/`texto`. Altura mínima `alvo-toque`.
- Até 8 categorias. Mais que isso pede uma revisão do cardápio, não uma faixa maior.
