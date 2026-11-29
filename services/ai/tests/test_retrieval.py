import json
from pathlib import Path

from app.services.retrieval import load_documents, retrieve


def write_doc(
    path: Path,
    source_id: int,
    title: str,
    text: str,
    status: str = "approved",
    language: str = "fr",
    filename: str | None = None,
) -> None:
    payload = {
        "source_id": source_id,
        "title": title,
        "publisher": "Organisation de test",
        "url": f"https://exemple.test/{source_id}",
        "language": language,
        "validation_status": status,
        "sections": [{"heading": "Section", "text": text}],
    }
    (path / (filename or f"{source_id}.json")).write_text(json.dumps(payload), encoding="utf-8")


def write_corpus(path: Path, status: str = "approved", language: str = "fr") -> None:
    write_doc(
        path,
        7,
        "Fiche paludisme",
        "Le paludisme provoque de la fièvre et des frissons chez les patients.",
        status=status,
        language=language,
        filename="paludisme.json",
    )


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


def test_rapproche_les_variantes_du_meme_mot(tmp_path: Path) -> None:
    write_doc(
        tmp_path,
        9,
        "Fiche déshydratation",
        "La déshydratation sévère se reconnaît à des yeux enfoncés et une grande faiblesse.",
        filename="deshydratation.json",
    )

    # Corpus minuscule : le seuil est abaissé pour isoler le comportement de
    # racinisation, sans dépendre du calibrage utilisé sur le corpus réel.
    passages = retrieve("mon enfant est deshydrate", 5, 0.1, tmp_path)

    assert [passage.source_id for passage in passages] == [9]


def test_ne_confond_pas_deux_mots_de_racine_proche(tmp_path: Path) -> None:
    write_doc(
        tmp_path,
        12,
        "Fiche quantités",
        "Les grosses quantités de nourriture sont servies à la cantine scolaire.",
        filename="quantites.json",
    )

    assert retrieve("grossesse", 5, 0.2, tmp_path) == []


def test_un_mot_inconnu_abaisse_le_score_sans_l_annuler(tmp_path: Path) -> None:
    write_corpus(tmp_path)

    assert retrieve("paludisme zzzzz qqqqq", 5, 0.25, tmp_path) == []
    assert [
        passage.source_id for passage in retrieve("paludisme zzzzz qqqqq", 5, 0.05, tmp_path)
    ] == [7]


def test_une_question_hors_corpus_ne_renvoie_rien(tmp_path: Path) -> None:
    write_corpus(tmp_path)

    assert retrieve("morsure de serpent venimeux", 5, 0.25, tmp_path) == []


def test_un_mot_generique_seul_ne_renvoie_pas_tout(tmp_path: Path) -> None:
    write_corpus(tmp_path)

    assert retrieve("dans quel cas", 5, 0.25, tmp_path) == []


def test_le_titre_de_section_est_indexe(tmp_path: Path) -> None:
    payload = {
        "source_id": 21,
        "title": "Fiche fièvre",
        "publisher": "Organisation de test",
        "url": "https://exemple.test/heading",
        "language": "fr",
        "validation_status": "approved",
        "sections": [
            {
                "heading": "Déshydratation",
                "text": "Surveillez les yeux enfoncés et la soif intense chez le nourrisson.",
            }
        ],
    }
    (tmp_path / "heading.json").write_text(json.dumps(payload), encoding="utf-8")

    passages = retrieve("deshydratation", 5, 0.25, tmp_path)

    assert [passage.source_id for passage in passages] == [21]


def test_un_titre_seul_ne_suffit_pas_a_passer_le_seuil(tmp_path: Path) -> None:
    write_doc(
        tmp_path,
        15,
        "Paludisme",
        "Cette fiche décrit surtout l'organisation des centres de vaccination du district.",
        filename="titre-trompeur.json",
    )

    assert retrieve("paludisme", 5, 0.25, tmp_path) == []


def test_une_seule_citation_par_source(tmp_path: Path) -> None:
    payload = {
        "source_id": 11,
        "title": "Fiche fièvre",
        "publisher": "Organisation de test",
        "url": "https://exemple.test/fievre",
        "language": "fr",
        "validation_status": "approved",
        "sections": [
            {"heading": "A", "text": "La fièvre de l'enfant se mesure et se surveille."},
            {"heading": "B", "text": "Une fièvre élevée chez l'enfant doit être évaluée."},
        ],
    }
    (tmp_path / "fievre.json").write_text(json.dumps(payload), encoding="utf-8")

    passages = retrieve("fievre enfant", 5, 0.0, tmp_path)

    assert [passage.source_id for passage in passages] == [11]


def test_respecte_top_k_et_deduplique(tmp_path: Path) -> None:
    for source_id in (3, 1, 2):
        write_doc(
            tmp_path,
            source_id,
            "Paludisme",
            "Le paludisme provoque de la fièvre et des frissons.",
            filename=f"doc-{source_id}.json",
        )

    passages = retrieve("paludisme fievre", 2, 0.0, tmp_path)

    assert len(passages) == 2
    assert [passage.citation_label for passage in passages] == ["S1", "S2"]
    assert len({passage.source_id for passage in passages}) == 2


def test_ordre_deterministe_en_cas_d_egalite(tmp_path: Path) -> None:
    for source_id in (8, 4):
        write_doc(
            tmp_path,
            source_id,
            "Paludisme",
            "Le paludisme provoque de la fièvre et des frissons.",
            filename=f"doc-{source_id}.json",
        )

    passages = retrieve("paludisme", 5, 0.0, tmp_path)

    assert [passage.source_id for passage in passages] == [4, 8]
