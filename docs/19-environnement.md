# 19 — Environnement de développement (phase 3.1)

## 1. Objectif

Rendre le projet reproductible : un développeur clone le dépôt, installe, démarre, et obtient une
API qui répond — sans deviner de variables ni de commandes.

## 2. Prérequis

| Outil | Version testée | Vérifier | Rôle |
|---|---|---|---|
| Node.js | 24.18.0 | `node -v` | API, mobile, outillage |
| npm | 11.16.0 | `npm -v` | Dépendances |
| Python | 3.11.9 | `python --version` | Service IA |
| Git | 2.56 | `git --version` | Versionnement |
| Docker Desktop | Compose v5.7 | `docker compose version` | MySQL local |
| Android Studio / Expo Go | — | — | Mobile (jalon M2) |
| GitHub Desktop ou `gh` | — | `gh --version` | Dépôt distant |

`gh` 2.106.0 est installé sur la machine de développement et authentifié sur le compte
`nickynicky22` (voir § 9).

## 3. Arborescence du code

```
MediAssist/
├── apps/
│   ├── api/                 Express + TypeScript (M1)
│   └── mobile/              React Native / Expo (M2)
├── services/
│   └── ai/                  FastAPI (M3)
├── db/schema.sql            DDL MySQL (16 tables)
├── docs/                    conception
├── design/                  wireframes, maquettes, prototype
├── api/openapi.yaml         contrat HTTP
├── ai/                      prompt et jeu d'or
├── docker-compose.yml       MySQL local
└── package.json             scripts racine
```

## 4. Installation

### 4.1 Dépendances JavaScript

```bash
cd MediAssist
npm install
```

Cette commande installe l'API et l'outillage racine (Prettier). Le mobile n'est pas encore dans les
workspaces : il s'installe au jalon M2 avec `npm install` dans `apps/mobile`.

### 4.2 Service Python

```bash
cd services/ai
python -m venv .venv
source .venv/Scripts/activate
pip install -e ".[dev]"
```

### 4.3 Base de données

```bash
cd MediAssist
docker compose up -d mysql
docker compose logs -f mysql
```

MySQL 8.4 démarre sur `127.0.0.1:13306`, avec la base `mediassist` et le schéma appliqué au premier
démarrage. Identifiants de développement : `mediassist` / `mediassist`.

> Sur cette machine, `3306` est occupé par WAMP et `3307` par un autre service. Le compose publie
> donc MySQL sur `13306` ; `DATABASE_URL` doit utiliser le même port. Sans conflit, `3306` peut
> être utilisé en changeant `docker-compose.yml` et `DATABASE_URL`.

### 4.4 Variables d'environnement

```bash
cp apps/api/.env.example apps/api/.env
cp services/ai/.env.example services/ai/.env
```

Puis remplacer les valeurs. Générer les secrets :

```bash
openssl rand -base64 48
```

Des modèles par environnement sont fournis :

| Environnement | Modèles |
|---|---|
| test | `apps/api/.env.test.example`, `services/ai/.env.test.example` |
| staging | `apps/api/.env.staging.example`, `services/ai/.env.staging.example` |

Les fichiers `.env` réels sont ignorés par Git ; seuls les `*.example` sont versionnés.

| Variable | Où | Obligatoire | Note |
|---|---|---|---|
| `NODE_ENV` | API | Oui | `development`, `test`, `staging`, `production` |
| `PORT` | API | Non | 3000 par défaut |
| `DATABASE_URL` | API | Non | Vide tant que MySQL n'est pas lancé |
| `JWT_SECRET` | API | Oui | ≥ 32 caractères |
| `JWT_REFRESH_SECRET` | API | Oui | ≥ 32 caractères |
| `INTERNAL_SERVICE_TOKEN` | API + IA | Oui | Identique des deux côtés |
| `AI_SERVICE_URL` | API | Oui | `http://127.0.0.1:8000` en local |
| `CORS_ORIGIN` | API | Non | `*` en local |
| `AI_PROVIDER_API_KEY` | IA | Non | Décision D1 |
| `AI_MODEL` | IA | Non | Décision D1 |

## 5. Démarrage

| Service | Commande | URL |
|---|---|---|
| API | `npm run dev` | `http://127.0.0.1:3000/api/v1/health` |
| Service IA | `cd services/ai && uvicorn app.main:app --reload --port 8000` | `http://127.0.0.1:8000/health` |
| MySQL | `npm run db:up` | `127.0.0.1:13306` |
| Mobile | `cd apps/mobile && npm start` (M2) | Expo Go |

## 6. Scripts racine

| Commande | Effet |
|---|---|
| `npm run dev` | API en mode watch |
| `npm run build` | Compilation TypeScript |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Vitest + Supertest |
| `npm run format` | Prettier |
| `npm run db:up` / `db:down` | MySQL local |
| `npm run db:migrate` | Schéma initial + migrations |
| `npm run db:seed` | Comptes et données de démonstration |
| `npm run db:test:setup` | Base `mediassist_test` pour Vitest |
| `npm run db:purge` | Purge des jetons et logs expirés |

## 7. Environnements

| Environnement | Usage | Base | IA | Secrets |
|---|---|---|---|---|
| `local` | Développement | MySQL Docker | Service mocké ou local | `.env` |
| `test` | CI et tests | MySQL `mediassist_test` | Service simulé, aucun appel externe | Variables de test |
| `staging` | Recette et jeu d'or | MySQL dédié | Fournisseur réel, quota bas | Secrets dédiés |
| `production` | Pilote | MySQL dédié | Fournisseur réel | Secrets dédiés |

