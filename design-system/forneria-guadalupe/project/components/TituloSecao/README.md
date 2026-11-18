# TituloSecao

Título de seção do cardápio em CAIXA ALTA, com a etiqueta de preços por tamanho, como as faixas do cardápio impresso.

- **O consumidor fornece:** `titulo`; `precos` (`[{ tamanho, preco }]`) quando a seção inteira segue uma tabela única; `nota` para a base comum dos sabores; `id` para a âncora da aba.
- A Forneria precifica por faixa: Tradicionais 43/46/49, Especiais 49/54/59, Especiais do Chef 60/64/69 (Pequena/Média/Grande). A etiqueta mostra essa faixa uma vez, e os cards mostram "a partir de".
- Seção com mais de uma faixa (Pizzas Doces tem duas): deixe sem `precos`. Cada card mostra o próprio "a partir de".
- `nota` leva a base que se repete em todos os sabores ("Todas com mussarela, molho e orégano, salvo indicação."). Assim a descrição de cada card mostra só o que diferencia o sabor.
- Etiqueta em `marca-profunda` com `sobre-marca`. É o único uso de `marca-profunda`.
