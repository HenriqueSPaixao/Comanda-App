# FilaLista

Opção C da fila: lista com detalhe, para o painel do operador no balcão (tema `papel`, 1280 × 800).

- A lista mostra a fila inteira, uma linha por pedido: posição, número, canal, cliente, status, tempo, horário prometido e valor. Os filtros no topo separam Novos, Em preparo, Prontos e Em rota.
- O painel da direita mostra o pedido escolhido e concentra as ações: mudar a posição, ajustar o horário, avançar o status e enviar ao entregador.
- "Enviar ao entregador" mostra a mensagem que sai pelo WhatsApp da própria loja (link `wa.me`, sem custo), com o link da entrega para o entregador confirmar saída e entrega (RF-75, RF-76).
- Integração: se a página define `window.ComandaEnvio` (`entregadores`, `status()`, `enviar()`), o envio sai de verdade e, se falhar, oferece o link `wa.me` (regra 6). Quem usa isso é o protótipo `prototipo/envio-entregador` com o WAHA. Sem a integração, o card só simula.
- O histórico do pedido mostra quem mudou o quê e quando (trilha de auditoria, RF-74). Em "Ver como: Atendente" os controles de ordem e horário somem.
- Teclado: ↑ ↓ escolhe o pedido; Alt + ↑ ↓ muda a ordem.
- Ponto fraco: letra pequena para ler de longe; serve para o balcão, não para a cozinha.
- Sabores e preços são do cardápio real da Forneria; clientes, endereços e entregadores são fictícios.
