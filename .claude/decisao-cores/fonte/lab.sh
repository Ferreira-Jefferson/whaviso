#!/usr/bin/env bash
# Laboratório próprio para as capturas: banco, auth, api e uma cópia do front (HEAD), em portas
# separadas do laboratório das personas. Nada toca o Supabase cloud.
# Uso: bash lab.sh <pasta-temporaria>   (parar: matar os PIDs que o script lista)
set -euo pipefail
RAIZ="$(cd "$(dirname "$0")/../../.." && pwd)"; BACKEND="$RAIZ/backend"; T="$1"
C=whaviso-personas-db; DB=${DB:-whaviso_cores}; AUTH=${AUTH:-54598}; API=${API:-3621}; FRONT=${FRONT:-5403}
export PERSONAS_ESTADO="$T/estado"; mkdir -p "$T/estado" "$T/logs" "$T/snap"
P() { docker exec -i -e PGCLIENTENCODING=UTF8 "$C" psql -v ON_ERROR_STOP=1 -q -U postgres "$@"; }
P -d postgres -c "drop database if exists $DB with (force);" ; P -d postgres -c "create database $DB;"
P -d $DB < "$BACKEND/scripts/test_shim_auth.sql" >/dev/null
cat "$BACKEND"/supabase/migrations/0*.sql "$BACKEND/supabase/seed.sql" | P -d $DB >/dev/null 2>"$T/logs/migrations.log"
P -d $DB < "$BACKEND/scripts/personas/semente_laboratorio.sql" >/dev/null
echo '{}' > "$T/estado/auth_refresh.json"
export LABORATORIO_PERSONAS=1
( cd "$BACKEND" && PERSONAS_AUTH_PORTA=$AUTH PERSONAS_DB_URL="postgresql://postgres:personas_dev@127.0.0.1:54399/$DB" \
  nohup node scripts/personas/auth_local.mjs </dev/null >"$T/logs/auth.log" 2>&1 & )
( cd "$BACKEND/apps/api" && NODE_ENV=development PORT=$API HOST=127.0.0.1 \
  DATABASE_URL="postgresql://whaviso_api:whaviso_api_dev@127.0.0.1:54399/$DB" \
  SUPABASE_URL="http://127.0.0.1:$AUTH" APP_URL="http://localhost:$FRONT" \
  MASTER_KEY=laboratorio-personas-chave-mestra-local-0001 LLM_MASTER_KEY=laboratorio-personas-chave-llm-local-0001 \
  FISCAL_MASTER_KEY=laboratorio-personas-chave-fiscal-local-0001 ASAAS_AMBIENTE=sandbox ASAAS_WALLET_ID=wallet-laboratorio \
  ASAAS_WEBHOOK_TOKEN=laboratorio-personas-token-webhook-asaas-0001 RATE_LIMIT_DESLIGADO=true LOG_LEVEL=warn \
  nohup node --import tsx src/server.ts </dev/null >"$T/logs/api.log" 2>&1 & )
git -C "$RAIZ" archive HEAD frontend | tar -x -C "$T/snap"
powershell -NoProfile -NonInteractive -c "New-Item -ItemType Junction -Path '$(cygpath -w "$T/snap/frontend/node_modules")' -Target '$(cygpath -w "$RAIZ/frontend/node_modules")'" >/dev/null </dev/null
( cd "$T/snap/frontend" && export VITE_API_URL="http://127.0.0.1:$API" VITE_SUPABASE_URL="http://127.0.0.1:$AUTH" \
  VITE_SUPABASE_PUBLISHABLE_KEY=laboratorio-personas VITE_GOOGLE_CLIENT_ID=laboratorio-personas.apps.googleusercontent.com \
  && node node_modules/vite/bin/vite.js build >"$T/logs/build.log" 2>&1 \
  && (nohup node node_modules/vite/bin/vite.js preview --port $FRONT --strictPort </dev/null >"$T/logs/front.log" 2>&1 &) )
for i in $(seq 1 40); do
  [[ $(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:$API/healthz) == 200 && $(curl -s -o /dev/null -w '%{http_code}' http://localhost:$FRONT/) == 200 ]] && break; sleep 1
done
for p in $AUTH $API $FRONT; do echo "porta $p PID $(netstat -ano | grep LISTENING | grep -E ":$p " | awk '{print $NF}' | head -1)"; done
