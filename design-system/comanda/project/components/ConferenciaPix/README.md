# ConferenciaPix

Card do painel para conferir um Pix manual: o valor esperado, o comprovante que o cliente anexou e os botões Confirmar e Recusar.

- **O consumidor fornece:** `numero`, `cliente`, `valor`, `enviadoEm`, `comprovante` (URL da imagem), `onVerComprovante`, `onConfirmar`, `onRecusar`.
- Aparece no topo do painel enquanto houver Pix para conferir, com o selo `conferir` (âmbar). O pedido só entra na cozinha depois de "Confirmar pagamento".
- O texto de ajuda fica sempre visível: conferir no extrato do banco o valor, a data e quem recebeu. O comprovante sozinho não prova nada.
- "Recusar" pede o motivo em seguida e avisa o cliente pelo WhatsApp.
- O valor vai grande, em `valor` (mono): é o número que o operador compara com o extrato.
