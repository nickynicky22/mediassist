# 20 — Backend livré (phase 3.3, jalon M1)

## 1. Périmètre

Le backend Express est fonctionnel de bout en bout. Il couvre le jalon M1 du `docs/09-roadmap.md` :
comptes, sessions, consentements, chat, historique, profil, administration et emails
transactionnels. Le fournisseur IA et le corpus médical restent les seuls éléments externes à
brancher (D1).

| Domaine | Routes | État |
|---|---|---|
| Santé | `GET /health` | Livré |
| Authentification | `POST /auth/register`, `/login`, `/refresh`, `/logout`, `/forgot-password`, `/reset-password`, `GET /auth/me` | Livré |
| Consentements | `GET /consents`, `POST /consents` | Livré |
| Chat | `POST /chat`, `GET /chat/history`, `GET /chat/{id}`, `DELETE /chat/{id}`, `POST /chat/{id}/feedback` | Livré, simulé par défaut, mode réel branché |
| Profil | `GET /profile`, `PUT /profile`, `GET /profile/export`, `DELETE /profile` | Livré |
| Administration | 8 routes | Livrées et protégées par le rôle `admin` |
| Emails | Réinitialisation et invitation | SMTP configurable, repli sans envoi |

## 2. Organisation

```
apps/api/
├── src/
│   ├── config/          env validé par Zod, documents versionnés
│   ├── lib/             MySQL, mots de passe, jetons, urgence, simulateur, curseurs
│   ├── middleware/      auth, erreurs, rate limit, request-id, logs
│   ├── repositories/    SQL paramétré (users, chat, consentements)
│   ├── services/        règles métier (auth, consentements, chat, profil)
│   ├── routes/          routes HTTP et validation Zod
│   └── app.ts           assemblage Express
├── scripts/             migrations, seed, base de test
└── tests/               48 tests Jest + Supertest
```

La règle de dépendance est simple : une route valide et appelle un service ; un service applique
les règles et passe par un repository ; seul un repository connaît le SQL.

## 3. Authentification et sessions

- **Inscription fermée** : code d'invitation à usage unique, expiration 7 jours, hash SHA-256 en
  base. L'inscription est sérialisée par un verrou `SELECT ... FOR UPDATE` sur les slots.
- **Trois comptes maximum** : `users.slot` entre 1 et 3, `UNIQUE` + `CHECK`. Le 4ᵉ compte renvoie
  `409 ACCOUNT_LIMIT_REACHED`.
- **Mots de passe** : bcrypt coût 12, précédé d'un SHA-256 pour couvrir les 128 caractères acceptés
  par l'API (bcrypt s'arrête à 72 octets).
- **Access token** : JWT HS256, 15 minutes, `iss`/`aud` vérifiés.
- **Refresh token** : valeur opaque de 48 octets, hash SHA-256 en base, 30 jours, rotation à chaque
  usage. La réutilisation d'un jeton déjà tourné révoque toute la famille de jetons.
- **Déconnexion** : le refresh token est révoqué ; l'access token expire seul.
- **Anti-force brute** : 5 échecs verrouillent le compte 15 minutes ; la 6ᵉ tentative renvoie `429`
  avec `Retry-After`. Un rate limit par IP et par compte s'ajoute en amont.
- **Compte suspendu** : connexion refusée (`403`) et jetons existants refusés dès la requête
  suivante, car le statut est relu en base à chaque appel authentifié.
- **Réinitialisation** : jeton à usage unique, 30 minutes, envoyé par email si `SMTP_HOST` est
  configuré. Le lien utilise `APP_PUBLIC_URL`. Sans SMTP, la réponse reste `202` pour ne pas révéler
  l'existence du compte ; `email_sent` vaut `false` côté administration et aucun jeton n'est renvoyé
  par l'API.

## 4. Consentements

Trois documents versionnés sont définis dans `src/config/documents.ts` :
`medical_disclaimer`, `privacy_policy`, `terms`. La version courante de l'avertissement médical est
`2026-11-01`.

