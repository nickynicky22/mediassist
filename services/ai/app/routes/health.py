from fastapi import APIRouter

router = APIRouter(tags=["Sante"])


@router.get("/health")
async def health() -> dict[str, str]:
    """Vérification de disponibilité, appelée par Express en interne.

    Ne divulgue aucun détail de configuration (environnement, versions).
    """
    return {
        "status": "ok",
        "service": "mediassist-ai",
    }
