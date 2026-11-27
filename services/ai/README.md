# Service IA — MediAssist

FastAPI. Reçoit les requêtes internes d'Express, construit le contexte, appelle le fournisseur,
applique le contrôle de sortie et renvoie une réponse structurée.

**Ce service ne doit jamais être exposé publiquement.** Il exige `X-Internal-Token` et tourne sur
le réseau privé.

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

## Structure

```
app/
├── main.py          application FastAPI
├── config.py        variables d'environnement validées
├── routes/          routes internes (/health, puis /internal/v1/answer)
├── services/        retrieval, prompt, fournisseur, sécurité
├── schemas/         schémas Pydantic
└── knowledge/       accès au corpus validé
```

Le contrat Express → Python est décrit dans `docs/03-architecture.md`.
