from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.config import settings
from app.main import app

INTERNAL_TOKEN = "test-internal-token-value"


@pytest.fixture(autouse=True)
def isolated_settings(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[Path]:
    corpus = tmp_path / "corpus"
    corpus.mkdir()

    monkeypatch.setattr(settings, "internal_service_token", INTERNAL_TOKEN)
    monkeypatch.setattr(settings, "ai_provider", "disabled")
    monkeypatch.setattr(settings, "ai_provider_api_key", None)
    monkeypatch.setattr(settings, "ai_model", None)
    monkeypatch.setattr(settings, "corpus_dir", corpus)
    monkeypatch.setattr(settings, "ai_min_score", 0.0)
    monkeypatch.setattr(settings, "ai_top_k", 5)
    monkeypatch.setattr(settings, "ai_max_output_chars", 2500)
    yield corpus


@pytest.fixture
def client() -> TestClient:
    return TestClient(app)


@pytest.fixture
def internal_token() -> str:
    return INTERNAL_TOKEN
