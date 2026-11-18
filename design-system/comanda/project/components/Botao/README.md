# Botao

Botão das telas internas: `primario` para o próximo passo do pedido, `secundario` para alternativas, `perigo` para recusar e cancelar, `fantasma` para ações leves.

- **O consumidor fornece:** `children` (rótulo), `variante`, `onClick`; `tamanho="cozinha"` no KDS; `bloco` para ocupar a largura; `icone` opcional.
- O rótulo diz o que acontece com o pedido, com verbo no infinitivo: "Iniciar preparo", "Marcar como pronto", "Despachar", "Confirmar pagamento". Nunca "OK".
- Um `primario` por card ou ticket: é o próximo passo do fluxo.
- `perigo` é contorno vermelho (`status-atrasado-texto`), nunca preenchido: recusar não pode ser o botão mais chamativo. Peça o motivo logo depois.
- No KDS, use `tamanho="cozinha"` (`alvo-toque-cozinha`, 56px): a mão pode estar ocupada, com luva ou molhada.
