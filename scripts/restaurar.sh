#!/bin/sh
# Restaura um backup do Comanda (artefato 21).
#
#   scripts/restaurar.sh 20261127-031500
#     Conferência (todo mês): restaura num banco à parte, comanda_restaurado, conta o que voltou
#     e apaga. Não toca no banco nem nas fotos de produção.
#
#   scripts/restaurar.sh 20261127-031500 --producao
#     Desastre: troca o banco e as fotos de produção pelos do backup. Pare a API antes
#     (docker compose stop api) e suba de novo depois.
#
# Lê do .env: POSTGRES_USER e SENHA_DO_BACKUP; DESTINO_DO_BACKUP é onde estão os arquivos.
set -eu
cd "$(dirname "$0")/.."
ler() { grep -E "^$1=" .env 2>/dev/null | tail -n 1 | cut -d= -f2- || true; }

QUANDO=${1:?informe o backup, ex.: 20261127-031500}
MODO=${2:-conferencia}
USUARIO=$(ler POSTGRES_USER)
SENHA_DO_BACKUP=${SENHA_DO_BACKUP:-$(ler SENHA_DO_BACKUP)}
DESTINO=${DESTINO_DO_BACKUP:-$(ler DESTINO_DO_BACKUP)}
DESTINO=${DESTINO:-/var/backups/comanda}
export COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.yml:docker-compose.producao.yml}"
export SENHA_DO_BACKUP
decifrar() { openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass env:SENHA_DO_BACKUP -in "$1"; }

for arquivo in papeis-$QUANDO.sql.enc banco-$QUANDO.dump.enc fotos-$QUANDO.tgz.enc; do
  [ -s "$DESTINO/$arquivo" ] || { echo "não achei $DESTINO/$arquivo" >&2; exit 1; }
done

# Papéis primeiro; num servidor que já tem os papéis, o "já existe" é esperado.
decifrar "$DESTINO/papeis-$QUANDO.sql.enc" | docker compose exec -T banco psql -q -U "$USUARIO" -d postgres >/dev/null 2>&1 || true

if [ "$MODO" = "--producao" ]; then
  decifrar "$DESTINO/banco-$QUANDO.dump.enc" | docker compose exec -T banco pg_restore -U "$USUARIO" -d comanda --clean --if-exists --exit-on-error
  decifrar "$DESTINO/fotos-$QUANDO.tgz.enc" | docker compose run --rm -T --no-deps --entrypoint sh api -c 'tar xzf - -C /dados/fotos'
  echo "produção restaurada do backup $QUANDO; suba a API: docker compose up -d api"
  exit 0
fi

ALVO=comanda_restaurado
docker compose exec -T banco dropdb -U "$USUARIO" --if-exists "$ALVO"
docker compose exec -T banco createdb -U "$USUARIO" "$ALVO"
decifrar "$DESTINO/banco-$QUANDO.dump.enc" | docker compose exec -T banco pg_restore -U "$USUARIO" -d "$ALVO" --exit-on-error
contar() { docker compose exec -T banco psql -tA -U "$USUARIO" -d "$1" -c "select (select count(*) from plataforma.tenant) || ' lojas, ' || (select count(*) from pedidos.pedido) || ' pedidos, ' || (select count(*) from cardapio.item_cardapio) || ' itens do cardápio'"; }
echo "no backup:   $(contar "$ALVO")"
echo "em produção: $(contar comanda)"
echo "fotos no backup: $(decifrar "$DESTINO/fotos-$QUANDO.tgz.enc" | tar tzf - | grep -c '\.\(webp\|jpg\|png\)$' || true)"
docker compose exec -T banco dropdb -U "$USUARIO" "$ALVO"
echo "conferência do backup $QUANDO feita; o banco de teste foi apagado"
