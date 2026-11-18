# SeletorQuantidade

Controle de menos e mais para a quantidade de um item.

- **O consumidor fornece:** `valor` e `onAlterar` (controlado) ou só `valor` inicial; `min`, `max`; `rotulo` com o nome do item para leitor de tela.
- Na folha "Monte sua pizza", use `min` 1. Na sacola, use `min` 0: chegar a zero remove o item, e a interface confirma com "Item removido" e a opção "Desfazer".
- `max` vem do estoque quando houver limite. No limite, o + fica desabilitado.
- Ícones em `marca-texto`, borda em `borda-controle`. Cada botão tem `alvo-toque`.
