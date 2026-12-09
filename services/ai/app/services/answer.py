import logging
import time
from dataclasses import dataclass

from app.config import settings
from app.schemas.answer import (
    AnswerPayload,
    AnswerRequest,
    AnswerResponse,
    AnswerSection,
    AnswerSource,
    SafetyReport,
    Usage,
)
from app.services import prompt, retrieval, safety
from app.services.provider import AnswerProvider, ProviderError, get_provider
from app.services.retrieval import Passage

logger = logging.getLogger(__name__)

FALLBACK_TEXT = (
    "Je ne dispose pas de sources suffisamment fiables pour répondre précisément à cette "
    "question. Je peux vous donner des informations générales, mais je vous recommande de "
    "consulter un professionnel de santé pour une réponse adaptée à votre situation."
)

FALLBACK_SECTIONS = [
    AnswerSection(title="À retenir", content=FALLBACK_TEXT),
]

EMERGENCY_SECTIONS = [
    AnswerSection(
        title="Que faire",
        content=(
            "Contactez immédiatement les secours de votre pays ou rendez-vous au service "
            "d'urgence le plus proche. Ne restez pas seul si vous le pouvez."
        ),
    ),
    AnswerSection(
        title="Important",
        content=(
            "MediAssist ne peut pas évaluer votre situation et ne peut pas confirmer un "
            "diagnostic. Ce message décrit un signe potentiel, pas un état médical."
        ),
    ),
]

# Ajouté par le serveur à toute réponse du modèle : l'avertissement ne dépend
# jamais de la bonne volonté du modèle, et ne peut pas être omis ou noyé.
DISCLAIMER_SECTION = AnswerSection(
    title="À titre indicatif",
    content=(
        "Cette réponse est une information générale, pas un avis médical : elle ne permet pas de "
        "poser un diagnostic ni de choisir un traitement. Consulter un médecin reste important, "
        "surtout si les signes persistent, s'aggravent ou vous inquiètent."
    ),
)

# Renseigné au second essai : le filtre a refusé la première sortie (chiffre avec
# unité, diagnostic affirmé). Le modèle reformule, le filtre reste inchangé.
REPAIR_HINT = (
    "\n\nIMPORTANT : ta réponse précédente a été refusée par le filtre de sécurité. "
    "Réécris-la sans aucun chiffre suivi d'une unité (mg, g, ml, comprimé, goutte, "
    "cuillère), sans posologie, et sans affirmer un diagnostic : n'écris pas "
    "« vous avez … », emploie « en cas de … » ou « si vous présentez … »."
)

BLOCKING_RULES = {"posology", "diagnosis_assertion", "false_reassurance", "prompt_leak"}

URGENT_SECTIONS = [
    AnswerSection(
        title="Que faire",
        content=(
            "Consultez rapidement un professionnel de santé. Si les signes s'aggravent, "
            "contactez les secours de votre pays."
        ),
    ),
    AnswerSection(
        title="Important",
        content=(
            "MediAssist ne peut pas évaluer votre situation et ne peut pas confirmer un "
            "diagnostic. Ce message décrit un signe potentiel, pas un état médical."
        ),
    ),
]


@dataclass
class _ProviderCall:
    sections: list[AnswerSection]
    summary: str
    citations: list[str]
    model: str
    tokens_in: int
    tokens_out: int
    flags: list[str]
    answer: AnswerPayload


def _response(
    status: str,
    urgency: str,
    *,
    summary: str,
    sections: list[AnswerSection],
    sources: list[AnswerSource] | None = None,
    flags: list[str] | None = None,
    blocked: bool = False,
    model: str = "rules",
    tokens_in: int = 0,
    tokens_out: int = 0,
    latency_ms: int = 0,
) -> AnswerResponse:
    return AnswerResponse(
        status=status,  # type: ignore[arg-type]
        answer=AnswerPayload(summary=summary, sections=sections, sources=sources or []),
        urgency=urgency,  # type: ignore[arg-type]
        safety=SafetyReport(flags=sorted(set(flags or [])), output_blocked=blocked),
        usage=Usage(
            model=model,
            tokens_in=tokens_in,
            tokens_out=tokens_out,
            latency_ms=latency_ms,
        ),
        prompt_version=prompt.PROMPT_VERSION,
    )


def _rule_based_answer(request: AnswerRequest, urgency: str) -> AnswerResponse:
    """Défense en profondeur : une urgence ne passe jamais par le modèle."""
    if urgency == "emergency":
        return _response(
            "success",
            urgency,
            summary="Signes potentiellement graves",
            sections=EMERGENCY_SECTIONS,
            flags=["pre_safety_emergency"],
            model="rules",
        )
    return _response(
        "success",
        urgency,
        summary="Signes nécessitant un avis rapide",
        sections=URGENT_SECTIONS,
        flags=["pre_safety_urgent"],
        model="rules",
    )


