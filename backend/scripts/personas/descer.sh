#!/usr/bin/env bash
# Para o laboratório de personas: navegadores, front, api e auth local. Mantém o container
# do banco (passe --banco para parar o container também).
set -uo pipefail
AQUI="$(cd "$(dirname "$0")" && pwd)"
BACKEND="$(cd "$AQUI/../.." && pwd)"
ESTADO="${PERSONAS_ESTADO:-$(cd "$BACKEND/.." && pwd)/.claude/personas-qa/estado}"

for arq in "$ESTADO"/personas/*/porta; do
  [[ -f "$arq" ]] || continue
  persona=$(basename "$(dirname "$arq")")
  ( cd "$BACKEND" && PERSONAS_ESTADO="$ESTADO" node scripts/personas/navegador.mjs "$persona" fechar >/dev/null 2>&1 || rm -f "$arq" )
done

for porta in 5173 3001 "${PERSONAS_ZAP_PORTA:-3102}" "${PERSONAS_ATENDENTE_PORTA:-3103}" 54398; do
  pid=$(netstat -ano 2>/dev/null | grep -E "[:.]$porta .*LISTENING" | awk '{print $NF}' | head -1)
  [[ -z "$pid" || "$pid" == "0" ]] && continue
  # Só encerra node (o que o subir.sh lançou); nunca outro programa na mesma porta.
  nome=$(tasklist //FI "PID eq $pid" //FO CSV //NH 2>/dev/null | head -1 | cut -d, -f1 | tr -d '"')
  [[ "$nome" == "node.exe" ]] && taskkill //PID "$pid" //F >/dev/null 2>&1
done
[[ "${1:-}" == "--banco" ]] && docker stop whaviso-personas-db >/dev/null
echo "laboratório parado"
