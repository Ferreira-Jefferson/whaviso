#!/usr/bin/env bash
# Banco de teste do backend num Postgres Docker, para máquina sem Postgres local.
# Cria (ou recria) o banco-base pedido com shim auth + migrations + seed.
# Os testes clonam esse banco-base em um banco por worker (ver test-support/README.md).
#
# Uso (de dentro de backend/):
#   bash scripts/banco_teste_docker.sh whaviso_dev_minhafrente
#   export PGPORT=54397 POSTGRES_PASSWORD=testes_dev PGDATABASE_BASE=whaviso_dev_minhafrente VITEST_MAX_FORKS=2
#   npm test
#
# Modo rápido: clona um banco-base já migrado e aplica só as migrations posteriores a um número.
#   bash scripts/banco_teste_docker.sh whaviso_dev_minhafrente --sobre whaviso_dev_base --depois 0099
#
# Dê um nome de banco por sessão de trabalho: duas sessões no mesmo nome derrubam o banco uma da outra.
set -euo pipefail

CONTAINER=whaviso-testes-db
PORTA=54397
SENHA=testes_dev
DB="${1:?informe o nome do banco-base, ex.: whaviso_dev_minhafrente}"
shift
SOBRE=""; DEPOIS=""
while [ $# -gt 0 ]; do
  case "$1" in
    --sobre) SOBRE="$2"; shift 2 ;;
    --depois) DEPOIS="$2"; shift 2 ;;
    *) echo "opção desconhecida: $1" >&2; exit 2 ;;
  esac
done
BACKEND="$(cd "$(dirname "$0")/.." && pwd)"

P() { docker exec -i -e PGCLIENTENCODING=UTF8 "$CONTAINER" psql -v ON_ERROR_STOP=1 -q -U postgres "$@"; }

if ! docker ps -a --format '{{.Names}}' | grep -qx "$CONTAINER"; then
  echo ">> criando o container $CONTAINER (porta $PORTA)"
  docker run -d --name "$CONTAINER" -e POSTGRES_PASSWORD="$SENHA" \
    -p "127.0.0.1:$PORTA:5432" pgvector/pgvector:pg16 -c max_connections=400 >/dev/null
fi
docker start "$CONTAINER" >/dev/null
until docker exec "$CONTAINER" pg_isready -U postgres >/dev/null 2>&1; do :; done

echo ">> recriando $DB"
P -d postgres -c "drop database if exists $DB with (force);" >/dev/null
if [ -n "$SOBRE" ]; then
  : "${DEPOIS:?--sobre pede --depois <número da última migration do banco-base>}"
  P -d postgres -c "create database $DB template $SOBRE;" >/dev/null
  for m in "$BACKEND"/supabase/migrations/0*.sql; do
    nome="$(basename "$m")"
    if [[ "${nome%%_*}" > "$DEPOIS" ]]; then
      echo "   aplicando $nome"
      P -d "$DB" < "$m" >/dev/null
    fi
  done
else
  P -d postgres -c "create database $DB;" >/dev/null
  P -d "$DB" < "$BACKEND/scripts/test_shim_auth.sql" >/dev/null
  # Um psql só para todas as migrations: docker exec por arquivo é lento no Windows.
  cat "$BACKEND"/supabase/migrations/0*.sql "$BACKEND/supabase/seed.sql" | P -d "$DB" >/dev/null
fi
echo ">> pronto: $DB em 127.0.0.1:$PORTA"
echo "   export PGHOST=127.0.0.1 PGPORT=$PORTA POSTGRES_PASSWORD=$SENHA PGDATABASE_BASE=$DB VITEST_MAX_FORKS=2"
