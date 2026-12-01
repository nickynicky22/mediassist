#!/usr/bin/env bash
# =============================================================================
# Restauration d'une sauvegarde MediAssist.
# Usage : ./deploy/restore.sh /opt/mediassist/backups/mediassist-AAAAMMJJ.sql.gz
#
# ATTENTION : écrase le contenu actuel de la base. À exécuter en connaissance de
# cause, puis vérifier avec deploy/smoke.sh.
# =============================================================================
set -euo pipefail

FILE="${1:?usage: restore.sh <fichier.sql.gz>}"
APP_DIR="${APP_DIR:-/opt/mediassist}"
COMPOSE="docker compose -f docker-compose.prod.yml --env-file .env"

cd "$APP_DIR"
[ -s "$FILE" ] || { echo "✗ Fichier absent ou vide : $FILE" >&2; exit 1; }
gzip -t "$FILE"

# shellcheck disable=SC1091
set -a; . ./.env; set +a

echo "→ Arrêt de l'API (les écritures sont coupées, l'IA reste disponible)"
$COMPOSE stop api

echo "→ Dump de sécurité de l'état actuel avant restauration"
mkdir -p backups
$COMPOSE exec -T mysql mysqldump --single-transaction --no-tablespaces \
  -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" "$MYSQL_DATABASE" \
  | gzip -9 > "backups/pre-restore-$(date -u +%Y%m%dT%H%M%SZ).sql.gz"

echo "→ Restauration de $FILE"
gunzip -c "$FILE" | $COMPOSE exec -T mysql \
  mysql -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" "$MYSQL_DATABASE"

echo "→ Redémarrage de l'API"
$COMPOSE start api
sleep 5
"$APP_DIR/deploy/smoke.sh" "https://$(grep -E '^APP_DOMAIN=' .env | cut -d= -f2)"
echo "✓ Restauration terminée"
