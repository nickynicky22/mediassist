# MediAssist

[![CI](https://github.com/nickynicky22/mediassist/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/nickynicky22/mediassist/actions/workflows/ci.yml)
[![Démo en ligne](https://img.shields.io/badge/d%C3%A9mo%20en%20ligne-mediassist--qcur.onrender.com-0F3D33)](https://mediassist-qcur.onrender.com)
[![Licence MIT](https://img.shields.io/badge/licence-MIT-blue.svg)](LICENSE)

**Information et orientation en santé — réponses sourcées, sans diagnostic.**

MediAssist aide à comprendre une question de santé à partir d'un corpus de sources
approuvées (OMS, OMS Afrique, portail du Gouvernement ivoirien). Il ne pose pas de
diagnostic, ne prescrit pas de médicament et ne remplace pas une consultation.

**Démo en ligne : [mediassist-qcur.onrender.com](https://mediassist-qcur.onrender.com)**

![Page d'accueil de MediAssist](docs/captures/accueil.png)

## Tester la démo

Deux modes permettent de découvrir l'application sans créer de compte :

| Mode             | Accès                                                      | Badge             | Données                                                      |
| ---------------- | ---------------------------------------------------------- | ----------------- | ------------------------------------------------------------ |
| **Accès rapide** | Bouton « Accès rapide à la démo » sur la page de connexion | `COMPTE DÉMO`     | Compte préconfiguré fictif (Camille Démo), copié par session |
| **Démo libre**   | Bouton « Tester sans compte » sur la page de connexion     | `MODE DÉMO LIBRE` | Session anonyme temporaire, mêmes données fictives           |

Chaque session est isolée et expire après 30 minutes. Le bouton « Quitter la démonstration »
supprime immédiatement les données de la session. Aucune donnée réelle n'est lue ni modifiée.

| Connexion                                                                | Démo — accès rapide                                                               |
| ------------------------------------------------------------------------ | --------------------------------------------------------------------------------- |
| ![Page de connexion avec les trois options](docs/captures/connexion.png) | ![Espace de démonstration avec le badge COMPTE DÉMO](docs/captures/demo-chat.png) |
| **Connexion mobile**                                                     | **Démo mobile**                                                                   |
| ![Connexion sur mobile](docs/captures/connexion-mobile.png)              | ![Démo sur mobile](docs/captures/demo-mobile.png)                                 |

## Fonctionnalités

- **Comptes** : inscription, connexion, récupération de mot de passe, second facteur (TOTP).
- **Questions-réponses** : réponses avec sources citées, avertissement médical et repli prudent
  quand le corpus ne suffit pas.
- **Urgence** : détection par règles avant tout appel au modèle, avec un avis d'urgence adapté.
  Un message `urgent` ou `emergency` n'appelle jamais le modèle.
- **Historique** : conversations, suppression, export des données du compte.
- **Exploration** : parcours du corpus approuvé et de ses sources.
- **Administration** : suivi des comptes, suspension, réactivation, invitation.
- **Démonstration** : accès rapide sans identifiants et exploration libre sans compte, avec
  sessions isolées, quotas dédiés et blocages serveur.
- **Quotas** : nombre de questions quotidien identique pour tous.
- **Accessibilité** : navigation clavier, contrastes vérifiés, libellés explicites.

## Garde-fous

- Aucun diagnostic, aucune posologie et aucun traitement modifié.
- Réponses détaillées et sourcées (mécanismes, hypothèses, signes d'alerte, conseils généraux),
  toujours suivies d'un avertissement « à titre indicatif — consulter un médecin » ajouté par le
  serveur, indépendamment du modèle.
- Aucune source inventée : le serveur assemble les sources depuis la base ; toute URL
  produite par le modèle est supprimée.
- Aucune donnée identifiante dans le prompt : ni email, ni nom, ni identifiant réel.
- L'urgence est calculée par des règles, jamais décidée par le modèle.
- Les emails de vérification et de réinitialisation contiennent un jeton à usage unique,
  valable 24 h (vérification) ou 30 min (réinitialisation), dans le fragment de l'URL.
- En démonstration : profil, MFA, administration et déconnexion classique sont bloqués côté
  serveur ; chaque visiteur ne voit que sa propre copie jetable.

## Limites / démo

Ce dépôt est un **projet de démonstration**. Il montre une architecture complète :
frontend, API, base de données, service IA et déploiement.

- **Ce n'est pas un dispositif médical.** Aucune conformité réglementaire (marquage CE,
  certification, agrément) n'a été demandée ni obtenue.
- **Ne l'utilisez pas pour de vrais patients.** Il ne sert pas au diagnostic, au traitement
  ni au suivi d'une personne réelle.
- **Le corpus est partiel.** Les réponses viennent d'un petit nombre de fiches (OMS, OMS
  Afrique, portail du Gouvernement ivoirien) et peuvent être incomplètes ou datées.
- **Le modèle peut se tromper.** Les garde-fous réduisent le risque, mais ne le suppriment
  pas. Une réponse sans source vérifiée est signalée dans l'interface.
- **La démo publique est limitée.** Instance gratuite : elle peut s'endormir, et le quota de
  questions est plafonné pour maîtriser le coût du fournisseur de modèle.
- **Les données sont fictives.** N'inscrivez pas de données personnelles réelles, et ne
  saisissez pas de dossier médical.

En cas de doute sur votre santé, consultez un médecin ou un pharmacien. En cas d'urgence,
appelez le 15 (SAMU) ou le 112.

## Stack

| Composant   | Technologie                   | Rôle                                                                  |
| ----------- | ----------------------------- | --------------------------------------------------------------------- |
| Frontend    | React 19, Vite, Tailwind      | Interface web responsive, navigation, chat, modes démo                |
| Backend     | Node.js, Express, Zod         | Point d'entrée unique : comptes, permissions, quotas, conversations   |
| Base        | MySQL 8                       | Comptes, conversations, messages, sources, quotas, sessions démo      |
| Service IA  | Python, FastAPI               | Recherche documentaire, prompt, appel fournisseur, contrôle de sortie |
| Tests       | Vitest, Supertest, Playwright | Tests API, intégration MySQL, parcours navigateur desktop et mobile   |
| Déploiement | Render, Docker                | Un conteneur : front, API, service IA privé et migrations             |

## Architecture

```
Navigateur
   │  HTTPS
   ▼
Frontend React (apps/web)
   │  /api (cookie HttpOnly + CSRF)
   ▼
API Express (apps/api) ── MySQL 8 (db/)
   │  réseau privé / boucle locale
   ▼
Service IA FastAPI (services/ai)
```

La base est la source de vérité pour les comptes, les consentements, les quotas et les
sources. Le service IA ne reçoit aucune donnée identifiante.

### Modes de démonstration

- Un compte modèle (`demo.rapide@demo.invalid`, `is_demo_template=1`) porte les données
  fictives. Il n'est jamais connecté directement.
- Chaque accès rapide crée une copie jetable isolée du modèle et une session de 30 minutes
  (`demo_sessions.mode='quick'`).
- La démo libre crée un compte invité jetable (`demo_sessions.mode='free'`).
- Le jeton JWT porte le mode (`dmode`) et l'identifiant de session (`dsid`). Chaque requête
  vérifie en base la session, le mode, l'expiration et l'absence de compte modèle.
- Le script `npm run db:seed:demo` recrée le compte modèle à volonté. Le premier accès rapide
  le crée automatiquement s'il manque.
- Les sessions abandonnées sont purgées après 24 h. Les données réelles ne sont jamais
  touchées.

## Démarrage local

Prérequis : Node.js 22+, Docker, Python 3.11+ pour le service IA.

```bash
npm ci
npm run db:up # MySQL local (docker compose)
npm run db:migrate # schéma et migrations
npm run db:seed # comptes et corpus de démonstration
npm run db:seed:demo # compte modèle de démo (accès rapide)
npm run dev # API sur http://127.0.0.1:3000
npm run dev:web # frontend sur http://127.0.0.1:5173
```

Service IA (à lancer dans un autre terminal) :

```bash
cd services/ai
python -m venv .venv
source .venv/bin/activate        # Linux / macOS ; Git Bash Windows : source .venv/Scripts/activate
pip install -e .
uvicorn app.main:app --reload --port 8000
```

Le frontend appelle l'API via `/api` (proxy Vite en développement). Le service IA écoute
uniquement sur la boucle locale.

## Variables d'environnement

Les valeurs ne sont jamais commitées. Copier les fichiers d'exemple et renseigner les
secrets dans l'environnement local ou chez l'hébergeur.

| Variable                      | Rôle                                               |
| ----------------------------- | -------------------------------------------------- |
| `DATABASE_URL`                | Connexion MySQL (API)                              |
| `DATABASE_SSL`                | TLS vers une base distante                         |
| `JWT_SECRET`                  | Signature des jetons d'accès                       |
| `JWT_REFRESH_SECRET`          | Signature des jetons de rafraîchissement           |
| `CONTENT_ENCRYPTION_KEY`      | Chiffrement du contenu des messages                |
| `INTERNAL_SERVICE_TOKEN`      | Appels API vers le service IA                      |
| `AI_SERVICE_URL`              | Adresse privée du service IA                       |
| `AI_PROVIDER`, `AI_MODEL`     | Fournisseur et modèle utilisés par le service IA   |
| `AI_PROVIDER_API_KEY`         | Clé secrète du fournisseur de modèle               |
| `APP_PUBLIC_URL`              | URL publique du frontend (liens des emails)        |
| `CORS_ORIGIN`                 | Origine exacte autorisée en production             |
| `MAIL_API_KEY`                | Envoi d'emails par API HTTPS (Resend)              |
| `BREVO_API_KEY`               | Envoi d'emails par API HTTPS (Brevo, sans domaine) |
| `MAIL_FROM`                   | Expéditeur des emails                              |
| `SMTP_HOST` … `SMTP_PASSWORD` | Repli SMTP (serveur dédié, hors service gratuit)   |

Sans transport d'email configuré, l'inscription reste possible et l'écran de
vérification l'indique. En développement, `EMAIL_OUTBOX_DIR` écrit les messages dans une
boîte locale ignorée par git.

## Tests

```bash
npm test # API : Vitest + Supertest
npm run typecheck # API : TypeScript
npm run test -w @mediassist/web # frontend : Vitest
npm run typecheck -w @mediassist/web # frontend : TypeScript
npm run build -w @mediassist/web # build de production
npm run test:e2e -w @mediassist/web # parcours Playwright (API + web démarrés)
npm run check:openapi # spécification OpenAPI 3.1
npm run format:check # format Prettier
```

Les tests d'intégration utilisent une base MySQL de test dédiée (`npm run db:test:setup`).
La CI GitHub exécute quatre jobs : service IA, API, frontend et parcours navigateur.

## Déploiement

- **Production** : [mediassist-qcur.onrender.com](https://mediassist-qcur.onrender.com), sur
  Render (plan gratuit) avec `deploy/Dockerfile.allinone`.
- **Un seul conteneur** exécute le frontend, l'API, le service IA privé (sur `127.0.0.1:8000`)
  et les migrations au démarrage. La base est un MySQL compatible hébergé (TiDB Cloud).
- **CI/CD** : le workflow GitHub Actions `CI` valide chaque poussée sur `main`. Si la CI est
  verte, le workflow `Deploy` déclenche le deploy hook Render (environnement GitHub
  `production`). Le workflow `Keep alive` évite l'endormissement de l'instance gratuite.
- **Mise en ligne manuelle** :

```bash
docker build -f deploy/Dockerfile.allinone -t mediassist:local .
```

Vérification après déploiement : `curl -fsS https://mediassist-qcur.onrender.com/api/v1/health`.

## Structure du dépôt

```
apps/web/ # React, Vite, Tailwind, tests Vitest et Playwright
apps/api/ # Express, TypeScript, migrations, scripts, tests Vitest
services/ai/ # FastAPI, retrieval, garde-fous, tests pytest
db/ # schéma SQL et migrations
api/openapi.yaml # contrat OpenAPI 3.1
deploy/ # Dockerfile tout-en-un et entrypoint
docs/ # cadrage, architecture, sécurité, tests, captures
```

## Sécurité et données

- Aucune donnée de santé réelle ne doit être saisie. La démo utilise des données fictives.
- Les secrets restent côté serveur et ne sont jamais commités.
- Pour signaler une vulnérabilité, suivez [SECURITY.md](SECURITY.md) (signalement privé
  GitHub). Le plan de sécurité est dans `docs/17-securite.md`.

## Documentation

| Sujet                     | Fichier                           |
| ------------------------- | --------------------------------- |
| Décisions et arbitrages   | `docs/00-decisions.md`            |
| Cadrage du problème       | `docs/01-cadrage.md`              |
| Cahier des charges        | `docs/02-cahier-des-charges.md`   |
| Architecture              | `docs/03-architecture.md`         |
| Modèle de données         | `docs/04-modele-donnees.md`       |
| API                       | `docs/05-api.md`                  |
| IA, urgence et garde-fous | `docs/06-ia-securite.md`          |
| Tests                     | `docs/07-tests.md`                |
| Design system             | `docs/08-design-system.md`        |
| Feuille de route          | `docs/09-roadmap.md`              |
| Présentation de l'idée    | `docs/10-presentation-idee.md`    |
| Étude de marché           | `docs/11-etude-marche.md`         |
| Analyse utilisateurs      | `docs/12-analyse-utilisateurs.md` |
| Proposition de valeur     | `docs/13-proposition-valeur.md`   |
| Faisabilité               | `docs/14-faisabilite.md`          |
| Coûts et délais           | `docs/15-couts-delais.md`         |
| Règles métier             | `docs/16-regles-metier.md`        |
| Sécurité                  | `docs/17-securite.md`             |
| Wireframes et maquettes   | `docs/18-wireframes-maquettes.md` |
| Environnement             | `docs/19-environnement.md`        |
| Backend                   | `docs/20-backend.md`              |
| Corpus médical            | `docs/22-corpus-medical.md`       |
| Animations                | `docs/30-animations.md`           |
| Contrat API               | `api/openapi.yaml`                |

## Licence

[MIT](LICENSE).
