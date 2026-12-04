# MediAssist — dossier de conception

**Chatbot d'information et d'orientation en santé** — version pilote, 3 utilisateurs.

> MediAssist informe et oriente. Il ne pose pas de diagnostic, ne prescrit pas de médicament
> et ne remplace pas une consultation.

---

## État du projet

| Phase                        | État                                           | Où                             |
| ---------------------------- | ---------------------------------------------- | ------------------------------ |
| Phase 1 — Idée et validation | Validée, corrections appliquées                | `docs/01-cadrage.md`           |
| Phase 2 — Conception         | **En cours de clôture** — 7 décisions ouvertes | `docs/00-decisions.md`         |
| Phase 3 — Développement      | **3.1 à 3.6, web, API et corpus livrés**       | `docs/21-avancement-phase3.md` |
| Phase 4 — Sécurité et tests  | **Audits, tests et décision GO conditionnel**  | `docs/23-rapport-securite.md`  |

La checklist de conception est à **4 / 19** critères complets. Les 7 étapes pour la clôturer
sont dans `docs/09-roadmap.md`. L'environnement de développement (phase 3.1) est prêt : dépendances
installées, lint/types/tests verts, MySQL 8.4 vérifié (16 tables) et dépôt poussé sur GitHub. Le
backend du jalon M1 est livré : authentification, consentements, chat, urgence, quotas, historique,
profil, export, administration API et emails SMTP, avec plus de 50 tests d'intégration sur MySQL. Le
service IA interne est branché (retrieval, adaptateur fournisseur, garde-fous, repli sûr). Le
fournisseur est Groq (D1) et le mode réel est activé **en développement** avec une clé stockée hors
dépôt. Le corpus compte 25 fiches approuvées (OMS, OMS Afrique, portail du Gouvernement ivoirien),
indexées et citées avec vérification en base (`docs/22-corpus-medical.md`). Une installation neuve
reste en mode `simulated` par défaut.
Le frontend web responsive (React, TypeScript, Vite, Tailwind, Framer Motion) couvre l'accueil,
l'authentification, le chat, les sources, l'urgence, l'exploration, l'historique, le profil, la
confidentialité et l'administration (`/app/admin`). La session web utilise un cookie HttpOnly avec
protection CSRF ; la CI vérifie aussi le frontend. Les 25 fiches du corpus sont approuvées après
contrôle éditorial des sources ; une relecture médicale reste recommandée avant diffusion large.

---

## Par où commencer

| Si tu veux…                                         | Lis                                                                        |
| --------------------------------------------------- | -------------------------------------------------------------------------- |
| Savoir ce qui est décidé et ce qui reste à trancher | `docs/00-decisions.md`                                                     |
| Comprendre le produit et son périmètre médical      | `docs/01-cadrage.md`                                                       |
| Savoir ce que fait l'application, écran par écran   | `docs/02-cahier-des-charges.md`                                            |
| Comprendre comment les composants communiquent      | `docs/03-architecture.md`                                                  |
| Voir les tables et les règles de données            | `docs/04-modele-donnees.md`                                                |
| Créer la base                                       | `db/schema.sql`                                                            |
| Appeler l'API                                       | `docs/05-api.md` et `api/openapi.yaml`                                     |
| Comprendre les garde-fous médicaux                  | `docs/06-ia-securite.md`                                                   |
| Voir le prompt exact envoyé au modèle               | `ai/prompt-systeme.md`                                                     |
| Tester le comportement du chatbot                   | `docs/07-tests.md` et `ai/jeu-or.md`                                       |
| Construire les écrans                               | `docs/08-design-system.md`                                                 |
| Planifier le développement                          | `docs/09-roadmap.md`                                                       |
| Voir la liste officielle des 23 livrables           | `LIVRABLES.md`                                                             |
| Lire l'étude de marché                              | `docs/11-etude-marche.md`                                                  |
| Estimer le budget et les délais                     | `docs/15-couts-delais.md`                                                  |
| Voir les écrans                                     | `design/wireframes.html`, `design/maquettes.html`, `design/prototype.html` |
| Comprendre le backend livré                         | `docs/20-backend.md`                                                       |
| Lire l'audit de sécurité de la phase 4              | `docs/23-rapport-securite.md`                                              |
| Lire les résultats de tests et la liste des bugs    | `docs/24-rapport-tests.md`                                                 |
| Voir la validation de préproduction et la décision  | `docs/25-validation-preproduction.md`                                      |
| Déployer en production                              | `docs/26-deploiement-production.md`                                        |
| Valider le lancement                                | `docs/27-checklist-lancement.md`                                           |

