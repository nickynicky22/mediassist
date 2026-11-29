import json
import logging
import math
from dataclasses import dataclass, field
from pathlib import Path

from app.services.text import tokenize

logger = logging.getLogger(__name__)

CHUNK_WORDS = 350
CHUNK_OVERLAP = 60
MAX_CHUNK_CHARS = 4000
# Racine commune minimale : « deshydrate » et « deshydratation » se rejoignent.
PREFIX_LEN = 6


@dataclass(frozen=True)
class CorpusDocument:
    source_id: int
    title: str
    publisher: str
    url: str
    sections: list[str] = field(default_factory=list)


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

    texts: list[str] = []
    sections = payload.get("sections")
    if isinstance(sections, list):
        for section in sections:
            if isinstance(section, dict) and isinstance(section.get("text"), str):
                texts.append(section["text"])
    if isinstance(payload.get("text"), str):
        texts.append(payload["text"])

    if not any(text.strip() for text in texts):
        logger.warning("corpus_ignored file=%s reason=empty_text", path.name)
        return None

    return CorpusDocument(
        source_id=source_id,
        title=title,
        publisher=publisher,
        url=url,
        sections=[text for text in texts if text.strip()],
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


def _matches(term: str, tokens: set[str]) -> bool:
    """Correspondance exacte ou par racine, sans dépendance de racinisation."""
    if term in tokens:
        return True
    if len(term) < PREFIX_LEN:
        return False
    prefix = term[:PREFIX_LEN]
    return any(
        len(token) >= PREFIX_LEN and (token.startswith(prefix) or term in token) for token in tokens
    )


def retrieve(query: str, top_k: int, min_score: float, directory: Path) -> list[Passage]:
    """BM25 simplifié : couverture pondérée par l'IDF, sans dépendance externe."""
    query_terms = tokenize(query)
    if not query_terms:
        return []

    chunks: list[tuple[CorpusDocument, str, set[str]]] = []
    for document in load_documents(directory):
        # Le titre oriente le classement : une fiche consacrée au sujet doit
        # primer sur une fiche qui ne le mentionne qu'en passant.
        title_tokens = set(tokenize(document.title))
        for section in document.sections:
            for chunk in _chunk(section):
                chunks.append((document, chunk, set(tokenize(chunk)) | title_tokens))

    if not chunks:
        return []

    document_frequency: dict[str, int] = {}
    for _, _, tokens in chunks:
        for token in tokens:
            document_frequency[token] = document_frequency.get(token, 0) + 1

    total = len(chunks)
    weights = {
        term: math.log((total + 1) / (document_frequency.get(term, 0) + 0.5))
        for term in set(query_terms)
    }
    total_weight = sum(weights.values()) or 1.0

    ranked: list[Passage] = []
    for document, chunk, tokens in chunks:
        matched = sum(weight for term, weight in weights.items() if _matches(term, tokens))
        score = round(matched / total_weight, 4)
        if score >= min_score:
            ranked.append(
                Passage(
                    source_id=document.source_id,
                    title=document.title,
                    publisher=document.publisher,
                    text=chunk,
                    score=score,
                )
            )

    ranked.sort(key=lambda passage: (-passage.score, passage.source_id))

    # Une seule citation par source : diversifier les documents cités.
    selected: list[Passage] = []
    used_sources: set[int] = set()
    for passage in ranked:
        if passage.source_id in used_sources:
            continue
        used_sources.add(passage.source_id)
        selected.append(passage)
        if len(selected) == top_k:
            break

    return [
        Passage(
            source_id=passage.source_id,
            title=passage.title,
            publisher=passage.publisher,
            text=passage.text,
            score=passage.score,
            citation_label=f"S{index}",
        )
        for index, passage in enumerate(selected, start=1)
    ]
