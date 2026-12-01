#!/usr/bin/env bash
# =============================================================================
# Retour à une version précédente de MediAssist.
# Usage : ./deploy/rollback.sh [sha]
#   Sans argument : revient à la version enregistrée dans .last-deploy.
#
# Les migrations sont « forward-only » : ce script NE rejoue PAS de migration à
# l'envers. Si une migration a cassé les données, restaurer une sauvegarde
# (deploy/restore.sh) avant de relancer l'ancienne version.
# =============================================================================
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/mediassist}"
COMPOSE="docker compose -f docker-compose.prod.yml --env-file .env"

cd "$APP_DIR"

TARGET="${1:-$(cat .last-deploy 2>/dev/null || true)}"
if [ -z "$TARGET" ]; then
  echo "✗ Aucune version cible : passer un SHA en argument." >&2
  exit 1
fi

echo "→ Rollback vers $(git rev-parse --short "$TARGET")"
git checkout --force "$TARGET"
$COMPOSE build
$COMPOSE up -d --remove-orphans

echo "→ Vérification"
"$APP_DIR/deploy/smoke.sh" "https://$(grep -E '^APP_DOMAIN=' .env | cut -d= -f2)"
echo "✓ Rollback terminé sur $(git rev-parse --short HEAD)"
