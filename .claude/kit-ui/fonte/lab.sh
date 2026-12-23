#!/usr/bin/env bash
# Laboratório comum do enxame: banco, auth, duas apis e dois fronts, tudo em 127.0.0.1. Nada toca o cloud.
#   front ANTES http://localhost:5411 (commit 014f9980, build parado) -> api 3641
#   front AGORA http://localhost:5412 (Vite sobre frontend/)          -> api 3642
# Uso:  bash lab.sh <pasta-temporaria>            sobe (recria o banco whaviso_enxame)
#       node subir.mjs parar <pasta-temporaria>   derruba tudo, pelos PIDs
# O banco parte de uma cópia do whaviso_personas (dados fictícios das rodadas de QA), já com o esquema.
set -euo pipefail
AQUI="$(cd "$(dirname "$0")" && pwd)"; RAIZ="$(cd "$AQUI/../../.." && pwd)"; BACKEND="$RAIZ/backend"
mkdir -p "$1/logs" "$1/estado"; T="$(cd "$1" && pwd)"
C=whaviso-personas-db; DB=whaviso_enxame
docker start $C >/dev/null
P() { docker exec -i -e PGCLIENTENCODING=UTF8 $C psql -v ON_ERROR_STOP=1 -q -U postgres "$@"; }
P -d postgres -c "drop database if exists $DB with (force);"; P -d postgres -c "create database $DB;"
docker exec $C bash -c "set -o pipefail; pg_dump -U postgres whaviso_personas | psql -q -v ON_ERROR_STOP=1 -U postgres -d $DB" >"$T/logs/copia.log" 2>&1
P -d $DB < "$AQUI/datas.sql"
[ -d "$T/snap/frontend" ] || { mkdir -p "$T/snap"; git -C "$RAIZ" archive 014f9980 frontend | tar -x -C "$T/snap"; }
[ -d "$T/snap/frontend/node_modules" ] || powershell -NoProfile -NonInteractive -c "New-Item -ItemType Junction -Path '$(cygpath -w "$T/snap/frontend/node_modules")' -Target '$(cygpath -w "$RAIZ/frontend/node_modules")'" >/dev/null </dev/null
node "$(cygpath -m "$AQUI")/subir.mjs" subir "$(cygpath -m "$T")"
