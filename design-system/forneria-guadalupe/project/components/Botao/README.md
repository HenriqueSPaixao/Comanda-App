# Botao

Botão da loja: `primario` para o que leva ao pedido, `secundario` para alternativas e `fantasma` para ações leves.

- **O consumidor fornece:** `children` (rótulo), `variante`, `onClick`; `bloco` para ocupar a largura toda; `icone` opcional.
- `primario` usa `marca-acao` com `sobre-marca`. Reserve para avançar o pedido: adicionar, ir para o pagamento, confirmar. Um primário por área visível.
- Rótulo começa com verbo e diz o resultado: "Adicionar à sacola · R$ 49,90", "Pagar com Pix". Nunca "OK" ou "Enviar".
- `secundario` (contorno em `borda-controle`) para "Ver cardápio", "Escolher outro endereço".
- `fantasma` (texto em `marca-texto`) para ações leves e reversíveis: "Limpar sacola", "Editar".
- Desabilitado só quando a ação é impossível ("Loja fechada"). Diga o motivo no rótulo, nunca deixe um botão cinza sem explicação.
- Altura `altura-botao` (48px), canto `raio-md`. Foco com o token `foco`.
