# Comanda

Plataforma de delivery white-label e multi-tenant (Web/PWA). A **Forneria Guadalupe** é o restaurante piloto.

- **Documentação do projeto** (requisitos, análise, projeto e arquitetura): [`artefatos/`](artefatos/00-indice-artefatos.md)
- **Código:** monorepo pnpm, em TypeScript
  - [`apps/api`](apps/api/): NestJS, monólito modular
  - [`apps/web`](apps/web/): telas em React
  - [`packages/contratos`](packages/contratos/): dados e eventos entre módulos

## Como rodar na sua máquina

Precisa de **Node.js 24** e do **Docker Desktop**.

```bash
corepack pnpm install        # dependências
corepack pnpm preparar       # cria o .env com senhas aleatórias (uma vez só)
docker compose up --build    # banco, API e telas
```

Depois abra:

- **Loja do cliente:** http://forneria.localhost:8080
- **Painel da loja:** http://forneria.localhost:8080/painel. Nesta fase o painel **não tem login** e só deve rodar na sua máquina.

Para parar, use `docker compose down`. Para apagar também o banco e recomeçar do zero, use `docker compose down -v`.

## Testes

```bash
corepack pnpm test                                   # testes de unidade (sem banco)
corepack pnpm typecheck                              # checagem de tipos
corepack pnpm --filter @comanda/api test:integracao  # contra o banco do docker compose
```

O prefixo `corepack` só é necessário se o comando `pnpm` não estiver disponível. Para ativá-lo, rode `corepack enable` uma vez num terminal como administrador.

## Segredos

O arquivo `.env` guarda senhas e **nunca vai para o git**. O modelo, sem valores, é o [`.env.example`](.env.example).
