# 04 — Modèle de données

## 1. Principes

- MySQL 8, moteur InnoDB, `utf8mb4`, collation `utf8mb4_0900_ai_ci`.
- Clés primaires `BIGINT UNSIGNED` auto-incrémentées.
- Dates en UTC (`DATETIME`), jamais de timestamp local.
- Suppression **physique en cascade** pour les données médicales : c'est la seule politique
  défendable quand un utilisateur demande la suppression de ses conversations.
- Les logs techniques ne contiennent **jamais** le contenu des messages.
- Les 16 tables sont créées par `db/schema.sql` ; ce document explique les règles.

## 2. Relations

```mermaid
erDiagram
  USERS ||--o{ CONVERSATIONS : "possède"
  USERS ||--o{ REFRESH_TOKENS : "détient"
  USERS ||--o{ PASSWORD_RESET_TOKENS : "demande"
  USERS ||--o{ CONSENTS : "accepte"
  USERS ||--o{ FEEDBACK : "donne"
  USERS ||--o{ USAGE_LIMITS : "consomme"
  USERS ||--o{ EMERGENCY_EVENTS : "déclenche"
  USERS ||--o{ INVITATIONS : "crée"
  USERS ||--o{ AUDIT_LOGS : "agit"

  CONVERSATIONS ||--o{ MESSAGES : "contient"
  MESSAGES ||--o{ MESSAGE_SOURCES : "cite"
  SOURCES ||--o{ MESSAGE_SOURCES : "est citée"
  MESSAGES ||--o{ FEEDBACK : "reçoit"
```

## 3. Tables

### `users`
Comptes. `slot` (1 à 3) garantit la limite du pilote au niveau base : `UNIQUE` + `CHECK`.
`status` : `active`, `suspended`, `deleted`. `failed_attempts` et `locked_until` portent
l'anti-force brute côté compte.

### `refresh_tokens`
Indispensable à une vraie déconnexion : un JWT seul ne se révoque pas. On stocke le **hash** du
jeton, jamais le jeton. `revoked_at` permet la révocation immédiate.

### `password_reset_tokens`
Jeton à usage unique, hashé, expiration 30 minutes. Utilisé seulement si D5 est tranchée en faveur
d'un service d'email.

### `invitations`
Inscription fermée (D4). Code hashé, à usage unique, expiration 7 jours. `created_by` trace
l'administrateur.

### `consents`
Preuve d'acceptation de l'avertissement médical, de la politique de confidentialité et des conditions
d'utilisation. Un enregistrement par document **et par version** : une nouvelle version de la
politique impose une nouvelle acceptation.

### `conversations`
Une conversation appartient à un seul utilisateur. `title` est généré localement (troncature du
premier message, 60 caractères) : on n'envoie pas une requête IA supplémentaire pour le titre.

### `messages`
Le cœur du système. Champs techniques : `request_id`, `client_message_id` (idempotence),
`prompt_version`, `model`, `tokens_in/out`, `latency_ms`, `status`, `urgency`, `safety_flags`.

- `role` : `user`, `assistant`, `system`.
- `status` : `ok`, `error`, `blocked` (contrôle de sortie refusé).
- `urgency` : `none`, `information`, `consultation`, `urgent`, `emergency` — **calculée par les
  règles**, recopiée ici pour l'audit.
- `content` : `MEDIUMTEXT` (réponse structurée = plusieurs Ko).

### `sources`
Documents du corpus. `validation_status` : `draft`, `reviewed`, `approved`, `retired`. Un document
`draft` ne doit jamais être utilisé par le retrieval. `checksum` détecte les modifications non
validées.

### `message_sources`
Jointure message ↔ source avec `citation_label` (`S1`, `S2`…). Contrainte unique sur
`(message_id, source_id)` et sur `(message_id, citation_label)`.

### `feedback`
Un avis par message et par utilisateur (`UNIQUE (user_id, message_id)`). `rating` :
`helpful` / `not_helpful`.

### `usage_limits`
Compteur quotidien : `UNIQUE (user_id, period_date)`. C'est cette contrainte qui empêche les
doublons de compteur en cas de requêtes simultanées.

### `emergency_events`
Trace qu'une alerte a été affichée : niveau, règles déclenchées. **Aucun texte de conversation.**
Sert à vérifier que le mécanisme fonctionne et à l'améliorer.

### `audit_logs`
Actions techniques : `actor_id` nullable (action système), `action`, `resource_type`, `resource_id`,
`ip_hash`. Interdiction absolue d'y stocker un message, un email ou un token.

### `app_config`
Configuration sans redéploiement : `ai_enabled`, `ai_model`, `ai_temperature`,
`daily_question_quota`, `max_users`, `emergency_numbers`, `prompt_version`.

## 4. Contraintes et index

| Table | Contrainte | Raison |
|---|---|---|
| `users` | `UNIQUE(email)` | Un compte par email |
| `users` | `UNIQUE(slot)` + `CHECK(slot BETWEEN 1 AND 3)` | Limite mécanique à 3 comptes |
| `messages` | `UNIQUE(conversation_id, client_message_id)` | Idempotence des envois |
| `usage_limits` | `UNIQUE(user_id, period_date)` | Un seul compteur par jour |
| `feedback` | `UNIQUE(user_id, message_id)` | Un avis par message |
| `message_sources` | `UNIQUE(message_id, source_id)` | Pas de citation en double |
| `consents` | `UNIQUE(user_id, document_type, document_version)` | Une acceptation par version |

**Index de lecture :**

- `conversations(user_id, updated_at DESC)` → liste d'historique.
- `messages(conversation_id, created_at)` → ouverture d'une conversation.
- `messages(request_id)` → corrélation avec les logs.
- `usage_limits(user_id, period_date)` → vérification du quota.
- `audit_logs(created_at)` et `audit_logs(actor_id, created_at)` → investigation.
- `sources(category, validation_status)` → retrieval.

## 5. Règles d'accès

1. Toute requête sur `conversations` et `messages` filtre par `user_id` **côté serveur**, jamais par
   un identifiant fourni par le client.
2. `GET /chat/:id` renvoie `404` (et non `403`) si la conversation appartient à quelqu'un d'autre :
   on ne révèle pas son existence.
3. L'administrateur n'a pas de chemin de lecture du contenu médical. Un accès exceptionnel passe par
   une procédure documentée et laisse une trace dans `audit_logs`.
4. Le service Python ne reçoit que les messages nécessaires (8 à 10 derniers), sans email ni nom.

## 6. Conservation

| Donnée | Durée | Mécanisme |
|---|---|---|
| Messages et conversations | Jusqu'à suppression par l'utilisateur | `ON DELETE CASCADE` |
| Compte supprimé | Purge immédiate, sauvegardes ≤ 30 jours | Job de purge + rotation |
| `refresh_tokens` | 30 jours, ou révocation | Purge des expirés |
| `password_reset_tokens` | 30 minutes | Purge des expirés |
| `invitations` | 7 jours | Purge des expirées |
| `audit_logs` | 90 jours | Purge planifiée |
| `emergency_events` | 90 jours | Purge planifiée |
| Sauvegardes | 30 jours, chiffrées | Rotation + test de restauration |

## 7. Volumétrie estimée (pilote)

| Table | Volume à 3 mois |
|---|---|
| `users` | 3 |
| `conversations` | ~300 |
| `messages` | ~3 000 |
| `usage_limits` | ~270 |
| `audit_logs` | ~10 000 |

Aucune optimisation prématurée n'est nécessaire à cette échelle. Les index ci-dessus suffisent
largement.