`POST /consents` n'accepte que la version en vigueur. `POST /chat` refuse toute question tant que
l'avertissement médical courant n'est pas accepté (`403`). Une nouvelle version impose donc une
nouvelle acceptation.

## 5. Chat simulé, urgence et quotas

Le flux d'une question suit `docs/03-architecture.md` :

1. appartenance de la conversation (`404` si elle appartient à quelqu'un d'autre) ;
2. consentement courant ;
3. idempotence par `(conversation_id, client_message_id)` ;
4. détection d'urgence déterministe ;
5. quota quotidien ;
6. interrupteur `ai_enabled` ;
7. persistance du message utilisateur puis de la réponse, dans une transaction ;
8. assemblage de l'avertissement et des numéros d'urgence configurés.

**Urgence.** Les règles de `src/lib/urgency.ts` normalisent le texte, retirent les négations
évidentes et appliquent des familles de motifs : respiratoire, thoracique, neurologique,
hémorragie, grossesse, enfant, détresse psychologique, surdosage, puis `urgent`, `consultation` et
`information`. Le niveau le plus élevé gagne. Si le niveau est `urgent` ou `emergency` :

- le modèle n'est pas appelé (`ai_called: false`) ;
- le quota n'est pas consommé ;
- un message figé et prudent est enregistré ;
- `emergency_events` reçoit le niveau et les règles déclenchées, jamais le texte.

**Mode du chat.** `app_config.ai_mode` vaut `simulated` par défaut. Dans ce mode, le service
enregistre une réponse fixe et prudente (`model: simulated`, `prompt_version: simulated-0.1.0`).
Aucun fournisseur, aucune source inventée. Le contrat de réponse est celui du jalon M3.

