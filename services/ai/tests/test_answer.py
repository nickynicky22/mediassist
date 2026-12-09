import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.config import settings
from app.services import answer as answer_service
from app.services.provider import ProviderError, ProviderResult

HEADERS = {"X-Internal-Token": "test-internal-token-value"}


def body(
    question: str = "Quels sont les symptomes du paludisme ?", urgency: str = "information"
) -> dict:
    return {
        "request_id": "req-test-1",
        "user_pseudo_id": "u_test000000",
        "locale": "fr",
        "messages": [{"role": "user", "content": question}],
        "pre_safety": {"flags": [], "urgency": urgency},
    }


def write_corpus(path: Path) -> None:
    (path / "paludisme.json").write_text(
        json.dumps(
            {
                "source_id": 7,
                "title": "Fiche paludisme",
                "publisher": "Organisation de test",
                "url": "https://exemple.test/paludisme",
                "language": "fr",
                "validation_status": "approved",
                "sections": [
                    {
                        "heading": "Symptômes",
                        "text": (
                            "Le paludisme provoque de la fièvre et des frissons. "
                            "Consultez un professionnel de santé en cas de doute."
                        ),
                    }
                ],
            }
        ),
        encoding="utf-8",
    )


class FakeProvider:
    def __init__(self, outputs: list[str]) -> None:
        self.outputs = outputs
        self.calls = 0

    def generate(self, system_prompt: str, user_prompt: str) -> ProviderResult:
        self.calls += 1
        return ProviderResult(
            text=self.outputs.pop(0),
            model="provider/model-x",
            tokens_in=100,
            tokens_out=50,
        )


def valid_output(citations: list[str] | None = None) -> str:
    return json.dumps(
        {
            "summary": "Le paludisme est une maladie transmise par des moustiques.",
            "sections": [
                {
                    "title": "Explication",
                    "content": (
                        "La fievre et les frissons sont des signes possibles. "
                        "Consultez un professionnel de sante pour une reponse adaptee."
                    ),
                }
            ],
            "cited_sources": citations if citations is not None else ["S1"],
        }
    )


def test_refuse_sans_jeton_interne(client: TestClient) -> None:
    assert client.post("/internal/v1/answer", json=body()).status_code == 401


def test_refuse_un_jeton_incorrect(client: TestClient) -> None:
    response = client.post(
        "/internal/v1/answer",
        json=body(),
        headers={"X-Internal-Token": "mauvais-jeton"},
    )
    assert response.status_code == 401


def test_repli_sans_corpus(client: TestClient) -> None:
    response = client.post("/internal/v1/answer", json=body(), headers=HEADERS)

    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "insufficient_sources"
    assert payload["safety"]["output_blocked"] is False
    assert "suffisamment fiables" in payload["answer"]["sections"][0]["content"]
    assert payload["answer"]["sources"] == []


def test_repli_si_fournisseur_non_configure(client: TestClient, isolated_settings: Path) -> None:
    write_corpus(isolated_settings)

    response = client.post("/internal/v1/answer", json=body(), headers=HEADERS)

    payload = response.json()
    assert payload["status"] == "provider_unavailable"
    assert "provider_not_configured" in payload["safety"]["flags"]


