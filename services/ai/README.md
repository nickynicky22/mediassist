# Service IA — MediAssist

FastAPI. Reçoit les requêtes internes d'Express, fait le retrieval documentaire, construit le prompt,
appelle le fournisseur configurable, applique le contrôle de sortie et renvoie une réponse structurée.

**Ce service ne doit jamais être exposé publiquement.** Il exige `X-Internal-Token` sur
`/internal/v1/answer` et tourne sur le réseau privé.

## Installation

```bash
cd services/ai
python -m venv .venv
source .venv/Scripts/activate   # Windows Git Bash
pip install -e ".[dev]"
```

## Commandes

| Commande | Rôle |
|---|---|
| `uvicorn app.main:app --reload --port 8000` | Développement |
| `pytest` | Tests |
| `ruff check .` | Lint |
| `ruff format --check .` | Formatage |

## Endpoint interne

```http
POST /internal/v1/answer
X-Internal-Token: <secret partagé avec Express>
Content-Type: application/json
```

Le contrat est décrit dans `docs/03-architecture.md`. Réponse : `status` (`success`,
`insufficient_sources`, `blocked`, `provider_unavailable`), sections, `sources` vérifiables,
`urgency`, `safety` et `usage`. Le service renvoie `200` avec un repli plutôt qu'une erreur technique :
Express peut toujours afficher un message prudent.

## Pipeline

1. **Urgence** : `urgent` ou `emergency` court-circuite le modèle et renvoie un message figé.
2. **Retrieval** : corpus local, uniquement les documents `approved` en français, scoring lexical
   (couverture pondérée par l'IDF), top-k 5, seuil `AI_MIN_SCORE`. Aucun passage → repli
   `insufficient_sources`, sans appel fournisseur.
3. **Prompt** : version `1.0.0` de `ai/prompt-systeme.md`, sources numérotées `[S1]`…`[S5]`,
   question délimitée par `<question_utilisateur>`.
4. **Fournisseur** : adaptateur `openai_compatible` (toute API `/chat/completions`), timeout,
   un réessai sur 429/5xx/timeout. Sans clé ou modèle → `provider_unavailable`.
5. **Contrôle de sortie** : JSON et schéma stricts, longueur, suppression des URL, blocage des
   posologies, diagnostics affirmés, fausses rassurances et fuites de prompt, citations limitées aux
   sources fournies, vérification de la langue. Sortie bloquée → `blocked` et message de repli.
6. **Jamais d'URL ni de source inventée** : seuls des `source_id` existants sont renvoyés.

## Structure

```
app/
├── main.py              application FastAPI
├── config.py            variables d'environnement validées
├── routes/              /health et /internal/v1/answer
├── services/            retrieval, prompt, fournisseur, sécurité, orchestration
├── schemas/             contrats Pydantic
└── knowledge/corpus/    corpus approuvé (vide par défaut, voir son README)
```

## Ce qui reste à fournir

- **La clé et le modèle du fournisseur** (D1) : `AI_PROVIDER=openai_compatible`,
  `AI_PROVIDER_API_KEY`, `AI_MODEL`. Sans eux, le service renvoie `provider_unavailable`.
- **Le corpus médical** : 20 à 40 documents JSON `approved`, relus par un professionnel de santé,
  avec des `source_id` correspondant à `sources.id` en base. Aucun contenu médical n'est livré ni
  inventé : le dossier `app/knowledge/corpus/` contient seulement son mode d'emploi.
- **La bascule Express** : `app_config.ai_mode = "real"` (API admin `PUT /admin/ai-config`).
  Par défaut, `simulated` conserve la réponse prudente locale.
