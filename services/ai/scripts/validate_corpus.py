#!/usr/bin/env python3
"""Valide les fichiers de corpus sans jamais approuver un document.

Le validateur vérifie la structure et la cohérence des brouillons, mais ne
modifie aucun fichier et ne change jamais ``validation_status``. Seule une
relecture humaine peut passer un document à ``approved``.
"""

from __future__ import annotations

import argparse
import json
import sys
from dataclasses import dataclass, field
from datetime import date
from pathlib import Path
from urllib.parse import urlparse

VALID_STATUSES = {"draft", "approved", "rejected"}
REQUIRED_FIELDS = (
    "source_id",
    "title",
    "publisher",
    "url",
    "category",
    "language",
    "version",
    "license",
    "validation_status",
    "sections",
)
OPTIONAL_FIELDS = {"reviewer", "reviewed_at", "text", "notes"}
MIN_SECTION_CHARS = 80


@dataclass
class Report:
    """Résultat agrégé d'une validation."""

    errors: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)
    counts: dict[str, int] = field(default_factory=dict)

    def error(self, path: Path, message: str) -> None:
        self.errors.append(f"{path.name}: {message}")

    def warn(self, path: Path, message: str) -> None:
        self.warnings.append(f"{path.name}: {message}")

    def count(self, status: str) -> None:
        self.counts[status] = self.counts.get(status, 0) + 1


def _is_valid_url(value: str) -> bool:
    parsed = urlparse(value)
    return parsed.scheme == "https" and bool(parsed.netloc)


def _is_iso_date(value: str) -> bool:
    try:
        date.fromisoformat(value)
    except ValueError:
        return False
    return True


def _check_sections(path: Path, sections: object, report: Report) -> None:
    if not isinstance(sections, list) or not sections:
        report.error(path, "sections doit être une liste non vide")
        return

    for index, section in enumerate(sections, start=1):
        if not isinstance(section, dict):
            report.error(path, f"section {index}: objet attendu")
            continue

        heading = section.get("heading")
        text = section.get("text")
        if not isinstance(heading, str) or not heading.strip():
            report.error(path, f"section {index}: heading manquant")
        if not isinstance(text, str) or not text.strip():
            report.error(path, f"section {index}: text manquant")
            continue
        if len(text.strip()) < MIN_SECTION_CHARS:
            report.error(
                path,
                f"section {index}: texte trop court pour être vérifiable "
                f"({len(text.strip())} < {MIN_SECTION_CHARS} caractères)",
            )


def validate_document(path: Path, payload: object, report: Report) -> int | None:
    """Valide un document et renvoie son source_id quand il est lisible."""
    if not isinstance(payload, dict):
        report.error(path, "le fichier doit contenir un objet JSON")
        return None

    for key in REQUIRED_FIELDS:
        if key not in payload:
            report.error(path, f"champ requis manquant : {key}")

    for key in payload:
        if key not in REQUIRED_FIELDS and key not in OPTIONAL_FIELDS:
            report.warn(path, f"champ inconnu ignoré : {key}")

    source_id: int | None = None
    raw_id = payload.get("source_id")
    try:
        source_id = int(raw_id)  # type: ignore[arg-type]
    except (TypeError, ValueError):
        report.error(path, "source_id doit être un entier (sources.id en base)")

    if source_id is not None and source_id <= 0:
        report.error(path, "source_id doit être positif")
        source_id = None

    for key in ("title", "publisher", "category", "version", "license"):
        value = payload.get(key)
        if not isinstance(value, str) or not value.strip():
            report.error(path, f"{key} doit être une chaîne non vide")

    url = payload.get("url")
    if not isinstance(url, str) or not _is_valid_url(url):
        report.error(path, "url doit être une URL https absolue")

    language = str(payload.get("language", "")).lower()
    if language != "fr":
        report.error(path, "language doit valoir 'fr'")

    status = payload.get("validation_status")
    if status not in VALID_STATUSES:
        report.error(path, f"validation_status doit être parmi {sorted(VALID_STATUSES)}")
        status = None

    _check_sections(path, payload.get("sections"), report)

    if status == "approved":
        reviewer = payload.get("reviewer")
        reviewed_at = payload.get("reviewed_at")
        if not isinstance(reviewer, str) or not reviewer.strip():
            report.error(path, "un document approved exige un reviewer")
        if not isinstance(reviewed_at, str) or not _is_iso_date(reviewed_at):
            report.error(path, "un document approved exige reviewed_at au format YYYY-MM-DD")
        license_value = str(payload.get("license", "")).lower()
        if "vérifier" in license_value or "verifier" in license_value:
            report.error(path, "la licence doit être confirmée avant approbation")
    elif status == "draft":
        report.warn(path, "brouillon : en attente de relecture professionnelle")

    if status:
        report.count(status)
    return source_id


def validate_directory(directory: Path) -> Report:
    """Valide récursivement les fichiers JSON du dossier de corpus."""
    report = Report()
    if not directory.is_dir():
        report.errors.append(f"{directory}: dossier introuvable")
        return report

    paths = sorted(
        path
        for path in directory.rglob("*.json")
        if not path.name.startswith("_") and not path.name.startswith(".")
    )
    if not paths:
        report.warnings.append("Aucun fichier de corpus : le retrieval restera vide.")
        return report

    seen: dict[int, Path] = {}
    for path in paths:
        try:
            payload = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as error:
            report.error(path, f"lecture impossible ({type(error).__name__})")
            continue

        source_id = validate_document(path, payload, report)
        if source_id is None:
            continue
        if source_id in seen:
            report.error(path, f"source_id {source_id} déjà utilisé par {seen[source_id].name}")
            continue
        seen[source_id] = path

    return report


def _default_directory() -> Path:
    return Path(__file__).resolve().parents[1] / "app" / "knowledge" / "corpus"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Valide un corpus documentaire MediAssist.")
    parser.add_argument(
        "directory",
        nargs="?",
        type=Path,
        default=_default_directory(),
        help="Dossier du corpus (drafts inclus par défaut)",
    )
    parser.add_argument(
        "--strict",
        action="store_true",
        help="Traiter les avertissements comme des erreurs",
    )
    args = parser.parse_args(argv)

    report = validate_directory(args.directory)

    for warning in report.warnings:
        print(f"AVERTISSEMENT {warning}")
    for error in report.errors:
        print(f"ERREUR {error}", file=sys.stderr)

    summary = ", ".join(f"{status}={count}" for status, count in sorted(report.counts.items()))
    print(
        f"Corpus analysé : {args.directory} — "
        f"{summary or 'aucun document'} — "
        f"{len(report.errors)} erreur(s), {len(report.warnings)} avertissement(s)"
    )

    if report.errors or (args.strict and report.warnings):
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
