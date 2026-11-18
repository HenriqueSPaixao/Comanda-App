# Protótipo: envio da entrega pelo WAHA

Roda no seu computador a fila do painel (opção C, card `FilaLista` do design system do Comanda) e manda a entrega de verdade para o WhatsApp do entregador, pelo [WAHA](https://waha.devlike.pro/).

Este protótipo testa o modo **cliente não oficial** da SRS ([06 §3.2.1.3](../../artefatos/06-especificacao-requisitos-ieee830.md), regras 4 a 6).

> **Risco.** O WAHA imita o WhatsApp Web. O número conectado pode ser bloqueado sem aviso, mesmo sem denúncia. Se o número for o seu pessoal, o bloqueio leva junto o seu WhatsApp. Para testar, prefira um chip secundário.

## 1. Subir o WAHA

Rode no PowerShell, dentro de `prototipo/envio-entregador/waha/`. Essa pasta fica fora do Git, porque guarda as senhas e a sessão do WhatsApp.

```powershell
docker pull devlikeapro/waha
docker run --rm -v "${PWD}:/app/env" devlikeapro/waha init-waha /app/env
docker run -it --env-file .env -v "${PWD}/sessions:/app/.sessions" --rm -p 3000:3000 --name waha devlikeapro/waha
```

O segundo comando gera o `waha/.env` com `WAHA_API_KEY` e a senha do painel.

Depois:
1. Abra `http://localhost:3000/dashboard` e entre com o usuário e a senha do `waha/.env`.
2. Inicie a sessão `default`.
3. Quando o status for `SCAN_QR_CODE`, abra o QR code e leia com o celular: **WhatsApp › Aparelhos conectados › Conectar aparelho**.
4. O status muda para `WORKING`.

## 2. Configurar o protótipo

```powershell
Copy-Item .env.example .env
```

No `.env`, preencha:
- `WAHA_API_KEY` com a mesma chave do `waha/.env`;
- `ENTREGADORES` no formato `Nome:55DDNNNNNNNNN` (DDI, DDD e número, só dígitos).

Para o primeiro teste, use o seu próprio número ou o de alguém avisado.

## 3. Rodar

```powershell
node servidor.mjs
```

Abra `http://localhost:8080`.

1. Em **Prontos para sair**, escolha o **#1043**.
2. Toque em **Enviar ao entregador**, escolha o nome e toque em **Enviar pelo WhatsApp**.
3. A mensagem chega no celular do entregador, e o pedido passa para **Em rota**.

Se o WAHA estiver desligado ou recusar o envio, a tela mostra o motivo e oferece **Abrir WhatsApp pelo link** (`wa.me`). É a volta automática para o link da regra 6.

## Como funciona

- **Página:** `servidor.mjs` monta a página com os arquivos do design system (`tokens.json`, `bundle.css`, `bundle.js` e o preview da `FilaLista`), mais a configuração `window.ComandaEnvio`.
- **Envio:** quem fala com o WAHA é o servidor. A chave e os telefones nunca vão para o navegador.
  - `GET /api/sessions/{sessão}` informa se o WhatsApp está conectado (`WORKING`).
  - `GET /api/contacts/check-exists` acha o número certo. No Brasil, alguns números estão no WhatsApp sem o nono dígito.
  - `POST /api/sendText` envia a mensagem.
- **Segurança:** o servidor só aceita conexões do próprio computador (`127.0.0.1`), porque ele envia mensagens do seu WhatsApp.
- **Telas:** as telas da fila são geradas por `design-system/comanda/fila-src/montar.py`. Mudou a tela? Rode o script e recarregue a página.
