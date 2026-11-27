from fastapi import APIRouter

from app.config import settings

router = APIRouter(tags=["Sante"])


@router.get("/health")
async def health() -> dict[str, str]:
    """Vérification de disponibilité, appelée par Express en interne."""
    return {
        "status": "ok",
        "service": "mediassist-ai",
        "environment": settings.app_env,
    }
