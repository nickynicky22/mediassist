# Audit de sécurité — MediAssist

**Date** : 25 décembre 2026
**Demandeur** : Johan
**Périmètre** : dépôt `MediAssist` (frontend React, API Express, service IA FastAPI, base MySQL, scripts et déploiement), release en ligne `v1.0.0` sur `https://mediassist-qcur.onrender.com`.
**Version auditée** : `main` au commit `20d5c2d` (avant corrections de cet audit).
**Aucun secret en clair** n'est reproduit dans ce document.

---

## 1. Synthèse

| Gravité   | Trouvées | Corrigées | Ouvertes |
| --------- | -------: | --------: | -------: |
| Critique  |        0 |         0 |        0 |
| Élevée    |        0 |         0 |        0 |
| Moyenne   |        3 |         3 |        0 |
| Faible    |        4 |         4 |        0 |
| **Total** |    **7** |     **7** |    **0** |

- Toutes les failles trouvées sont corrigées dans le code, avec un test de non-régression par faille.
- Le mode démonstration unique (« Accès rapide à la démo », compte **Camille Démo**) est intact et couvert par un test supplémentaire.
- Aucun changement de schéma SQL n'a été nécessaire. **Aucun secret n'a été ajouté au dépôt.**
- La production Render **n'a pas été redéployée** : elle exécute encore la release `v1.0.0`. Voir § 7.

---

## 2. Cartographie de l'application

### 2.1 Architecture

```
Navigateur
  │ HTTPS ── cookie HttpOnly (refresh) + jeton d'accès Bearer en mémoire
  ▼
Frontend React 19 / Vite (apps/web)  ── routes SPA
  │ /api/v1 (même origine en production, proxy Vite en local)
  ▼
API Express 5 / TypeScript (apps/api) ── MySQL 8 / TiDB (db/)
  │ réseau privé / boucle locale 127.0.0.1:8000 + X-Internal-Token
  ▼
Service IA FastAPI (services/ai) ── fournisseur compatible OpenAI (optionnel)
```

- **Un seul conteneur en production** (`deploy/Dockerfile.allinone`) : front, API, service IA sur `127.0.0.1:8000`, migrations au démarrage. Utilisateur non root.
- **Base** : MySQL 8.4 en local (Docker), TiDB Cloud Starter en production avec TLS (`DATABASE_SSL=true`).
- **Aucun upload de fichier** : l'API n'accepte que du JSON (`express.json`, limite 8 Ko, `strict: true`). Aucun `multer`, `multipart` ni stockage de fichier.

### 2.2 Routes du frontend

| Route                                                                         | Page                          |
| ----------------------------------------------------------------------------- | ----------------------------- |
| `/`, `/mentions-legales`                                                      | vitrine, mentions légales     |
| `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email` | comptes                       |
| `/app/chat`, `/app/chat/:id`                                                  | chat et conversation          |
| `/app/explore`, `/app/history`                                                | corpus, historique            |
| `/app/profile`, `/app/privacy`                                                | profil, confidentialité       |
| `/app/admin`                                                                  | administration (rôle `admin`) |
| `*`                                                                           | page introuvable              |

### 2.3 API `/api/v1`

