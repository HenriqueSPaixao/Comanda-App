# Implantação do Piloto — Roteiro do Servidor (Comanda / Forneria Guadalupe)

> Artefato da fase **Construir (1)**, último item do bloco "antes do piloto" (27/11/2026). Põe no ar a disposição física atual do [artefato 18 §8.1](18-arquitetura-camadas-implantacao.md): um servidor Linux com três contêineres. Sem método do Larman: é o roteiro de operação.
> Arquivos: [`docker-compose.producao.yml`](../docker-compose.producao.yml), [`apps/web/Caddyfile.producao`](../apps/web/Caddyfile.producao), [`scripts/backup.sh`](../scripts/backup.sh), [`scripts/restaurar.sh`](../scripts/restaurar.sh) e as chaves em [`.env.example`](../.env.example). O que foi construído e testado está em [20 §26](20-construcao-dominio.md).

## 1. O que vai para o servidor

| Contêiner | O que faz | Guarda em volume |
|---|---|---|
| `web` (Caddy) | HTTPS automático por endereço de loja; as telas; repassa `/api` | `certificados` (os certificados do Let's Encrypt) |
| `api` (NestJS) | Os 6 módulos, o tempo real, o distribuidor de eventos e a conferência dos Pix; roda as migrações ao subir | `fotos-da-loja` (fotos do cardápio) |
| `banco` (PostgreSQL 18) | Os dados, com isolamento por loja | `dados-banco` |

Só as portas 80 e 443 abrem para a internet; o banco escuta só no próprio servidor.

**HTTPS sob demanda.** Cada loja fica em `<loja>.<domínio>` e o console em `console.<domínio>`. O Caddy pede o certificado na primeira visita a cada endereço, depois de perguntar à API se ele é de uma loja cadastrada (`/api/interno/dominio-permitido`, fechada para a internet). Loja nova no console já sai com HTTPS, sem mexer no servidor.

## 2. Escolhas antes de começar

| Escolha | Recomendação | Por quê |
|---|---|---|
| Servidor | VPS Linux em São Paulo, 2 vCPU e 4 GB de memória, Ubuntu 24.04 LTS | Tempo de resposta baixo para o KDS e o celular do cliente; os volumes e o WebSocket são simples numa VPS |
| Domínio da plataforma | Um domínio próprio (ex.: `.com.br` no registro.br), com o DNS num serviço que aceite registro curinga (`*`) | As lojas viram subdomínios sem cadastro a mais |
| Cópia do backup fora do servidor | Armazenamento de objetos barato (ex.: Backblaze B2 ou Cloudflare R2) pelo `rclone` | Se o servidor sumir, o backup não some junto |
| Monitoramento | Um serviço gratuito que acessa `/api/saude` de 5 em 5 minutos e avisa por e-mail | Saber da queda antes da loja ligar |

**Escolhas do dono do produto (28/11/2026):**
- **Servidor:** Hostinger KVM 2 no datacenter de São Paulo (2 vCPU, 8 GB, 100 GB NVMe), Ubuntu 24.04 LTS sem painel. Cerca de US$ 8,79/mês com 24 meses pagos adiante; a renovação fica entre US$ 15 e 29/mês. Os preços vieram de fontes de terceiros e se confirmam no checkout.
- **Domínio e DNS:** um `.com.br` no Registro.br (cerca de R$ 40/ano), com o DNS na Cloudflare (gratuita): registros `A` de `@` e de `*` para o IP do servidor, em "somente DNS" (nuvem cinza), para o Caddy emitir os certificados.
- Descartados: Vultr São Paulo (cerca de US$ 30/mês, sem contrato), Magalu Cloud (R$ 153 a 193/mês, mais o tráfego) e a camada grátis da Oracle (sem garantia de vaga e com risco de a conta ser encerrada).

## 3. Preparar o servidor (uma vez)

1. Criar um usuário com `sudo` e entrar só com chave SSH (`PasswordAuthentication no`, `PermitRootLogin no`).
2. Firewall: `ufw allow OpenSSH && ufw allow 80/tcp && ufw allow 443/tcp && ufw enable`.
3. Atualizações de segurança automáticas: `apt install unattended-upgrades`.
4. Docker Engine e o plugin `docker compose`, pelo repositório oficial do Docker.
5. DNS do domínio: registros `A` de `<domínio>` e de `*.<domínio>` apontando para o IP do servidor.

## 4. Primeira subida

1. `git clone` do repositório em `/opt/comanda`.
2. `cp .env.example .env && chmod 600 .env` e preencher. **Nenhum valor vai para o git nem para print.**

   | Chave | Valor em produção |
   |---|---|
   | `POSTGRES_USER`, `POSTGRES_PASSWORD`, `SENHA_MOD_*`, `SENHA_COMANDA_DISTRIBUIDOR` | Senhas novas, geradas com `openssl rand -base64 32` (nunca as do ambiente local) |
   | `PIX_GATEWAY` | `mercado-pago` (a API não sobe com o simulado fora do ambiente local) |
   | `MERCADO_PAGO_*` | As credenciais **de produção** da conta que recebe o dinheiro da Forneria; o e-mail do pagador é o da loja |
   | `DOMINIO_DA_PLATAFORMA` | O domínio escolhido |
   | `CARGA_INICIAL`, `DOMINIO_FORNERIA` | `forneria` e `forneria.<domínio>` (cria a loja com o cardápio na primeira subida) |
   | `CHAVE_DO_CONSOLE` | `openssl rand -base64 32` |
   | `EMAIL_DOS_CERTIFICADOS` | Um e-mail que alguém lê |
   | `SENHA_DO_BACKUP` | `openssl rand -base64 32`, **com uma cópia guardada fora do servidor** |
   | `AMBIENTE_LOCAL`, `GESTOR_INICIAL_*`, `PROVEDOR_INICIAL_*` | **Vazios** (o arquivo de produção força `AMBIENTE_LOCAL=false`) |

3. Subir: `docker compose -f docker-compose.yml -f docker-compose.producao.yml up -d --build`.
4. Conferir: `curl -s https://forneria.<domínio>/api/saude` responde `{"ok":true}` (o primeiro acesso leva alguns segundos, enquanto o certificado sai).
5. Conta do console, pelo terminal do servidor: `docker compose exec api node dist/ferramentas/provedor.js criar <e-mail> <nome>`. A senha temporária aparece só ali. Em `https://console.<domínio>`, trocar a senha e ligar o app autenticador.
6. No console, abrir a Forneria e gerar o acesso do gestor. O gestor entra no painel, troca a senha e configura a loja (horário, bairros, mínimo e preparo, PN-09) e o cardápio (PN-02).
7. Mercado Pago: cadastrar o webhook `https://forneria.<domínio>/api/webhooks/pix/<id da loja>`. O id sai de `docker compose exec banco psql -U <POSTGRES_USER> -d comanda -tAc "select id from plataforma.tenant where dominio = 'forneria.<domínio>'"`. Fazer um Pix de R$ 1,00 de verdade e ver o pedido ir para a cozinha.
8. **Impressora do balcão** (RF-46, [20 §30](20-construcao-dominio.md)), no computador do balcão, com a térmica já instalada no Windows:
   1. Em *Configurações › Bluetooth e dispositivos › Impressoras*, desligar "Permitir que o Windows gerencie minha impressora padrão" e deixar a térmica como **padrão**. Nas preferências dela, papel de 80 mm (ou 58 mm) e corte automático, se tiver.
   2. Atalho do Chrome na área de trabalho com o destino `"C:\Program Files\Google\Chrome\Application\chrome.exe" --kiosk-printing https://forneria.<domínio>/painel/fila`. Com `--kiosk-printing`, o Chrome imprime direto na impressora padrão, sem a janela de impressão. A opção só vale se o Chrome começar pelo atalho: fechar todas as janelas dele antes.
   3. Entrar com a conta do balcão. Na Fila, abrir "Impressora deste computador", escolher a largura e o formato e tocar em "Imprimir teste": a linha de números tem de sair inteira.
   4. Marcar "Imprimir sozinho cada pedido que entra na cozinha". O celular do gestor e os tablets da cozinha ficam com a impressão desligada, que é o padrão.

## 5. Backup e restauração

- **Todo dia:** `crontab -e` com `15 3 * * * /opt/comanda/scripts/backup.sh >> /var/log/comanda-backup.log 2>&1`. O script guarda o banco, os papéis do banco e as fotos, cifrados, em `DESTINO_DO_BACKUP`; apaga os de mais de `DIAS_DE_BACKUP` dias; e, com `RCLONE_DESTINO`, copia para fora do servidor.
- **Todo mês, a conferência:** `scripts/restaurar.sh <data do backup>` restaura num banco à parte, mostra quantas lojas, pedidos e itens voltaram ao lado dos de produção, conta as fotos e apaga o banco de teste. Backup que nunca foi restaurado não conta como backup.
- **Desastre:** num servidor novo preparado como no §3 e §4 (sem a carga inicial), `docker compose stop api`, `scripts/restaurar.sh <data> --producao` e `docker compose up -d api`.

## 6. Atualizar

1. Rodar o backup antes (`scripts/backup.sh`): as migrações só andam para a frente.
2. `git pull` e `docker compose -f docker-compose.yml -f docker-compose.producao.yml up -d --build`. A API roda as migrações novas ao subir.
3. Conferir `/api/saude`, uma tela da loja e as mensagens com falha no console.
4. Deu errado: voltar ao commit anterior, subir de novo e, se a migração estragou dados, restaurar o backup do passo 1.

## 7. No dia a dia

| O quê | Onde |
|---|---|
| Está no ar? | Monitor externo em `/api/saude` |
| Mensagens entre módulos que pararam | Console › Mensagens com falha |
| Logs | `docker compose logs -f api` (5 arquivos de 10 MB por contêiner) |
| Pix que não chegou | A conferência dos Pix roda de minuto em minuto; o log da API mostra o que ela aprovou ou expirou |

## 8. Verificado na máquina de desenvolvimento

- `docker compose config` com os dois arquivos: a web só publica as portas 80 e 443; a API sobe com `AMBIENTE_LOCAL=false`.
- `caddy validate` do `Caddyfile.producao` dentro da imagem: configuração válida; a pasta dos certificados nasce com o dono do Caddy.
- `/api/interno/dominio-permitido`: 200 para a loja e o console, 404 para endereço desconhecido.
- `scripts/backup.sh` e `scripts/restaurar.sh` contra o ambiente local: três arquivos cifrados; o banco restaurado à parte voltou com 15 lojas, 184 pedidos e 14 itens, iguais aos do banco em uso, e as 4 fotos.

O que só dá para verificar no servidor: o certificado de verdade do Let's Encrypt, o Pix de produção e o webhook vindo do Mercado Pago.

## 9. Pendências

| Pendência | Quando |
|---|---|
| Uma conta do Mercado Pago para a plataforma toda (as variáveis do `.env`): serve para o piloto com uma loja | Credenciais por loja antes da segunda loja |
| A loja com domínio próprio (ex.: `pedidos.forneriaguadalupe.com.br`) precisa de cadastro do domínio na loja | Se a Forneria pedir |
| Atualização com o site fora do ar por alguns segundos enquanto a API reinicia | Aceito no piloto |
| Limite de tentativas por endereço e cache do resolvedor em memória: valem com uma instância | Antes de rodar mais de uma |
