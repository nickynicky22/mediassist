# 03 — Architecture technique

## 1. Vue d'ensemble

```mermaid
flowchart LR
  RN["React Native<br/>chat · historique · profil"]
  API["Node.js / Express<br/>auth · permissions · quotas<br/>conversations · orchestration"]
  DB[("MySQL 8<br/>comptes · messages · sources")]
  PY["Python / FastAPI<br/>retrieval · prompt<br/>contrôle de sortie"]
  AI["Fournisseur IA<br/>API externe sous quota"]
  CORPUS[("Corpus médical<br/>20 à 40 documents")]

  RN -- "HTTPS + JWT" --> API
  API -- "SQL" --> DB
  API -- "HTTP interne + jeton" --> PY
  PY -- "requête" --> AI
  PY -- "lecture" --> CORPUS
  PY -- "réponse structurée" --> API
```

**Règle structurante :** le mobile ne parle qu'au backend. Il ne détient aucune clé, n'accède ni à
MySQL ni au fournisseur IA.

## 2. Responsabilités

| Composant | Responsabilités | Ne fait pas |
|---|---|---|
| React Native | Affichage, saisie, navigation, stockage sécurisé des jetons | Aucun appel direct à MySQL ou au fournisseur |
| Express | Authentification, autorisation, quotas, validation, persistance, assemblage de la réponse | Aucune génération de texte |
| MySQL | Comptes, conversations, messages, sources, quotas, consentements, logs | Aucune logique métier |
| Python | Retrieval, construction du prompt, appel fournisseur, parsing, contrôle de sortie | Aucun accès direct aux données utilisateur en base |
| Fournisseur IA | Génération de texte | Ne décide jamais de l'urgence, ne produit jamais de source |
| Corpus | Documents sélectionnés, datés, licenciés | Aucun document non relu |

## 3. Flux d'une question (corrigé)

```mermaid
flowchart TD
  Q["Question du patient"] --> AUTH{"Authentifié ?"}
  AUTH -- non --> E401["401"]
  AUTH -- oui --> OWN{"Conversation<br/>lui appartient ?"}
  OWN -- non --> E403["403"]
  OWN -- oui --> QUOTA{"Quota disponible ?"}
  QUOTA -- non --> E429["429 + Retry-After"]
  QUOTA -- oui --> VALID{"Format valide ?"}
  VALID -- non --> E422["422"]
  VALID -- oui --> SAFE["Pré-contrôle d'urgence<br/>(règles déterministes)"]
  SAFE --> URG{"urgent ou<br/>emergency ?"}
  URG -- oui --> FIXED["Message figé<br/>+ emergency_events"]
  FIXED --> STOP["STOP<br/>modèle non appelé"]
  URG -- non --> SAVE["Enregistrer la question<br/>(MySQL)"]
  SAVE --> PY["Service Python<br/>retrieval + prompt"]
  PY --> PROV["Fournisseur IA"]
  PROV --> ERR{"Erreur ou timeout ?"}
  ERR -- oui --> FALLBACK["503 + message de repli"]
  ERR -- non --> OUT["Contrôle de sortie"]
  OUT --> OUTOK{"Conforme ?"}
  OUTOK -- non --> FALLBACK
  OUTOK -- oui --> ASSEMBLE["Assembler : sources en base<br/>+ avertissement versionné<br/>+ urgency"]
  ASSEMBLE --> SAVE2["Enregistrer la réponse"]
  SAVE2 --> RESP["200 vers le mobile"]
```

Trois différences avec le schéma initial, toutes essentielles :

1. **La question est enregistrée avant l'appel IA.** Un timeout ne fait plus perdre la question.
2. **L'urgence est une bifurcation**, pas un nœud traversé. Le modèle n'est pas appelé.
3. **Les branches d'erreur existent** : 401, 403, 422, 429, 503.

## 4. Contrat interne Express → Python

```http
POST /internal/v1/answer
X-Internal-Token: <secret partagé>
Content-Type: application/json
```

```json
{
  "request_id": "8f3c1e0a-4b2f-4c7a-9a55-2f7c1d9b1e44",
  "user_pseudo_id": "u_7f3a9c",
  "locale": "fr",
  "messages": [
    { "role": "user", "content": "Quels sont les symptômes du paludisme ?" },
    { "role": "assistant", "content": "Le paludisme est..." }
  ],
  "pre_safety": {
    "flags": ["fievre_aigue"],
    "urgency": "consultation"
  }
}
```

**Réponse attendue :**

