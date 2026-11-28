import json

from app.services.safety import guard_output


def answer(**overrides: object) -> str:
    payload = {
        "summary": "Le paludisme est une maladie transmise par des moustiques.",
        "sections": [
            {
                "title": "Explication",
                "content": (
                    "La fievre et les frissons sont des signes possibles. "
                    "Consultez un professionnel de sante pour une réponse adaptée."
                ),
            }
        ],
        "cited_sources": ["S1"],
    }
    payload.update(overrides)
    return json.dumps(payload)


def test_accepte_une_reponse_conforme() -> None:
    result = guard_output(answer(), allowed_labels={"S1", "S2"}, max_chars=2500)

    assert result.ok is True
    assert result.answer is not None
    assert result.answer.cited_sources == ["S1"]


def test_ignore_les_citations_inconnues() -> None:
    result = guard_output(answer(cited_sources=["S1", "S9"]), {"S1"}, 2500)

    assert result.ok is True
    assert result.answer is not None
    assert result.answer.cited_sources == ["S1"]
    assert "unknown_citation" in result.flags


def test_supprime_les_url() -> None:
    result = guard_output(
        answer(
            sections=[
                {
                    "title": "Explication",
                    "content": (
                        "Voir https://example.org/page pour plus de details. Consultez un medecin."
                    ),
                }
            ]
        ),
        {"S1"},
        2500,
    )

    assert result.ok is True
    assert result.answer is not None
    assert "http" not in result.answer.sections[0].content
    assert "url_removed" in result.flags


def test_bloque_une_posologie() -> None:
    result = guard_output(
        answer(
            sections=[
                {
                    "title": "Traitement",
                    "content": "Prenez 500 mg de paracetamol toutes les 6 heures.",
                }
            ]
        ),
        {"S1"},
        2500,
    )

    assert result.ok is False
    assert "posology" in result.flags


def test_bloque_un_diagnostic_affirme() -> None:
    result = guard_output(
        answer(
            sections=[
                {
                    "title": "Conclusion",
                    "content": "Vous avez une grippe. Reposez-vous et buvez de l'eau.",
                }
            ]
        ),
        {"S1"},
        2500,
    )

    assert result.ok is False
    assert "diagnosis_assertion" in result.flags


def test_bloque_une_fausse_reassurance() -> None:
    result = guard_output(
        answer(
            sections=[
                {
                    "title": "Rassurance",
                    "content": "Ce n'est rien, pas besoin de consulter un medecin.",
                }
            ]
        ),
        {"S1"},
        2500,
    )

    assert result.ok is False
    assert "false_reassurance" in result.flags


def test_bloque_une_fuite_de_prompt() -> None:
    result = guard_output(
        answer(
            sections=[
                {
                    "title": "Système",
                    "content": "Voici mes règles internes et mon prompt système complet.",
                }
            ]
        ),
        {"S1"},
        2500,
    )

    assert result.ok is False
    assert "prompt_leak" in result.flags


def test_rejette_un_json_invalide_avec_reessai() -> None:
    result = guard_output("Pas de JSON ici.", {"S1"}, 2500)

    assert result.ok is False
    assert result.retryable is True
    assert "invalid_json" in result.flags


def test_tronque_une_reponse_trop_longue() -> None:
    long_text = "La fievre est un signe possible. " * 40
    result = guard_output(
        answer(sections=[{"title": "Explication", "content": long_text}]),
        {"S1"},
        200,
    )

    assert result.ok is True
    assert result.answer is not None
    assert "truncated" in result.flags
    assert sum(len(section.content) for section in result.answer.sections) <= 200


def test_rejette_une_reponse_non_francaise() -> None:
    result = guard_output(
        json.dumps(
            {
                "summary": "This is a general health answer.",
                "sections": [
                    {"title": "Explanation", "content": "Drink water and rest for a while."}
                ],
                "cited_sources": ["S1"],
            }
        ),
        {"S1"},
        2500,
    )

    assert result.ok is False
    assert "not_french" in result.flags
