# CardProduto

Item do cardápio: texto à esquerda e, à direita, a foto quadrada com o botão + por cima.

- **O consumidor fornece:** `nome`, `descricao`, `preco` (number, em reais); opcionais `imagem`, `aPartirDe`, `precoAntigo`, `selos`, `esgotado`, `onAdicionar` (botão +) e `onAbrir` (toque no card abre "Monte sua pizza").
- Pizza: mostre o preço da Pequena com `aPartirDe`. O + abre a escolha de tamanho, não adiciona direto.
- Descrição: só o que diferencia o sabor, separado por vírgula, até duas linhas. A base comum (mussarela, molho e orégano) fica na `nota` do `TituloSecao`.
- Sem `imagem`, o espaço da foto continua reservado (`fundo-suave`, contorno tracejado em `linha` e ícone de imagem) até a loja enviar a foto. Assim o layout não muda quando as fotos chegarem. Nunca use foto de outro sabor nem de banco de imagens.
- Promoção: `precoAntigo` maior que `preco`. O preço novo vai em `marca-texto` e o antigo fica riscado.
- `esgotado` esconde o +, troca os selos por "Esgotado" e apaga a foto. O item continua visível.
- Selo `marca` "Da casa" para a pizza que leva o nome da loja (Guadalupe). Selo `destaque` "Mais pedido" só com dado real de vendas.
