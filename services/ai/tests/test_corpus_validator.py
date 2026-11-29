import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from scripts.validate_corpus import (  # noqa: E402
    Report,
    main,
    validate_directory,
    validate_document,
)

TEXT = (
    "Ce paragraphe de test contient suffisamment de caractères pour représenter "
    "un extrait documentaire vérifiable et non vide."
)


def make_document(**overrides: object) -> dict[str, object]:
    document: dict[str, object] = {
        "source_id": 10,
        "title": "Document de test",
        "publisher": "Organisation de test",
        "url": "https://example.org/document",
        "category": "paludisme",
        "language": "fr",
        "version": "2026-01",
        "license": "Licence de test",
        "validation_status": "draft",
        "sections": [{"heading": "Section", "text": TEXT}],
    }
    document.update(overrides)
    return document


def write(directory: Path, name: str, document: object) -> Path:
    path = directory / name
    path.write_text(json.dumps(document), encoding="utf-8")
    return path


def test_valid_draft_only_warns(tmp_path: Path) -> None:
    report = validate_directory(tmp_path)
    assert report.errors == []

    path = write(tmp_path, "draft.json", make_document())
    report = validate_directory(tmp_path)
    assert report.errors == []
    assert any("brouillon" in warning for warning in report.warnings)
    assert report.counts == {"draft": 1}
    assert path.exists()


def test_approved_requires_reviewer_and_date(tmp_path: Path) -> None:
    write(tmp_path, "approved.json", make_document(validation_status="approved"))

    report = validate_directory(tmp_path)
    messages = " ".join(report.errors)
    assert "reviewer" in messages
    assert "reviewed_at" in messages


def test_approved_with_review_is_accepted(tmp_path: Path) -> None:
    write(
        tmp_path,
        "approved.json",
        make_document(
            validation_status="approved",
            reviewer="Dr Test",
            reviewed_at="2026-11-29",
        ),
    )

    report = validate_directory(tmp_path)
    assert report.errors == []
    assert report.counts == {"approved": 1}


def test_duplicate_source_id_is_rejected(tmp_path: Path) -> None:
    write(tmp_path, "a.json", make_document())
    write(tmp_path, "b.json", make_document())

    report = validate_directory(tmp_path)
    assert any("déjà utilisé" in error for error in report.errors)


def test_rejects_invalid_url_language_and_empty_sections(tmp_path: Path) -> None:
    write(
        tmp_path,
        "invalid.json",
        make_document(url="http://example.org", language="en", sections=[]),
    )

    report = validate_directory(tmp_path)
    messages = " ".join(report.errors)
    assert "https" in messages
    assert "language" in messages
    assert "sections" in messages


def test_never_mutates_status(tmp_path: Path) -> None:
    document = make_document()
    path = write(tmp_path, "draft.json", document)

    report = Report()
    validate_document(path, document, report)

    stored = json.loads(path.read_text(encoding="utf-8"))
    assert stored["validation_status"] == "draft"


def test_cli_fails_on_errors(tmp_path: Path, capsys) -> None:
    write(tmp_path, "invalid.json", make_document(source_id="abc"))

    assert main([str(tmp_path)]) == 1
    captured = capsys.readouterr()
    assert "ERREUR" in captured.err