| Route                                                                               | Méthode     | Accès                        | Limitation / contrôle                                                      |
| ----------------------------------------------------------------------------------- | ----------- | ---------------------------- | -------------------------------------------------------------------------- |
| `/health`                                                                           | GET         | public                       | état base et service IA                                                    |
| `/metrics`                                                                          | GET         | jeton `METRICS_TOKEN`        | 404 si jeton absent ou faux                                                |
| `/auth/csrf`                                                                        | GET         | public                       | jeton CSRF double envoi                                                    |
| `/auth/register`                                                                    | POST        | public                       | 10/h/IP, domaine démo réservé refusé                                       |
| `/auth/login`                                                                       | POST        | public                       | 5/15 min/IP + 10/h/compte + verrou 15 min après échecs                     |
| `/auth/mfa/verify`                                                                  | POST        | public (défi)                | 10/15 min/IP                                                               |
| `/auth/mfa/setup`, `/enable`, `/disable`                                            | POST        | authentifié, non démo        | 10/15 min/compte                                                           |
| `/auth/refresh`                                                                     | POST        | cookie refresh + CSRF        | rotation, révocation de famille en cas de rejeu                            |
| `/auth/logout`                                                                      | POST        | authentifié, non démo, CSRF  | révoque le refresh et incrémente `token_version`                           |
| `/auth/verify-email`                                                                | POST        | public                       | 15/15 min/IP, jeton haché à usage unique 24 h                              |
| `/auth/resend-verification`                                                         | POST        | public                       | 10/h/IP + 3/h/email, transport requis                                      |
| `/auth/forgot-password`                                                             | POST        | public                       | 10/h/IP + 3/h/email                                                        |
| `/auth/reset-password`                                                              | POST        | public                       | 10/h/IP, jeton haché à usage unique 30 min                                 |
| `/auth/me`                                                                          | GET         | authentifié                  | relit le compte en base                                                    |
| `/consents`                                                                         | GET, POST   | authentifié                  | 120/min/compte                                                             |
| `/chat`                                                                             | POST        | authentifié (démo autorisée) | 120/min/compte, consentement, quota 20/j, verrou nommé                     |
| `/chat/history`, `/chat/:id`                                                        | GET         | authentifié (démo autorisée) | filtre `user_id`, 404 uniforme                                             |
| `/chat/:id`                                                                         | DELETE      | authentifié (démo autorisée) | filtre `user_id`                                                           |
| `/chat/:id/feedback`                                                                | POST        | authentifié (démo autorisée) | vérifie l'appartenance du message                                          |
| `/profile`                                                                          | GET         | authentifié                  |                                                                            |
| `/profile`                                                                          | PUT, DELETE | non démo                     | mot de passe exigé selon l'action                                          |
| `/profile/export`                                                                   | GET         | non démo                     | export JSON sans hash ni jeton                                             |
| `/demo/quick`                                                                       | POST        | public                       | 10/h/IP, copie jetable + session 30 min                                    |
| `/demo/end`                                                                         | POST        | session démo                 | révoque et supprime le compte jetable                                      |
| `/admin/users`, `/admin/metrics`, `/admin/usage`, `/admin/logs`, `/admin/ai-config` | GET         | admin, non démo              | 120/min                                                                    |
| `/admin/invitations`                                                                | POST        | admin                        |                                                                            |
| `/admin/users/:id/status`, `/admin/users/:id/mfa-reset`                             | PUT, POST   | admin                        | `mfa-reset` : mot de passe admin + 5/15 min + confirmation `REINITIALISER` |
| `/admin/ai-config`                                                                  | PUT         | admin                        | schéma Zod borné                                                           |

### 2.4 Authentification, rôles et sessions

- **Rôles** : `patient`, `admin`, anonyme. Le rôle n'est jamais lu dans le JWT pour autoriser : `requireAuth` recharge l'utilisateur en base à chaque requête. `requireAdmin` et `requireNotDemo` bloquent côté serveur.
- **Jeton d'accès** : JWT HS256, 15 min, `iss`/`aud`/`typ` contrôlés, `sv` (`token_version`) vérifié en base → déconnexion, changement de mot de passe et suspension immédiats.
- **Refresh token** : opaque (48 octets), stocké haché SHA-256 en base, cookie `HttpOnly`, `SameSite=Strict`, `Path=/api/v1/auth`, `Secure` en production/staging, rotation à chaque usage et révocation de toute la famille en cas de rejeu.
- **Démo** : le bouton unique crée une copie jetable du compte modèle `demo.rapide@demo.invalid` (`is_demo=1`, `is_demo_template=0`), avec JWT portant `demo=true` et `dsid`. Chaque requête vérifie en base la session, l'expiration, l'appartenance et l'absence de compte modèle. Sortie : suppression physique du compte jetable.
- **2FA** : TOTP RFC 6238, secret chiffré AES-256-GCM, codes de secours hachés à usage unique, défi court de 5 min.
- **Mots de passe** : bcrypt coût 12 (4 en test) après pré-hachage SHA-256 (limite des 72 octets de bcrypt), 12 à 128 caractères.

### 2.5 Modèles de données (18 tables)

`users`, `email_verification_tokens`, `refresh_tokens`, `demo_sessions`, `rate_limits`, `mfa_recovery_codes`, `password_reset_tokens`, `invitations`, `consents`, `conversations`, `messages`, `sources`, `message_sources`, `feedback`, `usage_limits`, `emergency_events`, `audit_logs`, `app_config`.
Clés étrangères avec `ON DELETE CASCADE` pour les données utilisateur ; contraintes `UNIQUE` sur email, jetons hachés, consentement, quota, avis. Contenu médical (messages, titres, avis, métadonnées, secret TOTP) chiffré au repos en AES-256-GCM (`enc:v1:`).

### 2.6 Journaux

