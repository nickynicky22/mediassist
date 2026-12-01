#!/usr/bin/env bash
# =============================================================================
# Smoke test post-déploiement.
# Usage : ./deploy/smoke.sh https://app.exemple.com
# =============================================================================
set -euo pipefail

BASE="${1:?usage: smoke.sh https://app.exemple.com}"
BASE="${BASE%/}"
FAILED=0

check() {
  local label="$1" path="$2" expected="$3"
  local code
  code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 "$BASE$path" || echo 000)"
  if [ "$code" = "$expected" ]; then
    printf '  ✓ %-28s %s (%s)\n' "$label" "$path" "$code"
  else
    printf '  ✗ %-28s %s → %s (attendu %s)\n' "$label" "$path" "$code" "$expected"
    FAILED=1
  fi
}

echo "→ Smoke test sur $BASE"
check "page d'accueil"        "/"                        200
check "santé API"             "/api/v1/health"           200
check "route protégée"        "/api/v1/profile"          401
check "route inexistante"     "/api/v1/inexistant"       404

HEALTH="$(curl -s --max-time 20 "$BASE/api/v1/health" || echo '{}')"
if echo "$HEALTH" | grep -q '"database":"ok"'; then
  printf '  ✓ %-28s base de données up\n' "dépendances"
else
  printf '  ✗ %-28s base de données non « ok » : %s\n' "dépendances" "$HEALTH"
  FAILED=1
fi

if [ "$FAILED" -ne 0 ]; then
  echo "✗ Smoke test en échec" >&2
  exit 1
fi
echo "✓ Smoke test réussi"
