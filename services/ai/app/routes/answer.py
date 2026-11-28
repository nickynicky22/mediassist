import logging
import secrets
from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException, status

from app.config import settings
from app.schemas.answer import AnswerRequest, AnswerResponse
from app.services.answer import build_answer

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/internal/v1", tags=["Interne"])


def require_internal_token(
    x_internal_token: Annotated[str | None, Header(alias="X-Internal-Token")] = None,
) -> None:
    """Refuse toute requête sans jeton interne identique à celui d'Express."""
    expected = settings.internal_service_token
    if not x_internal_token or not secrets.compare_digest(x_internal_token, expected):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Jeton interne invalide.",
        )


@router.post(
    "/answer",
    response_model=AnswerResponse,
    dependencies=[Depends(require_internal_token)],
    summary="Répondre à une question (usage interne)",
)
def answer(request: AnswerRequest) -> AnswerResponse:
    try:
        return build_answer(request)
    except Exception as error:  # noqa: BLE001 - repli sûr, aucune fuite technique
        logger.exception("answer_failed error=%s", type(error).__name__)
        return AnswerResponse(
            status="provider_unavailable",
            answer={
                "summary": "Information générale",
                "sections": [
                    {
                        "title": "À retenir",
                        "content": (
                            "Je ne peux pas répondre précisément pour le moment. Consultez un "
                            "professionnel de santé pour une réponse adaptée à votre situation."
                        ),
                    }
                ],
                "sources": [],
            },
            urgency=request.pre_safety.urgency,
            safety={"flags": ["internal_error"], "output_blocked": False},
            usage={"model": "rules", "tokens_in": 0, "tokens_out": 0, "latency_ms": 0},
            prompt_version=settings.prompt_version,
        )
