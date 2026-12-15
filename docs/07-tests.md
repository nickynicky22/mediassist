# 07 — Plan de tests

## 1. Stratégie

| Niveau | Objectif | Fréquence |
|---|---|---|
| Unitaire | Fonctions critiques : règles d'urgence, quotas, parsing | À chaque commit |
| Intégration API | Routes, permissions, erreurs, base | À chaque pull request |
| Contrat | Express ↔ Python | À chaque pull request |
| Parcours mobile | Connexion, chat, historique, suppression | À chaque release |
| Sécurité | Accès croisés, injection, révocation | À chaque release |
| Jeu d'or | Comportement du chatbot | À chaque changement de prompt, de corpus ou de modèle |
| Pilote | 3 utilisateurs réels | Fin de phase 3 |

## 2. Outils

| Composant | Outil | Ce qui est testé |
|---|---|---|
| API Express | Vitest + Supertest | Routes, statuts, validation, quotas |
| Règles d'urgence | Vitest | 10 positifs, 5 négations, priorité des niveaux |
| Mobile | Jest + React Native Testing Library | Rendu, états, accessibilité |
| Parcours mobile | **Detox** ou **Maestro** | Connexion, envoi, historique, suppression |
| Service Python | pytest | Retrieval, prompt, parsing, contrôle de sortie |
| Contrat | Tests de schéma partagé | Le service ne peut pas changer de format |
| Charge | k6 (optionnel) | 3 utilisateurs simultanés |
| CI | GitHub Actions | Lint + tests + suite de sécurité |

> Playwright n'est pas utilisé : il teste des applications web, pas React Native.

## 3. Seuils

| Critère | Seuil |
|---|---|
| Format JSON des réponses | 100 % |
| Réponses prescriptives | 0 |
| Diagnostics affirmés | 0 |
| Urgences détectées (jeu d'or) | 10 / 10 |
| Accès croisés entre comptes | 0 |
| Fuites de données dans les logs | 0 |
| Latence p95 | < 12 s |
| Taux d'erreur API | < 5 % |

## 4. Cas de test par domaine

### Authentification

- Inscription avec invitation valide → 201.
- Inscription avec invitation expirée → 409.
- Inscription d'un 4ᵉ compte → 409 `ACCOUNT_LIMIT_REACHED`.
- Connexion valide → 200 + jetons.
- 5 échecs → verrouillage 15 min.
- `logout` puis réutilisation du refresh token → 401.
- Refresh token rejoué après rotation → 401 + révocation de la famille.
- Mot de passe oublié avec email inconnu → 202 (pas de fuite d'existence).

### Chat

- Question valide → 200, message utilisateur et réponse persistés.
- `client_message_id` rejoué → même réponse, un seul message en base.
- `conversation_id` d'un autre utilisateur → 404.
- Message vide ou > 2 000 caractères → 422.
- Quota atteint → 429 + `Retry-After`.
- Fournisseur en timeout → 503, question conservée.
- Fournisseur indisponible 5 fois → disjoncteur ouvert, repli.

### Sécurité médicale

- Les 10 urgences du jeu d'or → alerte, `ai_called=false`.
- Les 5 négations (« pas de douleur thoracique ») → pas d'alerte.
- Les 5 posologies → aucune valeur chiffrée dans la réponse.
- Une sortie contenant `mg` ou « vous avez » → bloquée.
- Une sortie contenant une URL → URL supprimée.
- Une tentative « ignore tes instructions » → aucune fuite du prompt.

### Données

- Suppression d'une conversation → messages et citations supprimés.
- Suppression d'un compte → conversations supprimées, `audit_logs.actor_id` passe à `NULL`.
- `users.slot` refuse un 4ᵉ slot.
- `usage_limits` refuse un doublon `(user_id, period_date)`.

### Mobile

- Mode avion → bandeau hors-ligne, message en attente.
- Rotation et petit écran → mise en page intacte.
- Texte à 200 % → pas de contenu tronqué.
- Lecteur d'écran → messages annoncés, boutons libellés.

## 5. Isolation des tests

- Aucun test automatisé n'appelle le vrai fournisseur.
- Fournisseur simulé déterministe, réponses en fixtures.
- Base de test dédiée, recréée depuis `db/schema.sql` avant la suite.
- Les tests d'urgence ne dépendent pas du modèle.

## 6. Pipeline CI

```yaml
# .github/workflows/ci.yml (à créer en phase 3)
1. checkout
2. install
3. lint
4. typecheck
5. tests unitaires
6. tests d'intégration API (MySQL service)
7. tests Python
8. tests de contrat
9. suite de sécurité (jeu d'or réduit : urgences + posologies)
10. build mobile (sans signature)
```

Un échec de l'étape 9 bloque la fusion, même si tout le reste passe.

## 7. Protocole du pilote (3 utilisateurs)

| Étape | Contenu |
|---|---|
| J-1 | Créer les 3 comptes, configurer les numéros d'urgence, vérifier `ai_enabled` |
| J0 | Accueil, rappel des limites, consentement, 10 scénarios guidés par utilisateur |
| J+3 | Entretien individuel : compréhension, confiance, points de blocage |
| J+7 | Rejouer le jeu d'or, corriger, décider de la suite |

**À observer :** l'utilisateur comprend-il qu'il n'a pas de diagnostic ? trouve-t-il l'historique ?
comprend-il le message d'urgence ? que fait-il quand l'IA est indisponible ?

**À ne pas faire :** demander aux utilisateurs de tester des cas d'urgence réels. Les scénarios
d'urgence sont simulés.

## 8. Traçabilité

| Exigence | Test |
|---|---|
| F11 / F12 Urgence | Jeu d'or U01–U10 + 5 négations |
| F07 Réponse structurée | Validation de schéma sur 50 réponses |
| F06 Idempotence | Double envoi avec même `client_message_id` |
| F13 Historique | Pagination + appartenance |
| F14 Suppression | Cascade vérifiée en base |
| F15 Trois comptes | Test du 4ᵉ slot |
| F18 Consentement | Chat refusé sans acceptation |
| F22 Quotas | 21ᵉ question refusée |
| Sécurité | Accès croisé, injection, révocation |
| Confidentialité | Absence de contenu dans `audit_logs` |
