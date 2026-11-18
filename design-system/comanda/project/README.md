Comanda é a plataforma de delivery por trás das lojas dos restaurantes. O nome vem do bloquinho em que o garçom anota o pedido. A identidade é **marinho e ouro**, com a coroa de louros do logo: seriedade de instituição, de quem cuida do pedido do começo ao fim. O papel (creme) e o grafite seguem como fundos das telas. Assinatura: *O pedido certo, na hora certa.*

## Onde esta marca aparece

- **Nas telas internas:** cozinha (KDS), painel da loja, app do entregador e console do provedor.
- **Nunca na loja do cliente.** Lá aparece o tema do restaurante (ex.: o design system da Forneria Guadalupe), montado com os componentes `window.Comanda`.
- Os nomes dos tokens de cor são os mesmos dos temas de restaurante (`fundo`, `texto`, `marca`, `marca-acao`…). O Comanda é só mais um conjunto de valores para os mesmos papéis, mais os tokens de status.
- Os componentes desta marca ficam em `window.ComandaPainel` (React 18), com estilos em `components/bundle.css`.

## Voz e conteúdo

- Direta e operacional: a tela fala com quem está trabalhando no horário de pico. Frases curtas, sem exclamação, sem emoji.
- Botões dizem o que acontece com o pedido, com verbo no infinitivo: "Iniciar preparo", "Marcar como pronto", "Despachar", "Confirmar pagamento".
- Fale com o operador por "você" quando precisar de uma frase inteira: "Confira no extrato antes de confirmar."
- Número de pedido sempre com "#": "#1043". Horário em 24h: "19:42". Tempo decorrido em mm:ss: "12:48". Valores em `R$ 81,00` (`ComandaPainel.formatarPreco`).
- Itens como a cozinha fala: "Guadalupe (G)", "Meio a meio (M)" com "½ Calabresa · ½ Portuguesa" embaixo, "Borda Catupiry".

## Cor

- **Tema `papel` (claro)** é o padrão do painel e do entregador. **Tema `grafite` (escuro)** é o padrão do KDS: na cozinha, a tela escura brilha menos e deixa os status saltarem.
- `marca` / `marca-acao` é a cor da ação principal: **marinho** no tema `papel` e **ouro** no tema `grafite`, como no logo. Texto na cor da marca (links, botão fantasma) usa `marca-texto`.
- `ouro` é o dourado da coroa: filetes, detalhes e ícones da marca. Nunca é status. No tema claro, como texto, só a partir de 24px.
- Barra com o logo (cabeçalho do painel e do KDS): fundo `barra-marca` (marinho nos dois temas), logo e item ativo em `ouro-barra`, menus em `sobre-barra-marca`. Use os arquivos de `design-system/comanda/logo-final/`.
- `status-novo` é marinho no claro e azul no escuro, onde o ouro já é a ação e precisa ficar distinto.
- **O semáforo é reservado.** `status-atencao` (âmbar puxado para o laranja, para não se confundir com o ouro) = precisa de ação logo (Pix para conferir, 80% do tempo). `status-atrasado` (vermelho) = passou do tempo ou deu problema. `status-pronto` (verde) = pronto ou pago. Nenhuma dessas cores aparece por enfeite.
- Status sempre com ícone **e** palavra. O vermelho de atrasado é pelo menos 3:1 mais escuro que o verde de pronto, para quem tem daltonismo.
- Fundo de status sempre com o seu par de texto: `sobre-status-atencao`, `sobre-status-atrasado`, `sobre-status-pronto`, `sobre-marca`.
- Texto em `texto` e `texto-suave` sobre `fundo`, `fundo-elevado` e `fundo-suave`: todas as combinações passam de 4,5:1 nos dois temas.

## Tipografia

- **IBM Plex Sans** em toda a interface: `titulo-tela`, `titulo-secao`, `corpo`, `corpo-forte`, `rotulo`, `legenda`.
- No KDS, os estilos maiores (`kds-item`, `kds-detalhe`, `kds-acao`) servem para ler a 1–2 m da tela.
- **IBM Plex Mono** para números: `numero-pedido`, `cronometro`, `valor`, `numero`. Os algarismos têm largura fixa: o cronômetro não "pula" e as colunas de valores alinham. Lembra a comanda impressa.
- As duas famílias vêm do Google Fonts (`components/bundle.css` importa).

## Logo

- **Logo oficial:** COMANDA em maiúsculas romanas (Cinzel Black, já em curvas), com filete e losango, sobre uma coroa de louros dourada. A versão principal é ouro sobre marinho.
- Manual completo (versões, ícone, área de proteção, tamanho mínimo, cores, usos incorretos e aplicações): página "Logo Comanda". Arquivos SVG, PNG e `favicon.ico` em `design-system/comanda/logo-final/`.
- Escolha a versão pelo fundo: ouro claro sobre marinho; marinho com coroa em ouro antigo sobre fundo claro; uma cor (marinho, branco ou preto) para carimbo, impressora térmica e foto.
- Em barras e cabeçalhos estreitos, use o logo **horizontal** (coroa com "C" ao lado do nome). Abaixo de 120 px de largura, só o ícone.
- Ícone do app: o "C" dentro da coroa, em `ouro-barra` sobre `barra-marca`, com cantos de 14/64. No favicon de 16 px fica só o "C".
- Histórico das propostas: cards "PropostasLogo", "PropostasLogoItalia", "OpcoesLouros" e "OpcoesCoroa" (a versão escolhida é a 08 do OpcoesCoroa, levada para o marinho).

## Espaço, forma e elevação

- Grade de 4px. Ticket e card com padding `espaco-4`. Entre tickets, `espaco-3`. Entre colunas, `espaco-6`.
- Cantos pequenos (`raio-sm` 4px, `raio-md` 8px, `raio-lg` 12px): é ferramenta de trabalho, densa e precisa.
- Pouca sombra (`sombra-cartao`). Quem separa as camadas é o `fundo-elevado`.
- Toque mínimo `alvo-toque` (44px) no painel e no entregador. No KDS, `alvo-toque-cozinha` (56px).
- Foco de teclado com o token `foco` (2px da cor do fundo e depois 2px de marinho no claro ou de ouro no escuro).

## Iconografia

- Ícones de traço 2px, pontas redondas, 18px, no estilo Lucide (licença ISC), em `ComandaPainel.Icone`: `check`, `x`, `alerta`, `relogio`, `chama`, `sino`, `moto`, `sacola`, `recibo`. *Substituição sinalizada:* a marca ainda não tem ícones próprios.
- Cada status tem o seu ícone: sino (novo), relógio (em preparo), chama (no forno), recibo (conferir Pix), alerta (atrasado), check (pronto).

## Componentes

- `Botao`: primário, secundário, perigo, fantasma e tamanho cozinha.
- `SeloStatus`: o semáforo do pedido.
- `Cronometro`: tempo desde o pedido, que escala conforme o tempo de preparo.
- `TicketPedido`: o pedido como a cozinha lê.
- `ConferenciaPix`: conferência do Pix manual no painel (RF-42).
- `TelaKDS` (em Telas): a tela de referência da cozinha. Pedidos e horários nela são exemplos, com sabores reais da Forneria.
- **Opções da fila** (`FilaQuadro`, `FilaTrilho`, `FilaLista`): três propostas clicáveis para a fila de pedidos, lado a lado para escolher. Seguem o requisito de 12/11/2026: fila única para todos os canais, sequência mantida, ordem e horário alteráveis só por quem tem permissão. A `FilaLista` também mostra o envio da entrega ao WhatsApp do entregador.