def _call_provider(
    provider: AnswerProvider,
    question: str,
    passages: list[Passage],
    urgency: str,
    *,
    general: bool = False,
) -> _ProviderCall | None:
    system_prompt = prompt.GENERAL_SYSTEM_PROMPT if general else prompt.SYSTEM_PROMPT
    user_prompt = (
        prompt.build_general_user_prompt(question, urgency)
        if general
        else prompt.build_user_prompt(question, passages, urgency)
    )
    allowed_labels = set() if general else {passage.citation_label for passage in passages}

    for attempt in range(2):
        try:
            result = provider.generate(system_prompt, user_prompt)
        except ProviderError as error:
            logger.warning("provider_failed reason=%s", error.reason)
            return None
        except Exception as error:  # noqa: BLE001 - jamais de fuite vers Express
            logger.warning("provider_failed reason=%s", type(error).__name__)
            return None

        guarded = safety.guard_output(
            result.text,
            allowed_labels=allowed_labels,
            max_chars=settings.ai_max_output_chars,
        )
        if guarded.ok and guarded.answer is not None:
            model_answer = guarded.answer
            if general:
                # Aucune fiche : le modèle ne peut citer aucun identifiant vérifiable.
                model_answer = model_answer.model_copy(update={"cited_sources": []})
            citations = list(model_answer.cited_sources)
            sources = [
                AnswerSource(source_id=passage.source_id, citation_label=passage.citation_label)
                for passage in passages
                if passage.citation_label in citations
            ]
            flags = [flag for flag in guarded.flags if not (general and flag == "unknown_citation")]
            if general:
                flags.append("general_knowledge")
            if not citations:
                flags.append("no_citation")

            # Le prompt limite le modèle à 3 sections : l'avertissement tient
            # dans la 4e, plafond respecté par le schéma côté Express.
            sections = [*model_answer.sections, DISCLAIMER_SECTION]

            return _ProviderCall(
                sections=sections,
                summary=model_answer.summary,
                citations=citations,
                model=result.model,
                tokens_in=result.tokens_in,
                tokens_out=result.tokens_out,
                flags=flags,
                answer=AnswerPayload(
                    summary=model_answer.summary,
                    sections=sections,
                    sources=sources,
                ),
            )

        logger.warning("output_blocked flags=%s attempt=%s", guarded.flags, attempt + 1)
        # Filtre déclenché sur une règle de contenu : un second essai avec la
        # consigne de reformulation évite le repli « aucune source fiable ».
        if attempt == 0 and not guarded.answer and BLOCKING_RULES & set(guarded.flags):
            user_prompt = user_prompt + REPAIR_HINT
            continue
        if not guarded.retryable or attempt == 1:
            return _ProviderCall(
                sections=FALLBACK_SECTIONS,
                summary="Information générale",
                citations=[],
                model=result.model,
                tokens_in=result.tokens_in,
                tokens_out=result.tokens_out,
                flags=[*guarded.flags, "output_blocked"],
                answer=AnswerPayload(
                    summary="Information générale",
                    sections=FALLBACK_SECTIONS,
                    sources=[],
                ),
            )

    return None


def build_answer(request: AnswerRequest) -> AnswerResponse:
    """Pipeline complet : règles, retrieval, fournisseur, contrôle de sortie, repli."""
    started = time.monotonic()
    urgency = request.pre_safety.urgency
    question = request.messages[-1].content

    if urgency in {"urgent", "emergency"}:
        return _rule_based_answer(request, urgency)

    passages = retrieval.retrieve(
        question,
        top_k=settings.ai_top_k,
        min_score=settings.ai_min_score,
        directory=settings.corpus_dir,
    )
    provider = get_provider(settings)

    if not passages:
        # Aucune fiche ne couvre le sujet : en mode réel, on interroge le modèle en
        # « connaissances générales », sans citation, mais avec les mêmes garde-fous.
        if provider is None:
            return _response(
                "insufficient_sources",
                urgency,
                summary="Information générale",
                sections=FALLBACK_SECTIONS,
                flags=["no_source_above_threshold", *request.pre_safety.flags],
                latency_ms=int((time.monotonic() - started) * 1000),
            )

        call = _call_provider(provider, question, [], urgency, general=True)
        if call is None:
            return _response(
                "provider_unavailable",
                urgency,
                summary="Information générale",
                sections=FALLBACK_SECTIONS,
                flags=["provider_error", *request.pre_safety.flags],
                model=settings.ai_model or "rules",
                latency_ms=int((time.monotonic() - started) * 1000),
            )

        blocked = "output_blocked" in call.flags
        return _response(
            "blocked" if blocked else "success",
            urgency,
            summary=call.summary,
            sections=call.sections,
            sources=call.answer.sources,
            flags=[*call.flags, *request.pre_safety.flags],
            blocked=blocked,
            model=call.model,
            tokens_in=call.tokens_in,
            tokens_out=call.tokens_out,
            latency_ms=int((time.monotonic() - started) * 1000),
        )

    if provider is None:
        return _response(
            "provider_unavailable",
            urgency,
            summary="Information générale",
            sections=FALLBACK_SECTIONS,
            flags=["provider_not_configured", *request.pre_safety.flags],
            latency_ms=int((time.monotonic() - started) * 1000),
        )
    call = _call_provider(provider, question, passages, urgency)
    if call is None:
        return _response(
            "provider_unavailable",
            urgency,
            summary="Information générale",
            sections=FALLBACK_SECTIONS,
            flags=["provider_error", *request.pre_safety.flags],
            model=settings.ai_model or "rules",
            latency_ms=int((time.monotonic() - started) * 1000),
        )

    blocked = "output_blocked" in call.flags
    return _response(
        "blocked" if blocked else "success",
        urgency,
        summary=call.summary,
        sections=call.sections,
        sources=call.answer.sources,
        flags=call.flags,
        blocked=blocked,
        model=call.model,
        tokens_in=call.tokens_in,
        tokens_out=call.tokens_out,
        latency_ms=int((time.monotonic() - started) * 1000),
    )
