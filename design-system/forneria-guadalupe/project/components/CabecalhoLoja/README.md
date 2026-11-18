# CabecalhoLoja

Topo da loja: foto de capa com o logo branco e, abaixo, o status, o horário e as condições de entrega.

- **O consumidor fornece:** `nome`, `capa` (foto do forno ou da brasa), `logo` (`logo-branco.png`), `aberto`, `horario`, `tempoEntrega`, `taxaEntrega` (a menor entre os bairros), `pedidoMinimo`.
- A capa recebe um degradê até `sobreposicao`, e o logo fica embaixo à esquerda, sempre na versão branca.
- O status vem do horário de funcionamento da loja, não de um botão manual. Com a loja fechada, mostre "Fechado" e o próximo horário ("Abre amanhã às 19h").
- Taxa por bairro: mostre "Entrega a partir de" com a menor taxa. O valor exato aparece quando o cliente informa o endereço.
- Sem foto de capa, o fundo fica em `fundo-suave` e o nome aparece em `titulo-2`.
