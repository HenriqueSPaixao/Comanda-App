# SeloStatus

Status do pedido com ícone e palavra. É o semáforo do Comanda.

- **O consumidor fornece:** `status` (`novo`, `preparo`, `forno`, `pronto`, `atrasado`, `conferir`); `children` só para trocar o texto.
- Cada cor tem um único significado:
  - `novo`: azul (`status-novo`). Chegou e espera alguém começar.
  - `preparo` e `forno`: neutro (`fundo-suave`). Andando bem, não pede atenção.
  - `conferir`: âmbar (`status-atencao`). Pix manual esperando conferência.
  - `atrasado`: vermelho (`status-atrasado`). Passou do tempo.
  - `pronto`: verde (`status-pronto`). Pronto ou pago.
- Nunca use vermelho, âmbar ou verde para decorar. Se tudo tiver cor, nada chama atenção.
- O ícone e a palavra aparecem sempre. Quem não distingue vermelho de verde lê a palavra, e o vermelho fica mais escuro que o verde.
