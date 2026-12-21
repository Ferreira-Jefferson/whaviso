#!/usr/bin/env bash
# Sobe o laboratório de personas (só dev, nada toca o Supabase cloud):
#   1. Postgres no Docker (container whaviso-personas-db, porta 54399), com schema e seed;
#   2. Supabase Auth local (auth_local.mjs, porta 54398);
#   3. api (:3001) apontando para o banco do laboratório, com Asaas, emissor fiscal e mapas falsos;
#   4. zap (:3102) com o WhatsApp falso (valida o HMAC, não fala com a Meta);
#   5. atendente (:3103) com o LLM falso e determinístico;
#   6. front (Vite, :5173) apontando para a api e o auth locais.
# Os falsos ligam só com LABORATORIO_PERSONAS=1, que este script define. Nada sai para a rede.
# Não cria .env: passa tudo por variável de ambiente. Logs e estado em .claude/personas-qa/estado/.
#
# O banco é recriado sozinho quando uma migration, o seed ou a semente mudam desde a última subida.
# Assim, a rodada sempre roda com as correções da leva. --recriar-banco força a recriação.
#
# Uso (de qualquer pasta):  bash backend/scripts/personas/subir.sh [--recriar-banco]
# Parar:                    bash backend/scripts/personas/descer.sh
set -euo pipefail

AQUI="$(cd "$(dirname "$0")" && pwd)"
BACKEND="$(cd "$AQUI/../.." && pwd)"
RAIZ="$(cd "$BACKEND/.." && pwd)"
ESTADO="${PERSONAS_ESTADO:-$RAIZ/.claude/personas-qa/estado}"
LOGS="$ESTADO/logs"
mkdir -p "$LOGS"
mkdir -p "$ESTADO/caixa-postal" "$ESTADO/compartilhado"
# O estado (perfis, tokens, logs) nunca entra no git.
[ -f "$ESTADO/.gitignore" ] || echo "*" > "$ESTADO/.gitignore"
export PERSONAS_ESTADO="$ESTADO"

CONTAINER=whaviso-personas-db
DB=whaviso_personas
AUTH_PORTA="${PERSONAS_AUTH_PORTA:-54398}"
P() { docker exec -i -e PGCLIENTENCODING=UTF8 "$CONTAINER" psql -v ON_ERROR_STOP=1 -q -U postgres "$@"; }

if ! docker ps -a --format '{{.Names}}' | grep -qx "$CONTAINER"; then
  echo ">> criando container $CONTAINER"
  docker run -d --name "$CONTAINER" -e POSTGRES_PASSWORD=personas_dev -p 127.0.0.1:54399:5432 pgvector/pgvector:pg16 >/dev/null
fi
docker start "$CONTAINER" >/dev/null
until docker exec "$CONTAINER" pg_isready -U postgres >/dev/null 2>&1; do :; done

existe=$(P -d postgres -tAc "select 1 from pg_database where datname='$DB'" || true)
# Impressão digital do schema: migrations + seed + semente. Mudou? O banco fica velho e é recriado.
impressao=$(cat "$BACKEND"/supabase/migrations/0*.sql "$BACKEND/supabase/seed.sql" "$AQUI/semente_laboratorio.sql" | sha256sum | cut -c1-64)
anterior=$(cat "$ESTADO/banco.sha256" 2>/dev/null || true)
ultima=$(ls "$BACKEND"/supabase/migrations/0*.sql | tail -1 | xargs basename)
if [[ "$existe" == "1" && "$impressao" != "$anterior" && "${1:-}" != "--recriar-banco" ]]; then
  echo ">> migrations mudaram desde a última subida: o banco será recriado"
fi
if [[ "${1:-}" == "--recriar-banco" || "$existe" != "1" || "$impressao" != "$anterior" ]]; then
  echo ">> recriando banco $DB (shim auth + migrations + seed)"
  P -d postgres -c "drop database if exists $DB with (force);" >/dev/null
  P -d postgres -c "create database $DB;" >/dev/null
  P -d "$DB" < "$BACKEND/scripts/test_shim_auth.sql" >/dev/null
  # Um psql só para todas as migrations: docker exec por arquivo é lento no Windows.
  cat "$BACKEND"/supabase/migrations/0*.sql "$BACKEND/supabase/seed.sql" | P -d "$DB" >/dev/null 2>"$LOGS/migrations.log"
  P -d "$DB" < "$AQUI/semente_laboratorio.sql" >/dev/null
  echo '{}' > "$ESTADO/auth_refresh.json"   # zera os refresh tokens do banco anterior
  echo "$impressao" > "$ESTADO/banco.sha256"
  echo "   banco pronto, com as migrations até $ultima"
else
  echo ">> banco em dia, com as migrations até $ultima"
fi