def test_reponse_reussie_avec_sources_verifiees(
    client: TestClient, isolated_settings: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    write_corpus(isolated_settings)
    fake = FakeProvider([valid_output(["S1", "S9"])])
    monkeypatch.setattr(answer_service, "get_provider", lambda _settings: fake)
    monkeypatch.setattr(settings, "ai_provider", "openai_compatible")
    monkeypatch.setattr(settings, "ai_provider_api_key", "secret-key")
    monkeypatch.setattr(settings, "ai_model", "model-x")

    response = client.post("/internal/v1/answer", json=body(), headers=HEADERS)

    payload = response.json()
    assert payload["status"] == "success"
    assert payload["urgency"] == "information"
    assert payload["answer"]["sources"] == [{"source_id": 7, "citation_label": "S1"}]
    assert payload["usage"]["model"] == "provider/model-x"
    assert payload["usage"]["tokens_in"] == 100
    assert "unknown_citation" in payload["safety"]["flags"]
    assert fake.calls == 1


def test_ajoute_toujours_l_avertissement_indicatif(
    client: TestClient, isolated_settings: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    write_corpus(isolated_settings)
    fake = FakeProvider([valid_output()])
    monkeypatch.setattr(answer_service, "get_provider", lambda _settings: fake)
    monkeypatch.setattr(settings, "ai_provider", "openai_compatible")
    monkeypatch.setattr(settings, "ai_provider_api_key", "secret-key")
    monkeypatch.setattr(settings, "ai_model", "model-x")

    response = client.post("/internal/v1/answer", json=body(), headers=HEADERS)

    payload = response.json()
    assert payload["status"] == "success"
    last = payload["answer"]["sections"][-1]
    assert last["title"] == "À titre indicatif"
    assert "Consulter un médecin reste important" in last["content"]


def test_blocage_de_sortie_renvoie_un_repli(
    client: TestClient, isolated_settings: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    write_corpus(isolated_settings)
    blocking = json.dumps(
        {
            "summary": "Le paludisme est une maladie transmise par des moustiques.",
            "sections": [
                {
                    "title": "Traitement",
                    "content": "Prenez 500 mg de paracetamol toutes les 6 heures.",
                }
            ],
            "cited_sources": ["S1"],
        }
    )
    # Le filtre refuse la sortie : un second essai avec la consigne de
    # reformulation a lieu, puis le repli s'applique.
    fake = FakeProvider([blocking, blocking])
    monkeypatch.setattr(answer_service, "get_provider", lambda _settings: fake)

    response = client.post("/internal/v1/answer", json=body(), headers=HEADERS)

    payload = response.json()
    assert payload["status"] == "blocked"
    assert payload["safety"]["output_blocked"] is True
    assert payload["answer"]["sources"] == []
    assert "suffisamment fiables" in payload["answer"]["sections"][0]["content"]
    assert fake.calls == 2


def test_reessai_sur_sortie_invalide(
    client: TestClient, isolated_settings: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    write_corpus(isolated_settings)
    fake = FakeProvider(["pas du json", valid_output()])
    monkeypatch.setattr(answer_service, "get_provider", lambda _settings: fake)

    response = client.post("/internal/v1/answer", json=body(), headers=HEADERS)

    payload = response.json()
    assert payload["status"] == "success"
    assert fake.calls == 2


def test_urgence_ne_fait_pas_appel_au_fournisseur(
    client: TestClient, isolated_settings: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    write_corpus(isolated_settings)
    fake = FakeProvider([valid_output()])
    monkeypatch.setattr(answer_service, "get_provider", lambda _settings: fake)

    response = client.post("/internal/v1/answer", json=body(urgency="emergency"), headers=HEADERS)

    payload = response.json()
    assert payload["status"] == "success"
    assert payload["usage"]["model"] == "rules"
    assert payload["urgency"] == "emergency"
    assert fake.calls == 0


def test_mode_general_appelle_le_fournisseur_sans_corpus(
    client: TestClient, isolated_settings: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    # Aucun corpus : le mode réel bascule en connaissances générales, sans citation.
    fake = FakeProvider([valid_output([])])
    monkeypatch.setattr(answer_service, "get_provider", lambda _settings: fake)

    response = client.post("/internal/v1/answer", json=body(), headers=HEADERS)

    payload = response.json()
    assert payload["status"] == "success"
    assert payload["answer"]["sources"] == []
    assert "general_knowledge" in payload["safety"]["flags"]
    assert payload["answer"]["sections"][-1]["title"] == "À titre indicatif"
    assert fake.calls == 1


def test_mode_general_bloque_une_posologie(
    client: TestClient, isolated_settings: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    blocking = json.dumps(
        {
            "summary": "Traitement de la douleur",
            "sections": [
                {
                    "title": "Dose",
                    "content": "Prenez 500 mg de paracetamol toutes les 6 heures.",
                }
            ],
            "cited_sources": [],
        }
    )
    fake = FakeProvider([blocking, blocking])
    monkeypatch.setattr(answer_service, "get_provider", lambda _settings: fake)

    response = client.post("/internal/v1/answer", json=body(), headers=HEADERS)

    payload = response.json()
    assert payload["status"] == "blocked"
    assert payload["safety"]["output_blocked"] is True
    assert "posology" in payload["safety"]["flags"]


def test_erreur_fournisseur_devient_un_repli(
    client: TestClient, isolated_settings: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    write_corpus(isolated_settings)

    class FailingProvider:
        def generate(self, system_prompt: str, user_prompt: str) -> ProviderResult:
            raise ProviderError("timeout", retryable=True)

    monkeypatch.setattr(answer_service, "get_provider", lambda _settings: FailingProvider())

    response = client.post("/internal/v1/answer", json=body(), headers=HEADERS)

    payload = response.json()
    assert payload["status"] == "provider_unavailable"
    assert "provider_error" in payload["safety"]["flags"]
