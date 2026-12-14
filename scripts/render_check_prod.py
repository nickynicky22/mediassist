"""Verifie en production qu'une question de sante obtient une vraie reponse IA.

Usage :
    MEDIASSIST_BASE_URL=https://<service>.onrender.com python scripts/render_check_prod.py [question]
"""

from __future__ import annotations

import json
import os
import random
import sys
import urllib.error
import urllib.request

BASE = os.environ.get("MEDIASSIST_BASE_URL", "").rstrip("/")


def call(method: str, path: str, payload: dict | None = None, token: str | None = None):
    data = json.dumps(payload).encode() if payload is not None else None
    req = urllib.request.Request(BASE + path, data=data, method=method)
    req.add_header("Accept", "application/json")
    if data is not None:
        req.add_header("Content-Type", "application/json")
    if token:
        req.add_header("Authorization", "Bearer " + token)
    try:
        with urllib.request.urlopen(req, timeout=180) as r:
            return r.status, json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e:
        return e.code, {"raw": e.read().decode()[:500]}


def main() -> int:
    if not BASE:
        print("MEDIASSIST_BASE_URL manquant (ex. https://<service>.onrender.com)")
        return 2
    question = (
        sys.argv[1] if len(sys.argv) > 1 else "C'est quoi le cancer de la prostate ?"
    )
    email = f"verif.prod.{random.randint(100000, 999999)}@example.com"

    status, body = call(
        "POST",
        "/api/v1/auth/register",
        {
            "username": "verif" + email.split(".")[2].split("@")[0],
            "email": email,
            "password": "MotDePasse!2026",
        },
    )
    print("register", status, body.get("error") or "")
    token = (
        body.get("access_token")
        or body.get("accessToken")
        or (body.get("data") or {}).get("access_token")
    )
    if not token:
        print("pas de jeton :", json.dumps(body)[:400])
        return 1

    status, body = call(
        "POST",
        "/api/v1/consents",
        {"document_type": "medical_disclaimer", "document_version": "2026-11-01"},
        token,
    )
    print("consent", status)

    payload = {
        "message": question,
        "client_message_id": f"verif-{random.randint(1000000, 9999999)}",
    }
    status, body = call("POST", "/api/v1/chat/", payload, token)
    print("chat", status, body.get("error") if status != 200 else "")
    data = body.get("data") or body
    message = data.get("assistant_message") or {}
    text = message.get("content") or ""
    print("ai_called :", data.get("ai_called"))
    print("modele :", message.get("model"))
    print("statut :", message.get("status"))
    print("sources :", [s.get("title") for s in (data.get("sources") or [])])
    print("longueur reponse :", len(text))
    print("extrait :", text[:400].replace("\n", " "))
    return 0


if __name__ == "__main__":
    sys.exit(main())
