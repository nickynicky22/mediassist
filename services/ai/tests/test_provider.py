from typing import Any

import pytest

from app.config import Settings
from app.services.provider import OpenAICompatibleProvider, ProviderError, get_provider


def build_settings(**overrides: Any) -> Settings:
    values: dict[str, Any] = {
        "ai_provider": "openai_compatible",
        "ai_provider_api_key": "secret-key",
        "ai_model": "model-x",
        "ai_max_retries": 1,
        "ai_retry_backoff_seconds": 0.0,
        "ai_timeout_seconds": 0.5,
    }
    values.update(overrides)
    return Settings(**values)


class FakeResponse:
    def __init__(self, status_code: int, payload: dict[str, Any]) -> None:
        self.status_code = status_code
        self._payload = payload

    def json(self) -> dict[str, Any]:
        return self._payload


def success_payload() -> dict[str, Any]:
    return {
        "model": "model-x-2026",
        "choices": [{"message": {"content": '{"summary": "ok"}'}}],
        "usage": {"prompt_tokens": 120, "completion_tokens": 40},
    }


def test_aucun_fournisseur_si_non_configure() -> None:
    assert get_provider(Settings(ai_provider="disabled")) is None
    assert (
        get_provider(
            Settings(ai_provider="openai_compatible", ai_provider_api_key=None, ai_model=None)
        )
        is None
    )


def test_reessai_apres_une_erreur_5xx() -> None:
    provider = OpenAICompatibleProvider(build_settings())
    responses = [FakeResponse(500, {}), FakeResponse(200, success_payload())]
    calls: list[str] = []

    def fake_post(url: str, payload: dict[str, Any], headers: dict[str, str]) -> FakeResponse:
        calls.append(url)
        return responses.pop(0)

    provider._post = fake_post  # type: ignore[method-assign]
    result = provider.generate("system", "user")

    assert len(calls) == 2
    assert result.model == "model-x-2026"
    assert result.tokens_in == 120
    assert result.tokens_out == 40


def test_erreur_429_apres_reessai() -> None:
    provider = OpenAICompatibleProvider(build_settings())
    provider._post = lambda *_args, **_kwargs: FakeResponse(429, {})  # type: ignore[method-assign]

    with pytest.raises(ProviderError) as error:
        provider.generate("system", "user")

    assert error.value.retryable is True
    assert error.value.reason == "http_429"


def test_erreur_4xx_sans_reessai() -> None:
    provider = OpenAICompatibleProvider(build_settings())
    calls = [0]

    def fake_post(*_args: Any, **_kwargs: Any) -> FakeResponse:
        calls[0] += 1
        return FakeResponse(400, {})

    provider._post = fake_post  # type: ignore[method-assign]

    with pytest.raises(ProviderError) as error:
        provider.generate("system", "user")

    assert calls[0] == 1
    assert error.value.retryable is False


def test_reponse_fournisseur_invalide() -> None:
    provider = OpenAICompatibleProvider(build_settings())
    provider._post = lambda *_args, **_kwargs: FakeResponse(200, {"choices": []})  # type: ignore[method-assign]

    with pytest.raises(ProviderError) as error:
        provider.generate("system", "user")

    assert error.value.reason == "invalid_provider_response"
