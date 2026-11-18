# FilaQuadro

Opção A da fila: quadro por status, com as colunas Novos, Em preparo e Prontos, no KDS (tema `grafite`, 1280 × 800).

- É a evolução da `TelaKDS` atual. Cada coluna mostra os pedidos na ordem da fila, de cima para baixo.
- A faixa em cima de cada `TicketPedido` traz a posição na fila, o canal de origem (Site, WhatsApp, iFood, Manual) e o horário prometido ao cliente, com a marca "ajustado" quando alguém mudou à mão.
- Quem tem permissão muda a ordem dentro da coluna (arrastando o ticket ou pelas setas) e ajusta o horário de 5 em 5 minutos. Em "Ver como: Cozinha" os controles somem.
- "Simular pedido novo" mostra a entrada automática: o pedido cai no fim da fila, venha de onde vier.
- Ponto fraco: a fila fica dividida em três colunas, e a ordem só muda dentro de cada uma. "Qual é o próximo?" exige olhar duas colunas.
- Requisitos: RF-69 a RF-74 (SRS §3.2.1.2). Sabores e preços são do cardápio real da Forneria; clientes e endereços são fictícios.
