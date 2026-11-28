from fastapi import FastAPI

from app.routes.answer import router as answer_router
from app.routes.health import router as health_router

app = FastAPI(
    title="MediAssist AI",
    version="0.2.0",
    description=(
        "Service interne de MediAssist : retrieval documentaire, construction du prompt, "
        "appel du fournisseur et contrôle de sortie. Ne jamais exposer publiquement."
    ),
)

app.include_router(health_router)
app.include_router(answer_router)