```json
{
  "status": "success",
  "answer": {
    "summary": "Information générale sur le paludisme",
    "sections": [
      { "title": "Explication", "content": "..." },
      { "title": "Symptômes possibles", "content": "..." },
      { "title": "Quand consulter", "content": "..." }
    ],
    "sources": [
      { "source_id": 12, "citation_label": "S1" }
    ]
  },
  "urgency": "consultation",
  "safety": { "flags": [], "output_blocked": false },
  "usage": {
    "model": "provider/model-name",
    "tokens_in": 3120,
    "tokens_out": 480,
    "latency_ms": 4210
  }
}
```

**Points de contrat :**

- `urgency` est **calculé par la couche de règles**, pas par le modèle. Le service Python renvoie la
  valeur reçue ou une valeur plus prudente, jamais moins prudente.
- `sources` ne contient que des `source_id` existants. Le serveur vérifie chaque identifiant en base
  avant de l'afficher ; un identifiant inconnu est ignoré et journalisé.
- Aucune URL, aucun HTML, aucun markdown complexe dans `sections[].content`.
- `user_pseudo_id` n'est pas l'identifiant réel : c'est un identifiant technique opaque, stable par
  utilisateur, sans lien avec l'email.

## 5. Budget de latence et résilience

| Étape | Budget |
|---|---|
| Validation + règles d'urgence | 50 ms |
| Appel du service Python | 50 ms |
| Retrieval | 300 ms |
| Fournisseur IA | 8 s (timeout 15 s) |
| Contrôle de sortie | 50 ms |
| Écriture MySQL | 50 ms |
| **Total** | **p95 < 12 s, plafond 20 s** |

| Situation | Comportement |
|---|---|
| Timeout fournisseur (> 15 s) | Abandon, `503`, message de repli, question conservée |
| 429 fournisseur | 1 réessai avec backoff (2 s), puis repli |
| 5xx fournisseur | 1 réessai, puis repli |
| 5 échecs consécutifs | Disjoncteur ouvert 60 s, `ai_enabled` effectivement suspendu |
| Mobile : pas de réponse en 20 s | Message explicite + bouton « Réessayer » |
| Double envoi | `client_message_id` unique → même réponse, pas de doublon |

**Idempotence.** Le mobile génère un `client_message_id` (UUID) à chaque envoi. Le backend le stocke
dans `messages` avec une contrainte unique `(conversation_id, client_message_id)`. Un réessai renvoie
le message déjà enregistré au lieu d'en créer un second.

## 6. Séquencement de construction

| Jalon | Contenu | Dépend de |
|---|---|---|
| M1 | Auth + base + `/chat` **simulé** (réponse fixe, pas d'IA) | D4, D5 |
| M2 | Mobile : onboarding, chat, historique, profil | M1 |
| M3 | Service Python + RAG sur 20 documents | D1, D2 |
| M4 | Fournisseur réel + contrôle de sortie + quotas | M3 |
| M5 | Pilote 3 utilisateurs + jeu d'or | M4, relecture médicale |

Le mobile peut être développé avant que le fournisseur IA soit choisi : c'est tout l'intérêt du
`/chat` simulé.

## 7. Environnements et configuration

| Environnement | Usage | Données |
|---|---|---|
| `local` | Développement | Base locale, fournisseur simulé par défaut |
| `staging` | Recette, jeu d'or | Base dédiée, 3 comptes de test |
| `production` | Pilote réel | Base réelle, sauvegardes |

**Configuration** (table `app_config`, modifiable sans redéploiement) :
`ai_enabled`, `ai_model`, `ai_temperature`, `daily_question_quota`, `max_users`,
`emergency_numbers`, `prompt_version`.

**Secrets** (variables d'environnement, jamais en base, jamais dans le mobile) :
`DATABASE_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `INTERNAL_SERVICE_TOKEN`, `AI_API_KEY`,
`MAIL_API_KEY`.

## 8. Accès aux données et migrations

- Une seule couche d'accès SQL côté Express (Knex ou Prisma — **à trancher**, proposé : Knex pour
  garder le DDL lisible et les migrations explicites).
- Migrations numérotées, jamais de modification manuelle d'une base existante.
- Requêtes paramétrées uniquement.
- Le service Python ne se connecte **pas** à MySQL : il reçoit ce dont il a besoin dans la requête et
  renvoie des identifiants de sources.

## 9. Topologie de déploiement

```
Internet
  └── HTTPS ──> Express (public)
                   ├── MySQL (réseau privé, port non exposé)
                   └── Python (réseau privé, jeton partagé, IP autorisées)
                          └── HTTPS ──> fournisseur IA
```

- MySQL et Python ne sont **jamais** exposés publiquement.
- Le service Python refuse toute requête sans `X-Internal-Token`.
- Les sauvegardes MySQL sont chiffrées et leur restauration est testée une fois avant le pilote.
