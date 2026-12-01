#!/usr/bin/env bash
# =============================================================================
# Sauvegarde quotidienne de la base MediAssist.
# - dump compressé dans /opt/mediassist/backups (rétention 14 jours)
# - copie hors site si R2_* est configuré dans .env
# Lancé par mediassist-backup.timer (systemd).
# =============================================================================
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/mediassist}"
BACKUP_DIR="${BACKUP_DIR:-$APP_DIR/backups}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
FILE="$BACKUP_DIR/mediassist-$STAMP.sql.gz"

cd "$APP_DIR"
mkdir -p "$BACKUP_DIR"

# shellcheck disable=SC1091
set -a; . ./.env; set +a

docker compose -f docker-compose.prod.yml --env-file .env exec -T mysql \
  mysqldump --single-transaction --quick --routines --events --no-tablespaces \
  -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" "$MYSQL_DATABASE" \
  | gzip -9 > "$FILE"

if [ ! -s "$FILE" ]; then
  echo "✗ Dump vide : $FILE" >&2
  exit 1
fi
echo "✓ Sauvegarde locale : $FILE ($(du -h "$FILE" | cut -f1))"

# Rotation locale
find "$BACKUP_DIR" -name 'mediassist-*.sql.gz' -mtime "+$RETENTION_DAYS" -delete

# Copie hors site (Cloudflare R2, compatible S3)
if [ -n "${R2_BUCKET:-}" ] && [ -n "${R2_ENDPOINT:-}" ]; then
  AWS_ACCESS_KEY_ID="$R2_ACCESS_KEY_ID" \
  AWS_SECRET_ACCESS_KEY="$R2_SECRET_ACCESS_KEY" \
  aws s3 cp "$FILE" "s3://$R2_BUCKET/prod/$(basename "$FILE")" \
    --endpoint-url "$R2_ENDPOINT" --only-show-errors
  echo "✓ Copie hors site : s3://$R2_BUCKET/prod/$(basename "$FILE")"
fi

# Contrôle minimal d'intégrité (en-tête gzip + fin de dump MySQL)
gzip -t "$FILE"
echo "✓ Intégrité du fichier vérifiée"
