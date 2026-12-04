#!/usr/bin/env bash
# Vérifie que la dernière sauvegarde a moins de 26 heures.
#
# Sortie 0 : sauvegarde récente. Sortie 1 : sauvegarde absente ou trop vieille.
# À brancher sur le même cron que deploy/backup.sh (après lui) ou sur un
# moniteur externe : un code retour non nul doit déclencher une alerte.
#
# Usage : APP_DIR=/opt/mediassist ./deploy/check-backup-freshness.sh
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/mediassist}"
BACKUP_DIR="${BACKUP_DIR:-$APP_DIR/backups}"
MAX_AGE_HOURS="${MAX_AGE_HOURS:-26}"

if [ ! -d "$BACKUP_DIR" ]; then
  echo "ÉCHEC : dossier de sauvegardes absent ($BACKUP_DIR)" >&2
  exit 1
fi

latest="$(find "$BACKUP_DIR" -maxdepth 1 -type f -name '*.sql.gz' -printf '%T@ %p\n' 2>/dev/null |
  sort -nr | head -n 1 | cut -d' ' -f2-)"

if [ -z "$latest" ]; then
  echo "ÉCHEC : aucune sauvegarde dans $BACKUP_DIR" >&2
  exit 1
fi

if [ ! -s "$latest" ]; then
  echo "ÉCHEC : la dernière sauvegarde est vide ($latest)" >&2
  exit 1
fi

age_seconds=$(( $(date +%s) - $(stat -c %Y "$latest") ))
age_hours=$(( age_seconds / 3600 ))

if [ "$age_hours" -ge "$MAX_AGE_HOURS" ]; then
  echo "ÉCHEC : dernière sauvegarde vieille de ${age_hours} h ($latest)" >&2
  exit 1
fi

echo "OK : dernière sauvegarde il y a ${age_hours} h ($latest)"
