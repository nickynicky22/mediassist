# MediAssist

**Information et orientation en santé** — réponses sourcées, sans diagnostic.

MediAssist aide à comprendre une question de santé à partir d'un corpus de sources
approuvées (OMS, OMS Afrique, portail du Gouvernement ivoirien). Il ne pose pas de
diagnostic, ne prescrit pas de médicament et ne remplace pas une consultation.

---

## Fonctionnalités

- **Comptes** : inscription, connexion, récupération de mot de passe, second facteur (TOTP).
- **Questions-réponses** : réponses avec sources citées, avertissement médical et repli prudent
  quand le corpus ne suffit pas.
- **Urgence** : détection par règles avant tout appel au modèle, avec un avis d'urgence adapté.
  Un message `urgent` ou `emergency` n'appelle jamais le modèle.
- **Historique** : conversations, suppression, export des données du compte.
- **Exploration** : parcours du corpus approuvé et de ses sources.
- **Administration** : suivi des comptes, suspension, réactivation, invitation.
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

| Composant  | Technologie      | Rôle                                                                  |
| ---------- | ---------------- | --------------------------------------------------------------------- |
| Frontend   | React, Vite      | Interface web responsive, navigation, chat                            |
| Backend    | Node.js, Express | Point d'entrée unique : comptes, permissions, quotas, conversations   |
| Base       | MySQL 8          | Comptes, conversations, messages, sources, quotas                     |
| Service IA | Python, FastAPI  | Recherche documentaire, prompt, appel fournisseur, contrôle de sortie |

## Démarrage local

Prérequis : Node.js 22+, Docker.

```bash
npm ci
npm run db:up                 # MySQL local (docker compose)
npm run db:migrate             # schéma et migrations
npm run db:seed                # comptes et corpus de démonstration
npm run db:seed:demo           # compte modèle de démo (accès rapide)
npm run dev                    # API sur http://127.0.0.1:3000
npm run dev:web                # frontend sur http://127.0.0.1:5173
```

Le frontend appelle l'API via `/api` (proxy Vite en développement). Le service IA
écoute uniquement sur la boucle locale.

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
| `APP_PUBLIC_URL`              | URL publique du frontend (liens des emails)        |
| `CORS_ORIGIN`                 | Origine exacte autorisée en production             |
| `MAIL_API_KEY`                | Envoi d'emails par API HTTPS (Resend)              |
| `BREVO_API_KEY`               | Envoi d'emails par API HTTPS (Brevo, sans domaine) |
| `MAIL_FROM`                   | Expéditeur des emails                              |
| `SMTP_HOST` … `SMTP_PASSWORD` | Repli SMTP (serveur dédié, hors service gratuit)   |

Sans transport d'email configuré, l'inscription reste possible et l'écran de
vérification l'indique. En développement, `EMAIL_OUTBOX_DIR` écrit les messages dans une
boîte locale ignorée par git.

## Architecture

```
Navigateur
   │  HTTPS
   ▼
Frontend React (apps/web)
   │  /api (cookie HttpOnly + CSRF)
   ▼
API Express (apps/api) ── MySQL 8 (db/)
   │  réseau privé
   ▼
Service IA FastAPI (services/ai)
```

La base est la source de vérité pour les comptes, les consentements, les quotas et les
sources. Le service IA ne reçoit aucune donnée identifiante.

## Tests

```bash
npm test                         # API : Jest + Supertest
npm run test:e2e -w @mediassist/web   # parcours navigateur Playwright
npm run check:openapi            # spécification OpenAPI
```

Les tests d'intégration utilisent une base MySQL de test dédiée (`npm run db:test:setup`).

## Déploiement

Le service est déployé sur Render avec `deploy/Dockerfile.allinone` : un seul conteneur
exécute le frontend, l'API, le service IA privé et les migrations. La base est un MySQL
compatible hébergé.

```bash
docker build -f deploy/Dockerfile.allinone -t mediassist:local .
```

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
