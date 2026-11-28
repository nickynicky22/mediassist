import json
from pathlib import Path

from app.services.retrieval import load_documents, retrieve


def write_corpus(path: Path, status: str = "approved", language: str = "fr") -> None:
    payload = {
        "source_id": 7,
        "title": "Fiche paludisme",
        "publisher": "Organisation de test",
        "url": "https://exemple.test/paludisme",
        "language": language,
        "validation_status": status,
        "sections": [
            {
                "heading": "Symptômes",
                "text": "Le paludisme provoque de la fièvre et des frissons chez les patients.",
            }
        ],
    }
    (path / "paludisme.json").write_text(json.dumps(payload), encoding="utf-8")


def test_ignore_les_documents_non_approuves(tmp_path: Path) -> None:
    write_corpus(tmp_path, status="draft")
    assert load_documents(tmp_path) == []

    write_corpus(tmp_path, status="approved", language="en")
    assert load_documents(tmp_path) == []


def test_ignore_un_corpus_absent(tmp_path: Path) -> None:
    assert load_documents(tmp_path / "absent") == []
    assert retrieve("paludisme", 5, 0.0, tmp_path / "absent") == []


def test_classe_et_etiquette_les_passages(tmp_path: Path) -> None:
    write_corpus(tmp_path)

    passages = retrieve("fievre et frissons paludisme", 5, 0.0, tmp_path)

    assert passages
    assert passages[0].source_id == 7
    assert passages[0].citation_label == "S1"
    assert 0.0 <= passages[0].score <= 1.0


def test_aucun_passage_sous_le_seuil(tmp_path: Path) -> None:
    write_corpus(tmp_path)
    assert retrieve("fievre paludisme", 5, 1.1, tmp_path) == []
