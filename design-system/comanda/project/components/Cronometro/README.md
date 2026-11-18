# Cronometro

Tempo desde o pedido em mm:ss, que muda de cor conforme o tempo de preparo previsto (SLA).

- **O consumidor fornece:** `inicio` (timestamp em ms, conta sozinho) ou `segundos` (valor fixo); `slaMinutos` (o tempo de preparo da loja, RF-22).
- Abaixo de 80% do SLA fica em `texto`. A partir de 80%, `status-atencao-texto` com ícone de alerta. A partir de 100%, `status-atrasado-texto`.
- Sempre em `cronometro` (IBM Plex Mono): os algarismos têm largura fixa e o número não "pula" a cada segundo.
- Conta desde o pedido, não desde o início do preparo. É o tempo que o cliente está esperando.
- Dentro do cabeçalho colorido do `TicketPedido`, herda a cor do cabeçalho.