**Mode réel.** Avec `ai_mode = "real"`, Express appelle `POST /internal/v1/answer` du service
Python, avec `X-Internal-Token`, un timeout de 20 s et un `user_pseudo_id` HMAC tronqué (jamais
l'email). Le service fait le retrieval sur le corpus approuvé, construit le prompt, appelle le
fournisseur configurable et applique le contrôle de sortie. Express ne conserve que les `source_id`
présents dans `sources` avec `validation_status = 'approved'` ; si le modèle s'appuie sur une source
que la base ne valide pas, la réponse n'est pas affichée et le chat bascule sur le repli.

Quand aucune fiche du corpus ne dépasse le seuil de pertinence, le service interroge le modèle en
**mode connaissances générales** (`prompt.GENERAL_SYSTEM_PROMPT`) : même garde-fou de sortie, aucun
identifiant de source, drapeau `general_knowledge` ; Express ajoute alors `no_verified_source` et
n'affiche aucune source. C'est ce qui permet de répondre à un sujet absent du corpus (par exemple le
cancer de la prostate) dès qu'un fournisseur est configuré. Sans fournisseur, le service renvoie
`insufficient_sources` et le repli prudent.

L'urgence reste celle des règles : le service
IA ne peut pas la réduire. Toute panne (service injoignable, timeout, réponse invalide, sortie
bloquée) bascule sur la réponse prudente locale avec `ai_called: false` et `model: fallback`, sans
erreur 500.

**Quota.** `daily_question_quota` vient de `app_config` (20 par défaut). Le compteur
`usage_limits(user_id, period_date)` est incrémenté dans la transaction de la réponse. Le 21ᵉ envoi
renvoie `429 QUOTA_EXCEEDED` avec `Retry-After` jusqu'à 00:00 UTC.

**Concurrence.** Une seule question simultanée par utilisateur ; la seconde renvoie `429`. Le verrou
est en mémoire, donc valable pour une instance unique.

**Idempotence.** Un renvoi avec le même `client_message_id` dans la même conversation renvoie le
message assistant déjà enregistré, sans nouveau message et sans consommer le quota.

## 6. Historique et profil

- `GET /chat/history` : tri `updated_at DESC, id DESC`, curseur opaque base64url, 20 par défaut,
  50 maximum, `next_cursor` si une page suivante existe.
- `GET /chat/{id}` : messages du plus ancien au plus récent, `before` pour remonter, sources
  rattachées aux réponses assistant.
- `DELETE /chat/{id}` : suppression physique, messages et citations en cascade.
- `POST /chat/{id}/feedback` : un avis par utilisateur et par message, remplacé au second envoi.
- `PUT /profile` : pseudo et/ou mot de passe ; le changement de mot de passe révoque toutes les
  sessions.
- `GET /profile/export` : JSON complet (profil, consentements, conversations, messages, feedback),
  sans hash ni jeton, envoyé en pièce jointe.
- `DELETE /profile` : exige mot de passe + `SUPPRIMER`, puis suppression physique du compte. Les
  conversations, messages, consentements, quotas, feedback et jetons partent en cascade.

## 7. Base de données, migrations et seed

`db/schema.sql` reste la source de vérité des 16 tables. Le script `npm run db:migrate` :

- exécute le schéma si la base est vide ;
- sinon marque `001_init` comme appliqué ;
- applique ensuite les fichiers `db/migrations/NNN_*.sql` non encore appliqués ;
- conserve la liste dans `app_config.schema_migrations`, ce qui évite une 15ᵉ table.

`npm run db:seed` crée de façon idempotente trois comptes de démonstration (admin, deux patients),
leurs consentements, une invitation `MEDIASSIST-DEMO-2026` et une conversation d'exemple. Le mot de
passe est généré et affiché une fois, ou fourni via `SEED_PASSWORD`.

`npm run db:test:setup` initialise `mediassist_test` à partir du schéma, sans toucher à la base de
développement. `npm run db:purge` applique la rétention : jetons expirés, invitations anciennes,
`audit_logs` et `emergency_events` de plus de 90 jours.

## 7.1 Administration et emails

Les huit routes `/admin/*` sont protégées par le rôle `admin` :

- `GET /admin/users` liste les comptes (maximum 100), sans contenu médical ;
- `POST /admin/invitations` crée un code à usage unique, éventuellement lié à un email ; le code
  n'est affiché qu'une fois et peut être envoyé par SMTP ;
- `PUT /admin/users/{id}/status` suspend ou réactive un compte ; la suspension révoque toutes ses
  sessions et un administrateur ne peut pas se suspendre lui-même ;
- `GET /admin/metrics` agrège comptes, conversations, messages, questions du jour, urgences sur
  7 jours, messages bloqués et sources approuvées ;
- `GET /admin/usage` donne la consommation quotidienne par compte ;
- `GET /admin/logs` expose l'audit technique, sans message, email ni jeton ;
- `GET` et `PUT /admin/ai-config` lisent et modifient `ai_enabled`, `ai_mode`, `ai_model`,
  `ai_temperature` et `daily_question_quota`.

Les emails partent par l'API HTTPS Resend dès que `MAIL_API_KEY` est défini, sinon par SMTP
(`nodemailer`) avec `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`. Les
deux transports utilisent `MAIL_FROM` et `APP_PUBLIC_URL`. L'API HTTPS est le seul transport
possible sur un service Render gratuit, qui bloque les ports SMTP 25, 465 et 587. Sans
`MAIL_API_KEY` ni `SMTP_HOST`, aucun email n'est envoyé : le service journalise
`mail_not_configured` sans adresse ni jeton. Les échecs sont journalisés sans contenu sensible
(statut HTTP ou erreur réseau) et ne bloquent pas la réponse HTTP. `POST /auth/register` renvoie
`email_verification_sent` : quand il vaut `false`, l'inscription réussit mais le frontend redirige
vers l'écran de vérification avec un avertissement explicite, au lieu d'inviter à consulter une
boîte email qui ne recevra rien.

## 8. Validation, erreurs et limites de débit

Toutes les entrées passent par Zod : corps, paramètres et query. Les erreurs suivent l'enveloppe
unique `{ "error": { code, message, request_id, details? } }`. Les détails de validation ne
renvoient que le chemin et le message, jamais la valeur saisie.

| Route | Limite |
|---|---|
| `POST /auth/login` | 5 / 15 min / IP et 10 / heure / compte |
| `POST /auth/forgot-password` | 3 / heure / email |
| Routes authentifiées | 120 / minute / utilisateur |
| `POST /chat` | quota quotidien + une requête simultanée |

Les compteurs sont en mémoire : ils sont adaptés au pilote à une instance, pas à un déploiement
multi-instances.

## 9. Sécurité et observabilité

- Requêtes SQL paramétrées uniquement ; aucune concaténation de valeur utilisateur.
- `helmet`, CORS configurable, corps limité à 8 Ko, `Cache-Control: no-store` hors santé.
- IP stockée uniquement sous forme de HMAC-SHA256.
- Logs structurés : méthode, chemin, statut, durée, `request_id`, `user_id`. Jamais de corps, de
  message, d'email, de mot de passe ni de jeton.
- `audit_logs` : inscription, connexion, déconnexion, consentement, suppression de conversation,
  modification et suppression de compte, invitations, changements de statut et configuration IA.
  Aucun contenu médical.
- Les messages d'erreur Zod ne réverbèrent pas les valeurs invalides.

## 10. Tests et CI

`npm test` exécute 87 tests sur une base MySQL dédiée :

- 18 tests de règles d'urgence (10 urgences du jeu d'or + 5 négations + 1 non-régression + 2 niveaux) ;
- 11 tests d'authentification (invitation, 4ᵉ compte, verrouillage, rotation, révocation, reset) ;
- 8 tests de chat (consentement, idempotence, historique, 404 croisée, urgence, quota, 503, admin) ;
- 4 tests du mode IA réel (sources vérifiées, source non approuvée, service injoignable, sortie bloquée) ;
- 4 tests de profil (mise à jour, révocation, export, suppression) ;
- 4 tests d'administration (invitation, suspension, métriques/usage/audit, configuration IA) ;
- 3 tests de santé et d'enveloppe d'erreur ;
- 28 tests de sécurité (en-têtes, accès croisés, CSRF, rejeu de refresh, injections, limites,
  révocation immédiate des jetons, chiffrement au repos, JWT falsifié, garde-fous médicaux,
  panne de base) ;
