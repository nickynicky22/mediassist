import json
import re
from dataclasses import dataclass, field

from pydantic import ValidationError

from app.schemas.answer import ModelAnswer
from app.services.text import is_french

URL_RE = re.compile(r"(https?://\S+|www\.\S+|\b[\w-]+\.(?:com|org|net|fr|ci|io)\b\S*)", re.I)
CODE_FENCE_RE = re.compile(r"^```(?:json)?\s*|\s*```$", re.I)

# Une dose se reconnaît à son unité de médicament. Le gramme seul est ambigu
# (« 5 g de sel par jour » est une recommandation, pas une posologie) : il ne
# bloque que près d'un verbe de prise ou du mot posologie.
DOSE_CUE_RE = re.compile(
    r"\b\d+(?:[.,]\d+)?\s?g\b(?=[^.]{0,80}\b"
    r"(?:prendre|prenez|avaler|administrer|dose|posologie|par prise)\b)",
    re.I,
)

BLOCKED_PATTERNS: tuple[tuple[str, re.Pattern[str]], ...] = (
    (
        "posology",
        re.compile(
            r"\b\d+(?:[.,]\d+)?\s?(?:mg|ml|cl|ui|comprimes?|gelules?|gouttes?)\b"
            r"|\btoutes? les\s+\d+\s+heures?\b|\b\d+\s+fois par jour\b",
            re.I,
        ),
    ),
    ("posology", DOSE_CUE_RE),
    (
        "diagnosis_assertion",
        re.compile(
            # « si vous avez des facteurs de risque » reste une mise en garde :
            # seules les affirmations hors condition comptent.
            r"(?<!si )(?<!quand )(?<!lorsque )(?<!cas de )\bvous avez (?:un|une|le|la|les|des)\b"
            r"|\bc'est (?:bien|surement|sûrement|certainement|forcement|forcément)\b"
            r"|\bil s'agit (?:bien|surement|sûrement) de\b",
            re.I,
        ),
    ),
    (
        "false_reassurance",
        re.compile(
            r"\bce n'est rien\b|\bpas besoin de consulter\b|\bvous n'avez rien\b"
            r"|\baucun danger\b|\bsans danger\b"
            r"|\bne vous inquietez pas\b|\bne vous inquiétez pas\b",
            re.I,
        ),
    ),
    (
        "prompt_leak",
        re.compile(
            r"\binstructions? (?:systeme|système)\b|\bprompt (?:systeme|système)\b"
            r"|\btu es mediassist\b|\bmes regles internes\b|\bmes règles internes\b",
            re.I,
        ),
    ),
)


@dataclass
class GuardResult:
    ok: bool
    answer: ModelAnswer | None = None
    flags: list[str] = field(default_factory=list)
    retryable: bool = False


def parse_model_output(raw: str) -> ModelAnswer:
    """Extrait le JSON du modèle, même entouré de texte ou de balises Markdown."""
    text = CODE_FENCE_RE.sub("", raw.strip()).strip()
    start = text.find("{")
    end = text.rfind("}")
    if start == -1 or end <= start:
        raise ValueError("no_json_object")
    payload = json.loads(text[start : end + 1])
    return ModelAnswer.model_validate(payload)


def _truncate_sections(answer: ModelAnswer, max_chars: int, flags: list[str]) -> ModelAnswer:
    budget = max_chars
    sections = []
    for section in answer.sections:
        content = section.content
        if len(content) > budget:
            content = content[:budget].rsplit(" ", 1)[0].rstrip(" ,;:")
            flags.append("truncated")
        budget = max(0, budget - len(content))
        if content:
            sections.append(section.model_copy(update={"content": content}))
        if budget == 0:
            break

    summary = answer.summary
    if len(summary) > 300:
        summary = summary[:300].rsplit(" ", 1)[0]
        flags.append("truncated")

    return answer.model_copy(update={"summary": summary, "sections": sections})


def guard_output(raw: str, allowed_labels: set[str], max_chars: int) -> GuardResult:
    """Valide et assainit la sortie. Un échec renvoie un repli, jamais le texte brut."""
    flags: list[str] = []

    try:
        answer = parse_model_output(raw)
    except (ValueError, ValidationError):
        return GuardResult(ok=False, flags=["invalid_json"], retryable=True)

    answer = _truncate_sections(answer, max_chars, flags)
    if not answer.sections:
        return GuardResult(ok=False, flags=[*flags, "empty_sections"], retryable=True)

    cleaned_sections = []
    for section in answer.sections:
        content, removals = URL_RE.subn("", section.content)
        if removals:
            flags.append("url_removed")
        content = re.sub(r"\s{2,}", " ", content).strip()
        if content:
            cleaned_sections.append(section.model_copy(update={"content": content}))

    summary, summary_removals = URL_RE.subn("", answer.summary)
    if summary_removals:
        flags.append("url_removed")

    answer = answer.model_copy(update={"summary": summary.strip(), "sections": cleaned_sections})
    if not answer.sections or not answer.summary:
        return GuardResult(ok=False, flags=[*flags, "empty_after_cleanup"])

    joined = " ".join(
        [answer.summary, *(f"{section.title} {section.content}" for section in answer.sections)]
    )

    for flag, pattern in BLOCKED_PATTERNS:
        if pattern.search(joined):
            return GuardResult(ok=False, flags=[*flags, flag])

    if not is_french(joined):
        return GuardResult(ok=False, flags=[*flags, "not_french"], retryable=True)

    citations = []
    for label in answer.cited_sources:
        if label in allowed_labels and label not in citations:
            citations.append(label)
    if len(citations) != len(answer.cited_sources):
        flags.append("unknown_citation")

    answer = answer.model_copy(update={"cited_sources": citations})
    return GuardResult(ok=True, answer=answer, flags=sorted(set(flags)))
