# Telas (PWAs) servidas pelo Caddy, que também repassa /api para a API.
# Construída a partir da raiz do repositório: docker compose build web
FROM node:24-alpine AS construcao
WORKDIR /repo
RUN corepack enable
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml tsconfig.base.json ./
COPY apps/web/package.json apps/web/
RUN pnpm install --frozen-lockfile --filter "@comanda/web..."
COPY design-system/forneria-guadalupe/project/tokens.json design-system/forneria-guadalupe/project/
COPY design-system/forneria-guadalupe/project/components design-system/forneria-guadalupe/project/components
COPY design-system/comanda/project/tokens.json design-system/comanda/project/
COPY design-system/comanda/project/components design-system/comanda/project/components
COPY design-system/comanda/logo-final/svg design-system/comanda/logo-final/svg
COPY apps/web apps/web
RUN pnpm --filter @comanda/web run build

FROM caddy:2-alpine
COPY apps/web/Caddyfile /etc/caddy/Caddyfile
# Produção (docker-compose.producao.yml): HTTPS sob demanda e a pasta dos certificados, que o
# volume herda com o dono certo (o Caddy roda sem root, usuário 1000).
COPY apps/web/Caddyfile.producao /etc/caddy/Caddyfile.producao
RUN mkdir -p /dados/caddy && chown 1000:1000 /dados/caddy
COPY --from=construcao /repo/apps/web/dist /srv
EXPOSE 8080
