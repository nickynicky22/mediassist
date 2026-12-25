from fastapi import FastAPI

from app.config import settings
from app.routes.answer import router as answer_router
from app.routes.health import router as health_router

# En production et en staging, la documentation interactive et le schéma
# OpenAPI sont fermés : aucun détail d'implémentation ne doit être servi.
_public_docs = settings.app_env not in {"production", "staging"}

app = FastAPI(
    title="MediAssist AI",
    version="0.2.0",
    description=(
        "Service interne de MediAssist : retrieval documentaire, construction du prompt, "
        "appel du fournisseur et contrôle de sortie. Ne jamais exposer publiquement."
    ),
    docs_url="/docs" if _public_docs else None,
    redoc_url="/redoc" if _public_docs else None,
    openapi_url="/openapi.json" if _public_docs else None,
)

app.include_router(health_router)
app.include_router(answer_router)