- 5 tests de double authentification (activation, défi de connexion, codes de secours, désactivation).

La CI GitHub Actions démarre MySQL 8.4, initialise `mediassist_test`, puis exécute lint, typecheck et
tests. Le service IA garde sa propre suite Ruff/pytest : 52 tests (authentification interne,
retrieval, adaptateur fournisseur, garde-fous, replis).

## 11. Limites assumées

| Limite | Raison | Prochaine étape |
|---|---|---|
| Réponses simulées par défaut | `ai_mode` vaut `simulated` | Passer `ai_mode` à `real` après D1 et le corpus |
| Aucune source citée | Corpus livré vide volontairement | 20 à 40 documents `approved` relus par un soignant |
| Fournisseur sans clé | D1 non tranchée | Renseigner `AI_PROVIDER_API_KEY` et `AI_MODEL` |
| Emails sans transport | Ni `MAIL_API_KEY` ni `SMTP_HOST` | Renseigner `MAIL_API_KEY` (API HTTPS) et `MAIL_FROM` |
| Interface admin | API livrée, écran en phase 4 | Écran d'administration |
| Rate limit en mémoire | Pilote mono-instance | Redis ou table dédiée si multi-instances |
| Pas de streaming | D6 | Phase 4 |

## 12. Commandes utiles

```bash
npm run db:migrate       # schéma + migrations
npm run db:seed          # comptes et données de démonstration
npm run db:test:setup    # base mediassist_test
npm run db:purge         # purge de rétention
npm test                 # 87 tests
npm run dev              # API sur 127.0.0.1:3000
```
