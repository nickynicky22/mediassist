#!/bin/sh
# Démarrage du conteneur « tout-en-un » : migrations, service IA privé, API.
set -eu

: "${PORT:=10000}"
: "${WEB_DIST_DIR:=/app/apps/web/dist}"
export PORT WEB_DIST_DIR

echo "[entrypoint] application des migrations"
attempt=1
until node apps/api/dist-scripts/scripts/migrate.js; do
  if [ "$attempt" -ge 3 ]; then
    echo "[entrypoint] migrations impossibles après $attempt tentatives" >&2
    exit 1
  fi
  attempt=$((attempt + 1))
  echo "[entrypoint] nouvelle tentative dans 5 s"
  sleep 5
done

echo "[entrypoint] service IA sur 127.0.0.1:8000 (non exposé)"
/opt/ai/bin/uvicorn app.main:app \
  --app-dir /app/services/ai \
  --host 127.0.0.1 \
  --port 8000 \
  --proxy-headers &
ai_pid=$!
trap 'kill "$ai_pid" 2>/dev/null || true' TERM INT

node -e "
const start = Date.now();
(async () => {
  while (Date.now() - start < 20000) {
    try {
      const response = await fetch('http://127.0.0.1:8000/health');
      if (response.ok) process.exit(0);
    } catch {
      /* le service démarre encore */
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  process.exit(1);
})();
" || echo "[entrypoint] avertissement : service IA pas encore prêt (l'API répondra 'degraded')"

echo "[entrypoint] API sur 0.0.0.0:$PORT"
exec node apps/api/dist/server.js