- Logger Pino JSON avec liste de rédaction (`authorization`, `cookie`, `password`, `token`, `email`, `content`, `message`, `answer`, `req.body`…).
- Journal de requête : méthode, chemin **sans query**, statut, durée, `userId` ; identifiant de requête client filtré par `^[A-Za-z0-9._-]{1,64}$`.
- `audit_logs` : action, ressource, métadonnées techniques, IP hachée HMAC-SHA256 avec clé dérivée de `JWT_SECRET` ; jamais de contenu médical.
- Aucun message, email, jeton ou secret dans les logs applicatifs.

### 2.7 Dépendances

- API : `express`, `helmet`, `cors`, `jsonwebtoken`, `bcryptjs`, `mysql2`, `zod`, `pino`, `nodemailer`, `dotenv`.
- Web : `react`, `react-dom`, `react-router-dom`, `framer-motion`, `lucide-react`, Vite/Tailwind/Vitest/Playwright.
- IA : `fastapi`, `uvicorn`, `pydantic-settings`, `httpx`.
- Audits : `npm audit` → **0 vulnérabilité** (prod et complet) ; `pip-audit` → **aucune vulnérabilité connue** (le paquet local `mediassist-ai` n'est pas publié sur PyPI, donc non audité).

---

## 3. Failles trouvées et corrigées

Chaque preuve a été exécutée avant correction (test rouge) puis rejouée après correction (test vert). Les tests se trouvent dans `apps/api/tests/audit-security.test.ts`, `apps/api/tests/audit-mail.test.ts` et `services/ai/tests/test_config.py`.

### AS-01 — Moyenne — Déni de service du mode démo par inscription sur l'adresse réservée

- **Description** : `POST /api/v1/auth/register` acceptait une inscription ordinaire avec l'adresse `demo.rapide@demo.invalid`. Le compte modèle de démonstration ne pouvait alors plus être créé (collision `uq_users_email`), et `POST /api/v1/demo/quick` échouait pour tous les visiteurs.
- **Preuve avant correction** : requête `POST /api/v1/auth/register` avec `email: "demo.rapide@demo.invalid"` → **201** (test `audit-security` : `expected 201 to be 422`). Le code `ensureQuickDemoTemplate` lève ensuite l'erreur de doublon sur `/demo/quick`.
- **Correction** : `apps/api/src/lib/email-policy.ts` ajoute `isReservedEmail` (domaine `demo.invalid` et sous-domaines) ; `apps/api/src/services/auth-service.ts` refuse l'inscription avec **422** avant tout hachage bcrypt.
- **Test de non-régression** : `refuse l'adresse email réservée au compte modèle de démonstration` et `refuse toute adresse du domaine de démonstration réservé` ; vérifie aussi que `POST /api/v1/demo/quick` répond toujours **201** avec « Camille Démo ».

### AS-02 — Moyenne — Absence de limitation par IP sur mot de passe oublié et renvoi de vérification

- **Description** : les limites étaient uniquement par adresse email (3/h). Un script pouvait donc envoyer des emails en boucle vers des adresses différentes (bombardement, consommation du quota du fournisseur, coût).
- **Preuve avant correction** : 15 requêtes `POST /api/v1/auth/forgot-password` avec 15 emails distincts → **15 × 202**, aucun 429 (test `audit-security` : `expected 0 to be greater than 0`). Même constat sur 15 `POST /api/v1/auth/resend-verification` avec transport configuré (test `audit-mail`).
- **Correction** : ajout de `forgotIpLimit` (10/h/IP) et `resendVerificationIpLimit` (10/h/IP) dans `apps/api/src/routes/auth.ts`, en plus des limites par email.
- **Test de non-régression** : `limite les demandes de mot de passe oublié par IP, même avec des emails différents` et `limite les renvois de vérification par IP malgré des emails différents` ; vérifient le code **429 `RATE_LIMITED`**.

### AS-03 — Moyenne — Absence de limitation sur l'activation, la désactivation et la génération de secret 2FA

- **Description** : `/auth/mfa/setup`, `/auth/mfa/enable` et `/auth/mfa/disable` n'avaient aucune limitation de débit. Avec un jeton d'accès volé, un attaquant pouvait brute-forcer un code TOTP à 6 chiffres pour désactiver la 2FA, ou générer des secrets en boucle. Seule `/auth/mfa/verify` était limitée (10/15 min/IP).
- **Preuve avant correction** : 20 requêtes `POST /api/v1/auth/mfa/disable` avec un code faux → **20 × 422**, aucun 429 ; 15 requêtes `POST /api/v1/auth/mfa/setup` → **15 × 200** (tests `audit-security` : `expected 0 to be greater than 0`).
- **Correction** : `mfaAccountLimit` (10/15 min par compte) appliqué après `requireAuth`/`requireNotDemo` sur les trois routes dans `apps/api/src/routes/auth.ts`.
- **Test de non-régression** : `limite les tentatives de désactivation de la 2FA par compte` et `limite la génération de secrets 2FA par compte` ; vérifient **429 `RATE_LIMITED`**.

### AS-04 — Faible — Énumération de comptes via le champ `email_sent` de `/auth/resend-verification`

- **Description** : avec un transport email configuré, la réponse était `{ status: "accepted", email_sent: true }` pour un compte non vérifié existant et `{ status: "accepted", email_sent: false }` pour une adresse inconnue. Ce booléen révélait l'existence du compte.
- **Preuve avant correction** : test `audit-mail` comparant un email inconnu et un compte non vérifié avec transport simulé : réponse inconnue `{ status: 'accepted', email_sent: false }` contre `{ status: 'accepted', email_sent: true }` pour le compte existant.
- **Correction** : la route répond toujours `202 { status: "accepted" }` sans `email_sent`. Le service `resendVerification` conserve un booléen **interne** uniquement pour le script de rattrapage `scripts/resend-verification.ts`. Le frontend (`AppShell.tsx`, `api.ts`) a été aligné : le bandeau affiche « Lien envoyé » dès que le serveur et le transport répondent, et gère toujours les erreurs 429/503.
- **Test de non-régression** : `donne la même réponse pour un email inconnu et un compte non vérifié` compare les deux corps ; `resend-mail.test.ts` vérifie l'absence du champ.

### AS-05 — Faible — Énumération des comptes suspendus par la connexion

- **Description** : `POST /api/v1/auth/login` renvoyait **403 « Ce compte est suspendu »** avant de vérifier le mot de passe. Un attaquant pouvait donc savoir sans mot de passe qu'une adresse correspond à un compte suspendu (et le distinguer d'une adresse inconnue, qui renvoie 401).
- **Preuve avant correction** : compte suspendu + mauvais mot de passe → **403 `FORBIDDEN`** au lieu de 401 (test `audit-security` : `expected 403 to be 401`).
- **Correction** : `apps/api/src/services/auth-service.ts` vérifie d'abord le mot de passe ; les comptes inconnus, supprimés et jetables passent par le hash factice (même coût bcrypt). Le statut « suspendu » n'est révélé qu'avec le bon mot de passe (403), la réponse d'échec reste 401 `INVALID_CREDENTIALS`.
- **Test de non-régression** : `ne révèle pas qu'un compte est suspendu sans le bon mot de passe` vérifie 401 avec un mauvais mot de passe et 403 avec le bon. Le test existant `refuse un compte suspendu` reste vert.

