# API do Comanda (monólito modular NestJS). Construída a partir da raiz do repositório:
#   docker compose build api
FROM node:24-alpine AS construcao
WORKDIR /repo
RUN corepack enable
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml tsconfig.base.json ./
COPY packages/contratos/package.json packages/contratos/
COPY apps/api/package.json apps/api/
RUN pnpm install --frozen-lockfile --filter "@comanda/api..."
COPY packages/contratos packages/contratos
COPY apps/api apps/api
RUN pnpm --filter @comanda/api run construir \
 && pnpm --filter @comanda/api deploy --prod --legacy /saida

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=construcao /saida/package.json ./package.json
COPY --from=construcao /saida/node_modules ./node_modules
COPY --from=construcao /repo/apps/api/dist ./dist
COPY --from=construcao /repo/apps/api/migracoes ./migracoes
# Pasta das fotos do cardápio (PN-02): o volume nasce com o dono certo a partir daqui.
RUN mkdir -p /dados/fotos && chown node:node /dados/fotos
# Sem root (DA-04). As senhas chegam por variável de ambiente, nunca na imagem.
USER node
EXPOSE 3000
CMD ["sh", "-c", "node dist/ferramentas/migrar.js && exec node dist/main.js"]
