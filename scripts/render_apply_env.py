"""Applique les variables d'environnement IA au service Render puis redeploie.

Usage :
    RENDER_API_KEY=... RENDER_SERVICE_ID=srv-... python scripts/render_apply_env.py

Ne jamais afficher les valeurs : le script n'imprime que les noms.
"""

from __future__ import annotations

import json
import os
import re
import sys
import urllib.error
import urllib.request
from pathlib import Path

API = "https://api.render.com/v1"
SERVICE_ID = os.environ.get("RENDER_SERVICE_ID", "").strip()
ROOT = Path(__file__).resolve().parents[1]


def read_groq_key() -> str:
    env_file = ROOT / "services" / "ai" / ".env"
    for line in env_file.read_text(encoding="utf-8").splitlines():
        m = re.match(r"\s*AI_PROVIDER_API_KEY\s*=\s*(.+)\s*$", line)
        if m:
            return m.group(1).strip().strip('"').strip("'")
    raise SystemExit("AI_PROVIDER_API_KEY absente de services/ai/.env")


def call(method: str, path: str, payload: dict | None = None) -> tuple[int, str]:
    key = os.environ["RENDER_API_KEY"]
    data = json.dumps(payload).encode() if payload is not None else None
    req = urllib.request.Request(API + path, data=data, method=method)
    req.add_header("Authorization", "Bearer " + key)
    req.add_header("Accept", "application/json")
    if data is not None:
        req.add_header("Content-Type", "application/json")
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return r.status, r.read().decode()
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()


def main() -> int:
    if not os.environ.get("RENDER_API_KEY"):
        print("RENDER_API_KEY manquant")
        return 2

    status, body = call("GET", f"/services/{SERVICE_ID}/env-vars?limit=100")
    if status != 200:
        print("GET env-vars ->", status, body[:400])
        return 1
    items = json.loads(body)
    current = {it["envVar"]["key"]: it["envVar"].get("value", "") for it in items}
    print("variables actuelles :", sorted(current))

    wanted = {
        "AI_MODE": "real",
        "AI_PROVIDER": "openai_compatible",
        "AI_MODEL": "openai/gpt-oss-120b",
        "AI_PROVIDER_BASE_URL": "https://api.groq.com/openai/v1",
        "AI_PROVIDER_API_KEY": read_groq_key(),
        "AI_MAX_OUTPUT_CHARS": "3600",
    }
    merged = {**current, **wanted}
    payload = [{"key": k, "value": v} for k, v in merged.items()]

    status, body = call("PUT", f"/services/{SERVICE_ID}/env-vars", payload)
    if status not in (200, 201):
        print("PUT env-vars ->", status, body[:400])
        return 1
    after = {it["envVar"]["key"] for it in json.loads(body)}
    print("variables apres ecriture :", sorted(after))
    missing = [k for k in wanted if k not in after]
    if missing:
        print("MANQUANTES :", missing)
        return 1

    status, body = call(
        "POST", f"/services/{SERVICE_ID}/deploys", {"clearCache": "do_not_clear"}
    )
    if status not in (200, 201):
        print("POST deploys ->", status, body[:400])
        return 1
    deploy = json.loads(body)
    print("deploiement lance :", deploy.get("id"), deploy.get("status"))
    return 0


if __name__ == "__main__":
    sys.exit(main())
