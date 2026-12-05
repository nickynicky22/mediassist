# 05 — API HTTP

Spécification machine : `api/openapi.yaml` (OpenAPI 3.1).

## 1. Conventions

| Sujet | Règle |
|---|---|
| Base | `/api/v1` |
| Format | JSON uniquement, `snake_case` |
| Encodage | UTF-8 |
| Auth | `Authorization: Bearer <access_token>` |
| Dates | ISO 8601 UTC (`2026-11-21T14:30:00Z`) |
| Identifiants | Chaînes numériques (`"42"`) |
| Erreurs | Enveloppe unique, voir ci-dessous |
| Pagination | Curseur opaque, jamais `OFFSET` |
| Idempotence | `client_message_id` sur `POST /chat` |

### Enveloppe d'erreur

```json
{
  "error": {
    "code": "QUOTA_EXCEEDED",
    "message": "Quota quotidien atteint. Réessayez après 00:00 UTC.",
    "request_id": "8f3c1e0a-4b2f-4c7a-9a55-2f7c1d9b1e44"
  }
}
```

### Codes d'erreur

| Code | HTTP | Sens |
|---|---|---|
| `VALIDATION_ERROR` | 422 | Corps ou paramètre invalide |
| `AUTH_REQUIRED` | 401 | Jeton absent |
| `TOKEN_EXPIRED` | 401 | Jeton expiré → rafraîchir |
| `INVALID_CREDENTIALS` | 401 | Email ou mot de passe incorrect |
| `FORBIDDEN` | 403 | Action non autorisée |
| `NOT_FOUND` | 404 | Ressource inexistante ou non possédée |
| `ACCOUNT_LIMIT_REACHED` | 409 | Les 3 comptes existent déjà |
| `INVITATION_INVALID` | 409 | Code invalide, utilisé ou expiré |
| `CONFLICT` | 409 | Doublon (email déjà utilisé) |
| `QUOTA_EXCEEDED` | 429 | Quota quotidien atteint (`Retry-After`) |
| `RATE_LIMITED` | 429 | Trop de tentatives (`Retry-After`) |
| `AI_UNAVAILABLE` | 503 | Fournisseur indisponible ou disjoncteur ouvert |
| `INTERNAL_ERROR` | 500 | Erreur serveur, `request_id` à communiquer |


### En-têtes utiles

| En-tête | Sens |
|---|---|
| `X-Request-Id` | Identifiant de corrélation, renvoyé tel quel |
| `Retry-After` | Secondes avant nouvel essai (429, 503) |
| `X-RateLimit-Remaining` | Requêtes restantes sur la fenêtre |
| `Cache-Control: no-store` | Toutes les réponses contenant des données de santé |

## 2. Authentification