# Libera a porta só se quem escuta nela for um node (sobra de uma subida anterior).
# Nunca encerra outro programa: se a porta for de outro processo, avisa e para.
liberar_porta() {
  local pid nome
  pid=$(netstat -ano 2>/dev/null | grep -E "(127\.0\.0\.1|0\.0\.0\.0|\[::1\]|\[::\]):$1 " | grep LISTENING | awk '{print $NF}' | head -1 || true)
  [[ -z "$pid" || "$pid" == "0" ]] && return 0
  nome=$(tasklist //FI "PID eq $pid" //FO CSV //NH 2>/dev/null | head -1 | cut -d, -f1 | tr -d '"')
  if [[ "$nome" == "node.exe" ]]; then
    taskkill //PID "$pid" //F >/dev/null 2>&1 || true
  else
    echo "!! a porta $1 está com outro programa ($nome, PID $pid). Libere a porta e rode de novo."
    exit 1
  fi
}
ZAP_PORTA="${PERSONAS_ZAP_PORTA:-3102}"
ATENDENTE_PORTA="${PERSONAS_ATENDENTE_PORTA:-3103}"
for porta in "$AUTH_PORTA" 3001 5173 "$ZAP_PORTA" "$ATENDENTE_PORTA"; do liberar_porta "$porta"; done

# Segredos de mentira do laboratório (só dev). LABORATORIO_PERSONAS=1 liga os falsos (Asaas, nota fiscal,
# mapas, LLM e WhatsApp). Sem esta variável os serviços usam o provedor real, e em produção ela derruba o boot.
export LABORATORIO_PERSONAS=1
MASTER="laboratorio-personas-chave-mestra-local-0001"
LLM_MASTER="laboratorio-personas-chave-llm-local-0001"
FISCAL_MASTER="laboratorio-personas-chave-fiscal-local-0001"
META_SEGREDO="laboratorio-personas-segredo-meta-0001"
ASAAS_TOKEN="laboratorio-personas-token-webhook-asaas-0001"

echo ">> auth local (:$AUTH_PORTA)"
( cd "$BACKEND" && PERSONAS_AUTH_PORTA=$AUTH_PORTA nohup node scripts/personas/auth_local.mjs </dev/null >"$LOGS/auth.log" 2>&1 & )

echo ">> api (:3001)"
( cd "$BACKEND/apps/api" && \
  NODE_ENV=development PORT=3001 HOST=127.0.0.1 \
  DATABASE_URL="postgresql://whaviso_api:whaviso_api_dev@127.0.0.1:54399/$DB" \
  SUPABASE_URL="http://127.0.0.1:$AUTH_PORTA" APP_URL="http://localhost:5173" \
  MASTER_KEY="$MASTER" LLM_MASTER_KEY="$LLM_MASTER" FISCAL_MASTER_KEY="$FISCAL_MASTER" \
  ASAAS_AMBIENTE=sandbox ASAAS_WALLET_ID="wallet-laboratorio" ASAAS_WEBHOOK_TOKEN="$ASAAS_TOKEN" \
  RATE_LIMIT_DESLIGADO=true LOG_LEVEL=warn \
  nohup node --import tsx --watch src/server.ts </dev/null >"$LOGS/api.log" 2>&1 & )

echo ">> zap (:$ZAP_PORTA, WhatsApp falso)"
( cd "$BACKEND/apps/zap" && \
  NODE_ENV=development PORT="$ZAP_PORTA" HOST=127.0.0.1 \
  DATABASE_URL="postgresql://whaviso_zap:whaviso_zap_dev@127.0.0.1:54399/$DB" \
  MASTER_KEY="$MASTER" META_APP_SECRET="$META_SEGREDO" META_VERIFY_TOKEN="laboratorio-personas-verify" \
  SCHEDULER_INTERVAL_MS=1500 LOG_LEVEL=warn \
  nohup node --import tsx --watch src/server.ts </dev/null >"$LOGS/zap.log" 2>&1 & )

echo ">> atendente (:$ATENDENTE_PORTA, LLM falso)"
( cd "$BACKEND/apps/atendente" && \
  NODE_ENV=development PORT="$ATENDENTE_PORTA" HOST=127.0.0.1 \
  DATABASE_URL="postgresql://whaviso_atendente:whaviso_atendente_dev@127.0.0.1:54399/$DB" \
  MASTER_KEY="$MASTER" LLM_MASTER_KEY="$LLM_MASTER" ATENDENTE_INTERVALO_MS=1500 LOG_LEVEL=info \
  nohup node --import tsx --watch src/server.ts </dev/null >"$LOGS/atendente.log" 2>&1 & )

echo ">> front (:5173)"
( cd "$RAIZ/frontend" && \
  VITE_API_URL="http://127.0.0.1:3001" VITE_SUPABASE_URL="http://127.0.0.1:$AUTH_PORTA" \
  VITE_SUPABASE_PUBLISHABLE_KEY="laboratorio-personas" \
  VITE_GOOGLE_CLIENT_ID="laboratorio-personas.apps.googleusercontent.com" \
  nohup npx vite --port 5173 --strictPort </dev/null >"$LOGS/front.log" 2>&1 & )

for i in $(seq 1 60); do
  a=$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:$AUTH_PORTA/auth/v1/health || true)
  b=$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:3001/healthz || true)
  c=$(curl -s -o /dev/null -w '%{http_code}' http://localhost:5173/ || true)
  d=$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:$ZAP_PORTA/healthz || true)
  e=$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:$ATENDENTE_PORTA/healthz || true)
  [[ "$a" == 200 && "$b" == 200 && "$c" == 200 && "$d" == 200 && "$e" == 200 ]] && { echo ">> pronto: front http://localhost:5173 | api :3001 | zap :$ZAP_PORTA | atendente :$ATENDENTE_PORTA | auth :$AUTH_PORTA"; exit 0; }
  sleep 1
done
echo "!! algo não subiu (auth=$a api=$b front=$c zap=$d atendente=$e). Veja $LOGS/*.log"
exit 1