Règles : un environnement = une base = un jeu de secrets. Aucun secret partagé entre `staging` et
`production`. Le service Python et MySQL ne sont jamais exposés publiquement.

Le staging n'est pas encore déployé : les modèles de secrets existent, les valeurs seront injectées
par la plateforme d'hébergement, jamais commitées.

## 8. Règles de code

| Langage | Lint | Format | Types |
|---|---|---|---|
| TypeScript | ESLint 9 (flat config) | Prettier | `strict` |
| Python | Ruff | Ruff format | Pydantic |

Conventions : français pour les messages utilisateur et la documentation, anglais pour le code et
les commits. Dates ISO 8601. Erreurs API au format `{ "error": { code, message, request_id } }`.

## 9. Git et dépôt

Le dépôt local est initialisé sur `main`. Le dépôt distant privé est
`https://github.com/nickynicky22/mediassist` et `main` y est poussé. `gh` 2.106.0 est authentifié
sur le compte `nickynicky22` (scopes `repo`, `read:org`, `gist`, `workflow`).

## 10. Intégration continue

`.github/workflows/ci.yml` exécute à chaque push et pull request :

1. API : `npm ci`, initialisation de `mediassist_test`, lint, typecheck, tests.
2. Service IA : installation, `ruff check`, `pytest`.

La CI démarre un service MySQL 8.4 et applique le schéma sur la base de test. Elle ne démarre pas
le fournisseur IA : le chat est simulé en M1.

## 11. Dépannage

| Symptôme | Cause probable | Solution |
|---|---|---|
| `Configuration invalide` au démarrage | `.env` absent ou secret trop court | Copier `.env.example`, générer les secrets |
| `ECONNREFUSED 127.0.0.1:13306` | MySQL non démarré | `npm run db:up`, attendre le healthcheck |
| Port 3306 occupé | MySQL local ou WAMP déjà installé | Le compose publie `13306` ; adapter `DATABASE_URL` |
| `npm install` très lent | Réseau / registre | Relancer, ne pas lancer deux installations en parallèle |
| `python` introuvable | Alias Windows | Utiliser `py` |
| Expo ne démarre pas | Dépendances mobiles non installées (M2) | `cd apps/mobile && npm install` |

## 12. État de la phase 3.1

Vérifié le 27 novembre 2026 sur la machine de développement.

| Étape | État | Preuve |
|---|---|---|
| 3.1.1 Installer les outils | Fait | Node 24.18.0, npm 11.16.0, Python 3.11.9, Git 2.56, Docker Compose 5.7.0, `gh` 2.106.0 authentifié (`nickynicky22`). |
| 3.1.2 Configurer l'environnement | Fait | `.env` locaux avec secrets aléatoires, validation Zod, MySQL 8.4.13 sur `127.0.0.1:13306`, `docker compose config` valide. |
| 3.1.3 Initialiser le projet | Fait | `apps/api` (Express/TypeScript) et `services/ai` (FastAPI) installés ; mobile prévu au jalon M2. |
| 3.1.4 Configurer Git | Fait | `.gitignore`, `.gitattributes`, dépôt initialisé sur `main`, commits initiaux. |
| 3.1.5 Créer le dépôt | Fait | Dépôt privé `https://github.com/nickynicky22/mediassist`, `main` poussé. |
| 3.1.6 Règles de code | Fait | ESLint, Prettier, TypeScript strict et Ruff sans erreur. |
| 3.1.7 Environnements | Fait | Modèles local / test / staging, Jest isolé, CI GitHub Actions. Staging non déployé. |

### Vérifications exécutées

| Commande | Résultat |
|---|---|
| `npm run lint` | 0 erreur |
| `npm run typecheck` | 0 erreur |
| `npm run build` | compilation OK |
| `npm test` | 86 / 86 tests (MySQL `mediassist_test`) |
| `npm run format:check` | tous les fichiers conformes |
| `ruff check .` | toutes les vérifications passent |
| `ruff format --check .` | 10 fichiers déjà formatés |
| `pytest` | 1 / 1 test (1 avertissement de dépréciation Starlette/httpx) |
| `docker compose config --quiet` | configuration valide |
| `docker compose up -d mysql` | MySQL 8.4.13 healthy sur `127.0.0.1:13306` |
| `information_schema` | 16 tables, 16 clés étrangères, `utf8mb4_0900_ai_ci` |
| API + service IA + MySQL | `GET /api/v1/health` → 200, `status: ok`, `database: ok`, `ai_service: ok` |

MySQL 8.4.13 reste démarré sur `127.0.0.1:13306` ; les données sont conservées dans le volume
Docker `mediassist_mysql_data`.

## 13. Backend M1 (phase 3.3)

Le backend Express est livré et documenté dans `docs/20-backend.md`.

| Élément | État |
|---|---|
| Authentification (inscription par invitation, login, refresh, logout, reset) | Livrée, 11 tests |
| Consentements versionnés | Livrés |
| Chat simulé, urgence et quotas | Livrés, 8 tests |
| Historique, suppression, feedback | Livrés |
| Profil, export, suppression de compte | Livrés, 4 tests |
| Règles d'urgence déterministes | Livrées, 17 tests |
| Administration | Livrée (comptes, invitations, statuts, métriques, usage, audit, config IA) |
| Emails | SMTP configurable (`SMTP_HOST`) ; sans configuration, `email_sent: false` |
| Migrations et seed | `npm run db:migrate`, `npm run db:seed` |
| Base de test | `mediassist_test`, `npm run db:test:setup` |

Vérifié le 30 novembre 2026 : lint, typecheck, build, OpenAPI et 86 tests verts ; parcours réel
login → consentement → chat → historique → feedback → export → urgence → admin validé sur l'API
locale.