| Méthode | Route | Corps | Réponse |
|---|---|---|---|
| GET | `/auth/csrf` | — | `200` + jeton CSRF (cookie `mediassist_csrf`) |
| POST | `/auth/register` | `username`, `email`, `password` | `201` + jeton d'accès + cookie de session + `email_verification_sent` |
| POST | `/auth/login` | `email`, `password` | `200` + jeton d'accès + cookie de session |
| POST | `/auth/refresh` | cookie `mediassist_refresh` + `X-CSRF-Token` | `200` + nouveau jeton d'accès |
| POST | `/auth/logout` | cookie de session + `X-CSRF-Token` | `204` |
| POST | `/auth/forgot-password` | `email` | `202` (toujours la même réponse) |
| POST | `/auth/reset-password` | `token`, `new_password` | `204` |
| POST | `/auth/verify-email` | `token` | `200 { status: "verified" }` |
| POST | `/auth/resend-verification` | `email` | `202` (même réponse quelle que soit l'adresse) ; `503` si aucun transport d'email n'est configuré |
| POST | `/auth/mfa/setup` \| `/enable` \| `/disable` \| `/verify` | `code`, `challenge_token` | TOTP : secret, codes de secours, session |
| GET | `/auth/me` | — | `200` + utilisateur |
| GET | `/metrics` | jeton `METRICS_TOKEN` | `200` texte Prometheus, `404` si désactivé |

**Règles.**

- Access token : 15 minutes, renvoyé dans le corps et conservé en mémoire par le frontend.
- Refresh token : 30 jours, rotation à chaque usage, hash en base, **jamais dans le corps** : il vit
  dans le cookie `mediassist_refresh` (`HttpOnly`, `SameSite=Strict`, `Path=/api/v1/auth`, `Secure` en
  production).
- Protection CSRF par double envoi : le cookie lisible `mediassist_csrf` doit correspondre à
  l'en-tête `X-CSRF-Token` sur `/auth/refresh` et `/auth/logout`. Une origine étrangère est refusée
  quand l'en-tête `Origin` est présent.
- Un refresh token réutilisé après rotation révoque toute la famille de jetons (détection de vol).
- `POST /auth/logout` révoque le refresh token et efface le cookie ; l'access token expire seul.
- `POST /auth/forgot-password` répond `202` même si l'email est inconnu.
- 5 échecs de connexion → verrouillage 15 minutes (`users.locked_until`).

**Exemple de connexion :**

```http
POST /api/v1/auth/login
Content-Type: application/json

{ "email": "patient@example.com", "password": "••••••••••••" }
```

```http
Set-Cookie: mediassist_refresh=...; HttpOnly; SameSite=Strict; Path=/api/v1/auth
Set-Cookie: mediassist_csrf=...; SameSite=Strict; Path=/
```

```json
{
  "access_token": "eyJhbGciOi...",
  "expires_in": 900,
  "user": {
    "id": "1",
    "username": "Awa",
    "email": "patient@example.com",
    "role": "patient"
  }
}
```

## 3. Consentements

| Méthode | Route | Corps | Réponse |
|---|---|---|---|
| GET | `/consents` | — | Documents en vigueur + version acceptée |
| POST | `/consents` | `document_type`, `document_version` | `201` |

Aucune question ne peut être envoyée sans `medical_disclaimer` accepté dans sa version courante.

## 4. Chat

| Méthode | Route | Rôle |
|---|---|---|
| POST | `/chat` | Envoyer une question |
| GET | `/chat/history` | Lister les conversations |
| GET | `/chat/{id}` | Lire une conversation |
| DELETE | `/chat/{id}` | Supprimer une conversation |
| POST | `/chat/{id}/feedback` | Noter une réponse |

> `POST /chat/new` est **supprimé** : une conversation est créée au premier message. Cela évite les
> conversations vides et un appel réseau inutile.

### `POST /chat`

```json
{
  "conversation_id": "12",
  "client_message_id": "5b1f9c0e-1a2b-4c3d-8e4f-6a7b8c9d0e1f",
  "message": "Quels sont les symptômes du paludisme ?"
}
```

- `conversation_id` absent → nouvelle conversation.
- `client_message_id` obligatoire, UUID généré par le mobile, unique par conversation.
- `message` : 2 à 2 000 caractères.

**Réponse `200` :**

```json
{
  "conversation_id": "12",
  "user_message": {
    "id": "88",
    "role": "user",
    "content": "Quels sont les symptômes du paludisme ?",
    "created_at": "2026-11-21T14:30:00Z"
  },
  "assistant_message": {
    "id": "89",
    "role": "assistant",
    "summary": "Information générale",
    "sections": [
      { "title": "Explication", "content": "…" },
      { "title": "Quand consulter", "content": "…" }
    ],
    "created_at": "2026-11-21T14:30:06Z"
  },
  "sources": [
    { "label": "S1", "title": "…", "publisher": "OMS", "url": "https://…" }
  ],
  "urgency": "consultation",
  "medical_disclaimer": {
    "version": "2026-11-01",
    "text": "Cette réponse est informative et ne constitue pas un diagnostic."
  },
  "usage": { "questions_remaining_today": 18 }
}
```

**Réponse d'urgence (`200`, sans appel IA) :**

```json
{
  "conversation_id": "12",
  "assistant_message": {
    "id": "90",
    "role": "assistant",
    "summary": "Signes potentiellement urgents",
    "sections": [
      { "title": "Que faire", "content": "Contactez immédiatement les secours…" }
    ]
  },
  "urgency": "emergency",
  "emergency_numbers": [],
  "ai_called": false
}
```

### `GET /chat/history`

```
GET /api/v1/chat/history?limit=20&cursor=eyJpZCI6MTJ9
```

```json
{
  "items": [
    { "id": "12", "title": "Paludisme", "updated_at": "2026-11-21T14:30:06Z", "message_count": 6 }
  ],
  "next_cursor": null
}
```

### `GET /chat/{id}`

Retourne les messages triés par date, avec `sources` pour les réponses assistant. `limit` par défaut
50, maximum 100 ; `before` pour remonter dans l'historique.

**Sécurité :** une conversation d'un autre utilisateur renvoie `404`, jamais `403`.

### `POST /chat/{id}/feedback`

```json
{ "message_id": "89", "rating": "helpful", "comment": "Clair et prudent." }
```

Un seul avis par utilisateur et par message : un second envoi remplace le précédent (`200`).

## 5. Profil

| Méthode | Route | Corps | Réponse |
|---|---|---|---|
| GET | `/profile` | — | `200` |
| PUT | `/profile` | `username`, `current_password`, `new_password` (optionnels) | `200` |
| GET | `/profile/export` | — | `200`, JSON de toutes les données |
| DELETE | `/profile` | `password`, `confirmation: "SUPPRIMER"` | `202` |

La suppression de compte révoque tous les jetons, supprime les conversations en cascade et programme
la purge des sauvegardes sous 30 jours.

## 6. Administration

| Méthode | Route | Corps / query | Réponse |
|---|---|---|---|
| GET | `/admin/users` | `limit` (1–100) | `200`, comptes sans contenu médical |
| POST | `/admin/invitations` | `email?`, `expires_in_days` (1–30) | `201`, code affiché une fois |
| PUT | `/admin/users/{id}/status` | `status: active\|suspended` | `200`, compte mis à jour |
| GET | `/admin/metrics` | — | `200`, compteurs agrégés |
| GET | `/admin/usage` | `date?`, `limit` | `200`, consommation par compte |
| GET | `/admin/logs` | `limit` | `200`, audit sans contenu médical |
| GET | `/admin/ai-config` | — | `200`, configuration IA courante |
| PUT | `/admin/ai-config` | champs partiels | `200`, configuration mise à jour |

Toutes ces routes sont protégées par le rôle `admin`. Un administrateur ne peut pas suspendre son
propre compte. La suspension révoque immédiatement toutes les sessions du compte visé. Les journaux
ne contiennent ni message, ni email, ni jeton, ni donnée de santé.

## 7. Limites de débit

| Route | Limite |
|---|---|
| `POST /auth/login` | 5 / 15 min / IP + 10 / heure / compte |
| `POST /auth/forgot-password` | 3 / heure / email |
| `POST /auth/resend-verification` | 3 / heure / email |
| `POST /auth/verify-email` | 15 / 15 min / IP |
| `POST /auth/register` | 10 / heure / IP |
| `POST /auth/mfa/verify` | 10 / 15 min / IP |
| `POST /chat` | 20 / jour / utilisateur, 1 requête simultanée |
| Autres routes authentifiées | 120 / minute / utilisateur |

Les réponses `429` incluent `Retry-After`.

## 8. Santé du service

```
GET /api/v1/health
```

```json
{
  "status": "ok",
  "version": "1.0.0",
  "dependencies": {
    "database": "ok",
    "ai_service": "ok",
    "provider": "degraded"
  }
}
```

`degraded` si le disjoncteur est ouvert : le service répond, mais le chat renverra un repli.
