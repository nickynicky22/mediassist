# 09 — Feuille de route

## 1. Clôturer la phase 2

| # | Livrable | Critère de sortie | Dépend de |
|---|---|---|---|
| 1 | Décisions D1 à D10 tranchées | Chaque décision a un statut `accepté` | — |
| 2 | Nom corrigé et documents alignés | Aucune occurrence de « MediAssist IA » | — |
| 3 | DDL exécuté sur une base vierge | 14 tables, contraintes actives | `db/schema.sql` |
| 4 | OpenAPI validé | Le fichier passe un validateur 3.1 | `api/openapi.yaml` |
| 5 | Contrat Express → Python figé | Schéma d'entrée et de sortie versionnés | `docs/03-architecture.md` |
| 6 | Jeu d'or relu | 50 questions signées par un soignant | `ai/jeu-or.md` |
| 7 | Maquettes des 6 écrans P0 | Onboarding, connexion, chat, urgence, historique, profil | `docs/08-design-system.md` |
| 8 | Checklist 2.18 repassée | 19 / 19, ou écarts assumés par écrit | Ce document |

Tant que les étapes 1, 3, 4 et 6 ne sont pas faites, la phase 3 ne démarre pas.

## 2. Phase 3 — Développement

### M1 — Socle (semaine 1–2)

| Tâche | Sortie |
|---|---|
| Initialiser le dépôt (Express, MySQL, lint, CI) | `main` protégée, CI verte |
| Appliquer `db/schema.sql` + migrations | Base locale opérationnelle |
| Auth : inscription par invitation, login, refresh, logout | Tests Vitest + Supertest verts |
| Middleware : auth, validation, erreurs, `request_id` | Enveloppe d'erreur unique |
| `POST /chat` **simulé** (réponse fixe, pas d'IA) | Le mobile peut travailler |

**Critère de sortie :** 3 comptes créés, 4ᵉ refusé, jetons révoqués au logout, chat simulé
persisté.

### M2 — Mobile (semaine 3–4)

| Tâche | Sortie |
|---|---|
| Navigation, thème, composants du design system | Bibliothèque de composants |
| Onboarding + consentement | Chat bloqué sans acceptation |
| Connexion, inscription, profil | Parcours complets |
| Chat : envoi, attente, erreurs, urgence | Écran urgence fonctionnel |
| Historique, ouverture, suppression | Pagination |

**Critère de sortie :** parcours complet sur Android et iOS, tests Detox/Maestro verts.

### M3 — Service IA et RAG (semaine 5–6)

| Tâche | Sortie |
|---|---|
| Service FastAPI, `/internal/v1/answer`, jeton interne | Contrat respecté |
| Corpus : 20 documents `approved` | Table `sources` peuplée |
| Retrieval `FULLTEXT` + seuil | Repli si aucun passage pertinent |
| Prompt v1.0.0 | Sortie JSON validée |
| Contrôle de sortie | Blocage URL, posologie, diagnostic |

**Critère de sortie :** 50 réponses conformes au schéma, 0 source inventée.

### M4 — Fournisseur réel (semaine 7)

| Tâche | Sortie |
|---|---|
| Adaptateur fournisseur (timeout, retry, 429) | Disjoncteur testé |
| Quotas 20/jour/utilisateur | 21ᵉ question refusée |
| Métriques et logs sans contenu | Vérifié |
| Assemblage sources + avertissement + urgence | Réponse complète |

**Critère de sortie :** p95 < 12 s sur 50 requêtes, taux d'erreur < 5 %.

### M5 — Recette et pilote (semaine 8)

| Tâche | Sortie |
|---|---|
| Jeu d'or complet | 50 / 50, 0 unsafe, 10 / 10 urgences |
| Tests de sécurité | 0 accès croisé, 0 fuite |
| Déploiement staging puis production | Sauvegardes testées |
| Pilote 3 utilisateurs | Protocole `docs/07-tests.md` |

**Critère de sortie :** les 3 utilisateurs réalisent les 10 scénarios, les seuils sont atteints,
les incidents sont documentés.

## 3. Phase 4 — Après le pilote

- Écran d'administration (D3) : l'API comptes, quotas, logs et configuration est livrée.
- Streaming des réponses (D6), si l'expérience le justifie.
- Embeddings (D2), si la qualité du retrieval est insuffisante.
- Multicompte au-delà de 3, avec un nouveau modèle de quota.
- Analyse d'impact et cadre juridique avant toute diffusion large.

## 4. Definition of Done

Une fonctionnalité est terminée quand :

1. Le code est relu et fusionné sur `main`.
2. Les tests unitaires et d'intégration passent.
3. La CI est verte, y compris la suite de sécurité.
4. Le comportement est documenté (API, écran, ou décision).
5. Les cas d'erreur sont traités et testés.
6. Aucun secret n'est commité.
7. Aucune donnée médicale n'apparaît dans les logs.
8. L'accessibilité de base est vérifiée pour un écran.

## 5. Risques de planning

| Risque | Impact | Parade |
|---|---|---|
| Fournisseur IA non choisi | Bloque M3–M4 | Trancher D1 en priorité ; M1–M2 avancent sans IA |
| Relecture médicale tardive | Bloque M5 | Solliciter le relecteur dès la phase 2 |
| Corpus insuffisant | Réponses de repli fréquentes | Viser 30 documents plutôt que 20 |
| Quota gratuit trop bas | Service interrompu | 20 questions/jour + alerte à 80 % |
| Périmètre admin ajouté trop tôt | Retard | Écran admin en phase 4 (D3) |

## 6. Première semaine, concrètement

| Jour | Action |
|---|---|
| 1 | Trancher D1, D2, D4, D5 ; créer le dépôt ; appliquer `schema.sql` |
| 2 | Auth complète + tests ; middleware d'erreurs |
| 3 | `POST /chat` simulé + persistance ; idempotence |
| 4 | Onboarding + consentement côté API ; écrans mobile |
| 5 | Revue de la semaine, mise à jour des décisions, démo du chat simulé |
