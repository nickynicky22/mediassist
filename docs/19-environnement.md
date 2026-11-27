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

`gh` n'est pas installé sur la machine de développement : le dépôt distant se crée via GitHub
Desktop ou l'interface web (voir § 9).

## 3. Arborescence du code

```
MediAssist/
├── apps/
│   ├── api/                 Express + TypeScript (M1)
│   └── mobile/              React Native / Expo (M2)
├── services/
│   └── ai/                  FastAPI (M3)
├── db/schema.sql            DDL MySQL (14 tables)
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

MySQL 8.4 démarre sur `127.0.0.1:3306`, avec la base `mediassist` et le schéma appliqué au premier
démarrage. Identifiants de développement : `mediassist` / `mediassist`.

> Si le port 3306 est déjà pris, changer `"3306:3306"` en `"3307:3306"` et adapter
> `DATABASE_URL`.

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
| MySQL | `npm run db:up` | `127.0.0.1:3306` |
| Mobile | `cd apps/mobile && npm start` (M2) | Expo Go |

## 6. Scripts racine

| Commande | Effet |
|---|---|
| `npm run dev` | API en mode watch |
| `npm run build` | Compilation TypeScript |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Jest + Supertest |
| `npm run format` | Prettier |
| `npm run db:up` / `db:down` | MySQL local |

## 7. Environnements

| Environnement | Usage | Base | IA | Secrets |
|---|---|---|---|---|
| `local` | Développement | MySQL Docker | Service mocké ou local | `.env` |
| `test` | CI et tests | Aucune (tests unitaires) | Aucune | Variables de test |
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

Le dépôt local est initialisé sur la branche `main`. Aucun dépôt distant n'est encore configuré :
Git n'a aucun compte GitHub authentifié sur cette machine et `gh` n'est pas installé.

Créer le dépôt distant :

- **GitHub Desktop** : File → Add Local Repository → `MediAssist` → Publish repository (privé).
- **Interface web** : créer un dépôt vide `mediassist`, puis
  `git remote add origin https://github.com/<compte>/mediassist.git` et `git push -u origin main`.
- **Avec `gh`** (à installer) : `gh auth login`, puis
  `gh repo create mediassist --private --source=. --push`.

## 10. Intégration continue

`.github/workflows/ci.yml` exécute à chaque push et pull request :

1. API : `npm ci`, lint, typecheck, tests.
2. Service IA : installation, `ruff check`, `pytest`.

La CI ne démarre ni MySQL ni le fournisseur IA : elle teste le socle sans dépendance externe.

## 11. Dépannage

| Symptôme | Cause probable | Solution |
|---|---|---|
| `Configuration invalide` au démarrage | `.env` absent ou secret trop court | Copier `.env.example`, générer les secrets |
| `ECONNREFUSED 127.0.0.1:3306` | MySQL non démarré | `npm run db:up`, attendre le healthcheck |
| Port 3306 occupé | MySQL local déjà installé | Changer le port dans `docker-compose.yml` |
| `npm install` très lent | Réseau / registre | Relancer, ne pas lancer deux installations en parallèle |
| `python` introuvable | Alias Windows | Utiliser `py` |
| Expo ne démarre pas | Dépendances mobiles non installées (M2) | `cd apps/mobile && npm install` |

## 12. État de la phase 3.1

Vérifié le 27 novembre 2026 sur la machine de développement.

| Étape | État | Preuve |
|---|---|---|
| 3.1.1 Installer les outils | Fait | Node 24.18.0, npm 11.16.0, Python 3.11.9, Git 2.56, Docker Compose 5.7.0. `gh` absent ; GitHub Desktop installé. |
| 3.1.2 Configurer l'environnement | Fait | `.env` locaux générés avec des secrets aléatoires, validation Zod, `docker compose config` valide. |
| 3.1.3 Initialiser le projet | Fait | `apps/api` (Express/TypeScript) et `services/ai` (FastAPI) installés ; mobile prévu au jalon M2. |
| 3.1.4 Configurer Git | Fait | `.gitignore`, `.gitattributes`, dépôt initialisé sur `main`, commit initial. |
| 3.1.5 Créer le dépôt | **Partiel** | Dépôt local prêt ; aucun compte GitHub authentifié, création distante manuelle. |
| 3.1.6 Règles de code | Fait | ESLint, Prettier, TypeScript strict et Ruff sans erreur. |
| 3.1.7 Environnements | Fait | Modèles local / test / staging, Jest isolé, CI GitHub Actions. Staging non déployé. |

### Vérifications exécutées

| Commande | Résultat |
|---|---|
| `npm run lint` | 0 erreur |
| `npm run typecheck` | 0 erreur |
| `npm run build` | compilation OK |
| `npm test` | 3 / 3 tests |
| `npm run format:check` | tous les fichiers conformes |
| `ruff check .` | toutes les vérifications passent |
| `ruff format --check .` | 10 fichiers déjà formatés |
| `pytest` | 1 / 1 test (1 avertissement de dépréciation Starlette/httpx) |
| `docker compose config --quiet` | configuration valide |
| API + service IA | `GET /api/v1/health` → 200, `database: not_configured`, `ai_service: ok` |

Limite : le moteur Docker n'était pas démarré, donc MySQL n'a pas été lancé et le DDL n'a pas été
vérifié. Cette vérification reste à faire avec `npm run db:up`.