---

## Carte du dépôt

```
MediAssist/
├── README.md                      ce fichier : orientation et règles
├── LIVRABLES.md                   les 23 livrables attendus, leur état et leur fichier
├── docs/
│   ├── 00-decisions.md            les 10 décisions du projet (ADR, D3 tranchée)
│   ├── 01-cadrage.md              phase 1 : problème, cible, périmètre, KPI, risques
│   ├── 02-cahier-des-charges.md   MVP, user stories, rôles, parcours, écrans
│   ├── 03-architecture.md         composants, flux, contrat interne, latence
│   ├── 04-modele-donnees.md       16 tables, relations, contraintes, conservation
│   ├── 05-api.md                  conventions et routes détaillées
│   ├── 06-ia-securite.md          urgence, RAG, contrôle de sortie, secret
│   ├── 07-tests.md                stratégie, outils, seuils, pilote
│   ├── 08-design-system.md        couleurs mesurées, tokens, écrans, accessibilité
│   ├── 09-roadmap.md              clôture phase 2, jalons phase 3, Definition of Done
│   ├── 10-presentation-idee.md    pitch du projet en 2 pages
│   ├── 11-etude-marche.md         marché ivoirien, concurrence, cadre légal, sources
│   ├── 12-analyse-utilisateurs.md personas, besoins, freins, protocole d'entretien
│   ├── 13-proposition-valeur.md   canevas, positionnement, preuves, limites
│   ├── 14-faisabilite.md          technique, données, juridique, économique, go/no-go
│   ├── 15-couts-delais.md         trois scénarios budgétaires et planning 8 semaines
│   ├── 16-regles-metier.md        59 règles testables (BR-01 à BR-59)
│   ├── 17-securite.md             menaces, mesures, incident, checklist pilote
│   ├── 18-wireframes-maquettes.md spécification écran par écran
│   ├── 19-environnement.md        installation, variables, environnements
│   ├── 20-backend.md              architecture et limites du backend livré
│   ├── 21-avancement-phase3.md    recette de la phase 3
│   ├── 22-corpus-medical.md       corpus et sources vérifiées
│   ├── 23-rapport-securite.md     audit et tests de sécurité (phase 4.1)
│   ├── 24-rapport-tests.md        tests fonctionnels, techniques et bugs (4.2–4.4)
│   └── 25-validation-preproduction.md validation et décision de lancement
| Déployer en production                              | `docs/26-deploiement-production.md`                                        |
| Valider le lancement                                | `docs/27-checklist-lancement.md`                                           |
├── db/
│   └── schema.sql                 DDL MySQL 8 complet (16 tables)
├── api/
│   └── openapi.yaml               spécification OpenAPI 3.1
├── design/
│   ├── styles.css                 styles partagés
│   ├── wireframes.html            7 écrans basse fidélité
│   ├── maquettes.html             7 écrans haute fidélité
│   └── prototype.html             démo interactif (navigation, chat, urgence)
├── ai/
│   ├── prompt-systeme.md          prompt versionné v1.0
│   └── jeu-or.md                  50 questions de référence et comportement attendu
├── apps/api/                      API Express + TypeScript (M1 livré)
│   ├── src/                       config, lib, middleware, repositories, services, routes
│   ├── scripts/                   migrations, seed, base de test
│   └── tests/                     86 tests Jest + Supertest
├── apps/web/                      frontend web responsive (React + Vite)
│   └── src/                       pages, composants, contexte, client API, validation
├── db/migrations/                 migrations incrémentales
├── services/ai/                   service FastAPI (socle M3)
├── qa/phase4/perf-results.json    mesures de latence, charge et stress
├── docs/relecture-medicale/       dossier imprimable de relecture (25 fiches)
└── .github/workflows/ci.yml       lint, types et tests à chaque push
```

---

## Stack

| Composant      | Technologie                | Rôle                                                             |
| -------------- | -------------------------- | ---------------------------------------------------------------- |
| Frontend       | React + Vite               | Interface web responsive, navigation, chat                       |
| Backend        | Node.js / Express          | Point d'entrée unique : auth, permissions, quotas, conversations |
| Base           | MySQL 8                    | Comptes, conversations, messages, sources, quotas                |
| Service IA     | Python (FastAPI)           | Retrieval, prompt, appel fournisseur, contrôle de sortie         |
| Fournisseur IA | Groq (D1), activé en local | Génération du texte, API compatible OpenAI                       |
| Hébergement    | à trancher                 | API + MySQL + service Python sur réseau privé                    |

---

