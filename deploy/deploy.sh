#!/usr/bin/env bash
# =============================================================================
# Déploiement MediAssist sur le serveur (appelé par la CI ou à la main).
# Usage : ./deploy/deploy.sh [ref]        ref = SHA, tag ou branche (défaut : main)
# =============================================================================
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/mediassist}"
COMPOSE="docker compose -f docker-compose.prod.yml --env-file .env"
REF="${1:-main}"

cd "$APP_DIR"

if [ ! -f .env ]; then
  echo "✗ $APP_DIR/.env absent. Copier deploy/env.production.example et le remplir." >&2
  exit 1
fi

PREVIOUS_SHA="$(git rev-parse HEAD)"
echo "$PREVIOUS_SHA" > .last-deploy
echo "→ Version précédente enregistrée : $PREVIOUS_SHA"

echo "→ Récupération de $REF"
git fetch --all --tags --prune
git checkout --force "$REF"
echo "→ Déploiement de $(git rev-parse --short HEAD) — $(git log -1 --pretty=%s)"

echo "→ Construction des images"
$COMPOSE build

echo "→ Migrations de base"
$COMPOSE run --rm migrate

echo "→ Démarrage des services"
$COMPOSE up -d --remove-orphans

echo "→ Attente de la santé de l'API (90 s max)"
for i in $(seq 1 45); do
  if $COMPOSE exec -T api node -e "fetch('http://127.0.0.1:3000/api/v1/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" 2>/dev/null; then
    echo "  API saine (${i}x2 s)"
    break
  fi
  if [ "$i" -eq 45 ]; then
    echo "✗ L'API ne répond pas. Rollback automatique vers $PREVIOUS_SHA." >&2
    "$APP_DIR/deploy/rollback.sh" "$PREVIOUS_SHA"
    exit 1
  fi
  sleep 2
done

echo "→ Smoke test HTTP"
"$APP_DIR/deploy/smoke.sh" "https://$(grep -E '^APP_DOMAIN=' .env | cut -d= -f2)"

echo "✓ Déploiement terminé : $(git rev-parse --short HEAD)"
