#!/bin/sh
# Backup do Comanda (artefato 21): o banco inteiro, os papéis do banco e as fotos do cardápio,
# criptografados (AES-256), numa pasta do servidor e, se configurado, numa cópia fora dele.
# O cron do servidor roda todo dia de madrugada:
#   15 3 * * *  /opt/comanda/scripts/backup.sh >> /var/log/comanda-backup.log 2>&1
#
# Lê do .env da raiz: POSTGRES_USER, SENHA_DO_BACKUP (obrigatórias), DESTINO_DO_BACKUP
# (padrão /var/backups/comanda), DIAS_DE_BACKUP (padrão 30) e RCLONE_DESTINO (opcional:
# a cópia fora do servidor, ex.: "b2:comanda-backups"; exige o rclone configurado).
set -eu
cd "$(dirname "$0")/.."

# Lê uma variável do .env sem executar o arquivo (valores com espaço ou $ não quebram nada).
ler() { grep -E "^$1=" .env 2>/dev/null | tail -n 1 | cut -d= -f2- || true; }

USUARIO=$(ler POSTGRES_USER)
SENHA_DO_BACKUP=${SENHA_DO_BACKUP:-$(ler SENHA_DO_BACKUP)}
DESTINO=${DESTINO_DO_BACKUP:-$(ler DESTINO_DO_BACKUP)}
DESTINO=${DESTINO:-/var/backups/comanda}
DIAS=${DIAS_DE_BACKUP:-$(ler DIAS_DE_BACKUP)}
DIAS=${DIAS:-30}
RCLONE_DESTINO=${RCLONE_DESTINO:-$(ler RCLONE_DESTINO)}
export COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.yml:docker-compose.producao.yml}"

[ -n "$USUARIO" ] || { echo "falta POSTGRES_USER no .env" >&2; exit 1; }
[ -n "$SENHA_DO_BACKUP" ] || { echo "falta SENHA_DO_BACKUP no .env (guarde-a também fora do servidor)" >&2; exit 1; }
export SENHA_DO_BACKUP

mkdir -p "$DESTINO"
chmod 700 "$DESTINO"
quando=$(date -u +%Y%m%d-%H%M%S)
cifrar() { openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -pass env:SENHA_DO_BACKUP -out "$1"; }

# 1. Papéis do banco (com as senhas): o restauro num servidor novo precisa deles antes do banco.
docker compose exec -T banco pg_dumpall -U "$USUARIO" --roles-only | cifrar "$DESTINO/papeis-$quando.sql.enc"
# 2. O banco inteiro, no formato do pg_restore.
docker compose exec -T banco pg_dump -U "$USUARIO" -d comanda -Fc | cifrar "$DESTINO/banco-$quando.dump.enc"
# 3. As fotos do cardápio (a pasta que a API grava).
docker compose exec -T api tar czf - -C /dados/fotos . | cifrar "$DESTINO/fotos-$quando.tgz.enc"

# Um arquivo vazio é backup que falhou calado.
for arquivo in "$DESTINO/papeis-$quando.sql.enc" "$DESTINO/banco-$quando.dump.enc" "$DESTINO/fotos-$quando.tgz.enc"; do
  [ -s "$arquivo" ] || { echo "backup vazio: $arquivo" >&2; exit 1; }
done

find "$DESTINO" -name '*.enc' -mtime "+$DIAS" -delete
if [ -n "$RCLONE_DESTINO" ]; then
  rclone copy "$DESTINO" "$RCLONE_DESTINO" --include '*.enc'
  echo "cópia fora do servidor: $RCLONE_DESTINO"
fi
echo "backup $quando pronto em $DESTINO"