## Les 7 règles qui ne se négocient pas

1. **Le nom est MediAssist.** Jamais « MediAssist IA », jamais « MediAssistAI ».
2. **Le mobile ne parle qu'au backend.** Aucune clé, aucun accès direct à MySQL ou au fournisseur IA.
3. **L'urgence n'est jamais décidée par le modèle.** Elle est calculée par des règles ; si le
   niveau est `urgent` ou `emergency`, le modèle n'est pas appelé.
4. **Aucune source inventée.** Le modèle cite `[S1]`, `[S2]` ; le serveur assemble les sources
   depuis la table `sources`. Toute URL produite par le modèle est supprimée.
5. **Aucun diagnostic, aucune posologie, aucun traitement modifié.** Ces règles sont dans le
   prompt _et_ dans le contrôle de sortie.
6. **Aucune donnée identifiante dans le prompt.** Pas d'email, pas de nom, pas d'identifiant réel.
7. **Trois comptes, pas quatre.** La limite est garantie par la base (`users.slot`), pas seulement
   par le code.

---

## Conventions de travail

- **Langue.** Documentation et messages utilisateur en français. Code, noms de variables et
  commits en anglais.
- **Dates.** ISO 8601 (`2026-11-21T14:30:00Z`) en base et dans l'API ; format lisible à l'écran.
- **Identifiants.** `BIGINT UNSIGNED` en base, sérialisés en chaîne dans l'API.
- **Erreurs API.** Toujours `{ "error": { "code", "message", "request_id" } }`.
- **Migrations.** Fichiers numérotés (`001_init.sql`, `002_...`), jamais de modification à la main
  d'une base existante.
- **Secrets.** `.env` local, jamais commité. `.env.example` documente les clés attendues.
- **Git.** `main` protégée, branches `feat/...` et `fix/...`, commits au format Conventional Commits.

---

## Démarrage du backend

```bash
npm run db:migrate    # schéma initial + migrations
npm run db:seed       # trois comptes de démonstration, invitation et conversation
npm run dev           # API sur http://127.0.0.1:3000/api/v1/health
npm run dev:web       # frontend sur http://127.0.0.1:5173 (proxy /api vers l'API)
npm test              # 86 tests sur la base mediassist_test
```

Le seed affiche une fois le mot de passe des comptes de démonstration. `npm run db:test:setup`
initialise la base de test sans toucher aux données de développement.

## Sécurité de session

Le refresh token est un cookie `HttpOnly`, `SameSite=Strict`, `Path=/api/v1/auth`, `Secure` en
production. L'access token (15 minutes) reste en mémoire. Les actions qui s'appuient sur le cookie
(`/auth/refresh`, `/auth/logout`) exigent l'en-tête `X-CSRF-Token`, qui doit reprendre le cookie
lisible `mediassist_csrf`. En production, renseigner `CORS_ORIGIN` avec l'origine exacte du
frontend et servir l'API sur le même site que le web (sous-domaines acceptés).

## Ce qui n'est pas encore fait

- Sept décisions de `docs/00-decisions.md` restent ouvertes (emails transactionnels, conservation,
  inscription, streaming, mineurs, place du service Python, RAG).
- Le jeu d'or de 50 questions doit être relu par un professionnel de santé.
- L'application mobile native React Native n'est pas développée : le frontend livré est une
  interface web responsive, utilisable sur mobile, tablette et desktop.
- Le chat est simulé par défaut sur une installation neuve : passer `ai_mode` à `real` exige la
  clé Groq (D1) et un corpus `approved`. Les 25 fiches actuelles sont approuvées après contrôle
  éditorial des sources, mais n'ont pas encore été relues par un médecin ; le dossier imprimable
  est dans `docs/relecture-medicale/`.
- Les emails ne partent que si `MAIL_API_KEY` (API HTTPS Resend) ou `SMTP_HOST` est configuré, avec
  `APP_PUBLIC_URL` pointant vers l'URL réelle du frontend. Sur un service Render gratuit, seul
  `MAIL_API_KEY` fonctionne : les ports SMTP 25, 465 et 587 sont bloqués. Sans transport,
  l'administration affiche le code d'invitation à transmettre elle-même, et l'écran de
  réinitialisation indique que l'envoi dépend de la configuration.
- L'application mobile native React Native n'est pas développée : le web est responsive et
  utilisable sur mobile, tablette et ordinateur, mais ce n'est pas une application native.
- Les numéros d'urgence ivoiriens (185, 180, 110, 170) sont configurés dans `app_config` et doivent
  être revérifiés avant toute mise en production.