### AS-06 — Faible — Curseurs de pagination non validés

- **Description** : les curseurs base64url de `/chat/history` et `/chat/:id?before=` étaient décodés sans valider le format de la date ni l'identifiant. Aucune injection SQL n'était possible (requêtes paramétrées), mais des valeurs forgées étaient acceptées silencieusement (**200**) au lieu d'être refusées en **422**, avec des comportements de comparaison imprévisibles.
- **Preuve avant correction** : `GET /chat/history?cursor=base64({"updated_at":"pas-une-date","id":"1"})` → **200** ; `GET /chat/:id?before=base64({"id":"1 OR 1=1"})` → **200** (tests `audit-security` : `expected 200 to be 422`).
- **Correction** : `apps/api/src/services/chat-service.ts` impose un identifiant numérique `^\d{1,20}$` et une date exploitable pour l'historique ; sinon **422 `VALIDATION_ERROR`**.
- **Test de non-régression** : `refuse un curseur d'historique invalide en 422, jamais en 500` et `refuse un curseur de messages invalide en 422, jamais en 500`.

### AS-07 — Faible — Service IA : configuration de staging permissive et divulgation mineure sur `/health`

- **Description** : le service IA (`services/ai`) n'appliquait le refus du jeton interne par défaut et la fermeture de `/docs`, `/redoc`, `/openapi.json` qu'en `APP_ENV=production`. En staging (données réelles selon la politique de l'API), un jeton `change-me-internal-token` et la documentation interactive restaient acceptés. De plus, `GET /health` renvoyait le nom de l'environnement.
- **Preuve** : configuration `app_env="staging"` avec le jeton par défaut acceptée par `validate_runtime_settings` avant correction ; réponse `/health` contenant `environment` avant correction.
- **Correction** : `services/ai/app/config.py` valide production **et** staging (refus du jeton par défaut, des valeurs `change-me` et des jetons < 16 caractères) ; `services/ai/app/main.py` ferme la documentation en staging ; `services/ai/app/routes/health.py` ne renvoie plus que `status` et `service`.
- **Test de non-régression** : `services/ai/tests/test_config.py` (4 tests) et `services/ai/tests/test_health.py` (clés strictement limitées à `status` et `service`).

### Note technique (hors faille) — Connexion MySQL locale avec MySQL 8.4

La mise à jour de `mysql2` (3.27) refuse par défaut la récupération de la clé RSA publique pour `caching_sha2_password` hors TLS ; les tests locaux et la CI sur base MySQL 8.4 en boucle locale échouaient à la connexion. `apps/api/src/lib/db.ts` et `apps/api/scripts/db-connection.ts` autorisent désormais `allowPublicKeyRetrieval` **uniquement sur la boucle locale et sans TLS**. Une base distante sans TLS reste refusée, et la production utilise TLS (`DATABASE_SSL=true`).

---

## 4. Contrôles d'attaque vérifiés sans faille

| Domaine                     | Vérification effectuée                                                                                                                                                                                                                                                      | Résultat                                                                                                                                  |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Injections SQL              | Revue de toutes les requêtes (`query`/`execute` avec `?`), identifiants validés par Zod, tests d'injection sur `chat/:id` et `login`                                                                                                                                        | Conforme : aucune concaténation de valeur utilisateur, aucune requête en erreur 500                                                       |
| XSS stocké / réfléchi       | Aucun `dangerouslySetInnerHTML` ni `innerHTML` dans le web ; rendu React échappé ; test avec `<script>` et `<img onerror>` stocké                                                                                                                                           | Conforme : texte brut en JSON, échappé par React ; CSP stricte sur l'API et `script-src 'self'` sur le web                                |
| CSRF                        | Double envoi cookie + en-tête `X-CSRF-Token` et contrôle d'origine sur `/auth/refresh` et `/auth/logout` ; cookies `SameSite=Strict`                                                                                                                                        | Conforme : 3 refus testés (absent, erroné, origine étrangère)                                                                             |
| IDOR / accès cassé          | Filtre `user_id` sur conversations, messages, retours, export, consentements ; 404 uniforme ; test croisé entre deux comptes                                                                                                                                                | Conforme                                                                                                                                  |
| Escalade de privilèges      | Schémas Zod stricts (champs inconnus ignorés), `role` relu en base, `token_version`, suspension immédiate, auto-suspension et auto-reset MFA interdits                                                                                                                      | Conforme                                                                                                                                  |
| Authentification / sessions | Verrouillage après échecs, limites par IP et par compte, rotation du refresh, révocation de famille, révocation immédiate après logout/changement de mot de passe, jeton de reset/validation haché et à usage unique                                                        | Conforme                                                                                                                                  |
| JWT                         | Algorithme `HS256` imposé, `iss`/`aud`/`typ` vérifiés, `sv` contrôlé, charge utile modifiée rejetée, jeton de démo lié à une session en base                                                                                                                                | Conforme                                                                                                                                  |
| Mots de passe / hachage     | bcrypt coût 12 + pré-hachage SHA-256, jamais de mot de passe en clair ni dans les réponses/logs                                                                                                                                                                             | Conforme                                                                                                                                  |
| Secrets                     | Aucun secret dans les fichiers suivis ni dans l'historique Git (`git grep` sur tous les commits pour les motifs de secrets : aucun résultat). `.env`, `.env.*` et `.secrets.local` sont ignorés ; `.dockerignore` exclut `.env` et `.internal`                              | Conforme. Les fichiers locaux ignorés existent sur le poste : ne jamais les partager ni les committer ; les faire tourner en cas de doute |
| En-têtes / CORS             | Helmet (CSP, HSTS, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy`), `X-Powered-By` désactivé, CORS restreint aux origines configurées, `*` interdit en production/staging par validation d'environnement, `TRUST_PROXY` explicite | Conforme. En-têtes confirmés en production via `HEAD /api/v1/health` (réponse 200)                                                        |
| Limitation de débit         | Connexion 5/15 min/IP + 10/h/compte, inscription 10/h/IP, reset 10/h/IP, vérification 15/15 min/IP, démo 10/h/IP, routes authentifiées 120/min/compte, MFA et emails renforcés par cet audit                                                                                | Conforme                                                                                                                                  |
| Uploads                     | Aucun endpoint d'upload, corps JSON limité à 8 Ko, réponse **413** au-delà                                                                                                                                                                                                  | Conforme                                                                                                                                  |
| Fuites de données de santé  | Chiffrement au repos AES-256-GCM, logs rédigés, audit sans contenu médical, export sans hash/jeton/IP hachée, erreurs génériques sans trace technique                                                                                                                       | Conforme                                                                                                                                  |
| Dépendances                 | `npm audit` (prod et complet) et `pip-audit`                                                                                                                                                                                                                                | 0 vulnérabilité connue                                                                                                                    |
| Mode démo unique            | Bouton unique, copie isolée du modèle, blocages serveur profil/MFA/admin/logout, expiration 30 min, sortie qui supprime les données, ancienne route `/demo/session` en 404                                                                                                  | Conforme, tests existants + test AS-01                                                                                                    |

---

## 5. Vérifications après correction

| Commande                                                                | Résultat                                                                                   |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `npm test` (API, 14 fichiers)                                           | **115 tests passés** (104 existants + 11 nouveaux)                                         |
| `npm run lint`                                                          | OK                                                                                         |
| `npm run typecheck`                                                     | OK                                                                                         |
| `npm run build`                                                         | OK                                                                                         |
| `npm run check:openapi -w @mediassist/api`                              | 38 routes / 38 opérations, OpenAPI à jour                                                  |
| `npm run format:check`                                                  | OK                                                                                         |
| `npm run test -w @mediassist/web`                                       | **18 tests passés**                                                                        |
| `npm run typecheck -w @mediassist/web`                                  | OK                                                                                         |
| `npm run build -w @mediassist/web`                                      | OK (build Vite)                                                                            |
| `services/ai` : `pytest`                                                | **59 tests passés** (55 existants + 4 nouveaux)                                            |
| `services/ai` : `ruff check` et `ruff format --check`                   | OK                                                                                         |
| `npm audit` / `pip-audit`                                               | 0 vulnérabilité connue                                                                     |
| Tests d'attaque rejoués (`audit-security`, `audit-mail`, `resend-mail`) | **12 tests passés** : toutes les attaques sont refusées (422/429/401, réponses identiques) |

---

## 6. Risques résiduels acceptés (non bloquants)

1. **Énumération à l'inscription** : `POST /auth/register` renvoie 409 pour un email déjà inscrit. Comportement fonctionnel nécessaire au parcours, limité à 10/h/IP, sans donnée sensible exposée.
2. **Jeton de démo dans `sessionStorage`** : uniquement pour la démo publique (données fictives, pas de refresh token). Les jetons des comptes réels restent en mémoire, le refresh en cookie `HttpOnly`.
3. **Rejeu TOTP** : un code TOTP reste valable dans sa fenêtre de 30 s (±1 période) si l'attaquant possède déjà mot de passe, défi et code. Aucun vol de ce type n'est possible via l'application.
4. **Verrouillage de compte** : un tiers peut verrouiller un compte 15 min par échecs répétés ; c'est le compromis standard du verrouillage, limité par les quotas par IP.
5. **`/api/v1/health`** expose l'état des dépendances et la version ; aucune donnée sensible.

---

## 7. Déploiement

- **Aucun déploiement Render n'a été effectué.** La production reste sur la release `v1.0.0` et ne contient donc pas encore ces corrections.
- **À redéployer** : le service Render `mediassist` (conteneur `deploy/Dockerfile.allinone`, front + API + service IA). Aucune migration SQL, aucune variable d'environnement nouvelle n'est requise.
- Après le push sur `main`, la CI GitHub Actions rejoue lint, types, tests API, tests front, tests IA et `npm audit` ; si elle est verte, le workflow `Deploy` (approbation manuelle de l'environnement `production`) ou le bouton **Manual Deploy** du tableau de bord Render reconstruit et redémarre le service.
- Vérification post-déploiement :

```bash
curl -fsS https://mediassist-qcur.onrender.com/api/v1/health
# puis test manuel : bouton « Accès rapide à la démo » → compte Camille Démo
```

- Fichier de synthèse modifié pour le déploiement : code API (`apps/api/src`), tests API, deux fichiers web (`AppShell.tsx`, `api.ts`), service IA (`services/ai/app`), tests IA, et le présent document `documentation/audit_securite.md`.
