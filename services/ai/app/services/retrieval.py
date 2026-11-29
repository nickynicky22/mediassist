import json
import logging
import math
from dataclasses import dataclass, field
from pathlib import Path

from app.services.text import stems

logger = logging.getLogger(__name__)

CHUNK_WORDS = 350
CHUNK_OVERLAP = 60
MAX_CHUNK_CHARS = 4000
# Part du score qu'un titre peut apporter. Volontairement faible : un titre
# oriente le classement, il ne suffit jamais à faire passer le seuil à lui seul.
TITLE_BOOST = 0.15


@dataclass(frozen=True)
class CorpusDocument:
    source_id: int
    title: str
    publisher: str
    url: str
    sections: list[tuple[str, str]] = field(default_factory=list)


@dataclass(frozen=True)
class Passage:
    source_id: int
    title: str
    publisher: str
    text: str
    score: float
    citation_label: str = "S1"


def _chunk(text: str) -> list[str]:
    words = text.split()
    if not words:
        return []

    chunks: list[str] = []
    step = CHUNK_WORDS - CHUNK_OVERLAP
    for start in range(0, len(words), step):
        chunk = " ".join(words[start : start + CHUNK_WORDS]).strip()
        if chunk:
            chunks.append(chunk[:MAX_CHUNK_CHARS])
        if start + CHUNK_WORDS >= len(words):
            break
    return chunks


def _read_document(path: Path) -> CorpusDocument | None:
    try:
        payload = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as error:
        logger.warning("corpus_ignored file=%s reason=%s", path.name, type(error).__name__)
        return None

    if not isinstance(payload, dict):
        logger.warning("corpus_ignored file=%s reason=not_an_object", path.name)
        return None

    if payload.get("validation_status") != "approved":
        return None
    if str(payload.get("language", "fr")).lower() != "fr":
        return None

    try:
        source_id = int(payload["source_id"])
    except (KeyError, TypeError, ValueError):
        logger.warning("corpus_ignored file=%s reason=invalid_source_id", path.name)
        return None

    title = str(payload.get("title") or "").strip()
    publisher = str(payload.get("publisher") or "").strip()
    url = str(payload.get("url") or "").strip()
    if not title or not publisher or not url:
        logger.warning("corpus_ignored file=%s reason=missing_metadata", path.name)
        return None

    sections: list[tuple[str, str]] = []
    raw_sections = payload.get("sections")
    if isinstance(raw_sections, list):
        for section in raw_sections:
            if not isinstance(section, dict):
                continue
            text = section.get("text")
            if isinstance(text, str) and text.strip():
                heading = section.get("heading")
                sections.append((heading if isinstance(heading, str) else "", text))

    if isinstance(payload.get("text"), str) and payload["text"].strip():
        sections.append(("", payload["text"]))

    if not sections:
        logger.warning("corpus_ignored file=%s reason=empty_text", path.name)
        return None

    return CorpusDocument(
        source_id=source_id,
        title=title,
        publisher=publisher,
        url=url,
        sections=sections,
    )


def load_documents(directory: Path) -> list[CorpusDocument]:
    """Charge uniquement les documents `approved`, en français."""
    if not directory.is_dir():
        return []

    documents: list[CorpusDocument] = []
    for path in sorted(directory.glob("*.json")):
        if path.name.startswith("_"):
            continue
        document = _read_document(path)
        if document is not None:
            documents.append(document)
    return documents


def retrieve(query: str, top_k: int, min_score: float, directory: Path) -> list[Passage]:
    """Couverture des termes de la question, pondérée par l'IDF.

    - Le dénominateur couvre **tous** les termes utiles de la question, y
      compris ceux absents du corpus : une question hors sujet ne peut pas
      obtenir un score parfait grâce à un seul mot générique.
    - Le titre et le titre de section apportent un bonus plafonné
      (`TITLE_BOOST`), insuffisant pour franchir le seuil à eux seuls.
    - Une seule source par réponse : les passages sont dédupliqués après
      classement, en gardant le meilleur passage de chaque fiche.
    """
    query_terms = list(dict.fromkeys(stems(query)))
    if not query_terms or top_k <= 0:
        return []

    chunks: list[tuple[CorpusDocument, str, set[str], set[str]]] = []
    for document in load_documents(directory):
        title_stems = stems(document.title)
        for heading, text in document.sections:
            heading_stems = stems(heading)
            for chunk in _chunk(text):
                chunks.append(
                    (document, chunk, stems(chunk) | heading_stems, title_stems | heading_stems)
                )

    if not chunks:
        return []

    document_frequency: dict[str, int] = {}
    for _, _, content_stems, _ in chunks:
        for term in content_stems:
            document_frequency[term] = document_frequency.get(term, 0) + 1

    if not any(document_frequency.get(term, 0) > 0 for term in query_terms):
        return []

    total = len(chunks)
    weights = {
        term: math.log((total + 1) / (document_frequency.get(term, 0) + 0.5))
        for term in query_terms
    }
    total_weight = sum(weights.values()) or 1.0

    candidates: list[tuple[float, float, CorpusDocument, str]] = []
    for document, chunk, content_stems, title_stems in chunks:
        content_hits = sum(weight for term, weight in weights.items() if term in content_stems)
        title_hits = sum(weight for term, weight in weights.items() if term in title_stems)
        content_coverage = content_hits / total_weight
        title_coverage = title_hits / total_weight
        score = round(min(1.0, content_coverage + TITLE_BOOST * title_coverage), 4)
        if score < min_score:
            continue
        candidates.append((score, round(title_coverage, 4), document, chunk))

    candidates.sort(key=lambda item: (-item[0], -item[1], item[2].source_id))

    selected: list[tuple[float, CorpusDocument, str]] = []
    used_sources: set[int] = set()
    for score, _, document, chunk in candidates:
        if document.source_id in used_sources:
            continue
        used_sources.add(document.source_id)
        selected.append((score, document, chunk))
        if len(selected) == top_k:
            break

    return [
        Passage(
            source_id=document.source_id,
            title=document.title,
            publisher=document.publisher,
            text=chunk,
            score=score,
            citation_label=f"S{index}",
        )
        for index, (score, document, chunk) in enumerate(selected, start=1)
    ]
