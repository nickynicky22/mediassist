import logging
import time
from dataclasses import dataclass
from typing import Any

import httpx

from app.config import Settings, settings

logger = logging.getLogger(__name__)


class ProviderError(RuntimeError):
    """Erreur fournisseur déjà normalisée, sans secret ni texte utilisateur."""

    def __init__(self, reason: str, retryable: bool = False) -> None:
        super().__init__(reason)
        self.reason = reason
        self.retryable = retryable


@dataclass(frozen=True)
class ProviderResult:
    text: str
    model: str
    tokens_in: int
    tokens_out: int


class AnswerProvider:
    def generate(self, system_prompt: str, user_prompt: str) -> ProviderResult:
        raise NotImplementedError


class OpenAICompatibleProvider(AnswerProvider):
    """Adaptateur minimal pour toute API compatible `/chat/completions`."""

    def __init__(self, config: Settings) -> None:
        if not config.ai_provider_api_key or not config.ai_model:
            raise ProviderError("provider_not_configured")
        self._api_key = config.ai_provider_api_key
        self._model = config.ai_model
        self._base_url = config.ai_provider_base_url.rstrip("/")
        self._timeout = config.ai_timeout_seconds
        self._max_retries = max(0, config.ai_max_retries)
        self._backoff = max(0.0, config.ai_retry_backoff_seconds)
        self._temperature = config.ai_temperature

    def _post(self, url: str, payload: dict[str, Any], headers: dict[str, str]) -> httpx.Response:
        with httpx.Client(timeout=self._timeout) as client:
            return client.post(url, json=payload, headers=headers)

    def generate(self, system_prompt: str, user_prompt: str) -> ProviderResult:
        url = f"{self._base_url}/chat/completions"
        payload = {
            "model": self._model,
            "temperature": self._temperature,
            "response_format": {"type": "json_object"},
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        }
        headers = {
            "Authorization": f"Bearer {self._api_key}",
            "Content-Type": "application/json",
        }

        last_error: ProviderError | None = None
        for attempt in range(self._max_retries + 1):
            try:
                response = self._post(url, payload, headers)
            except httpx.TimeoutException:
                last_error = ProviderError("timeout", retryable=True)
            except httpx.HTTPError:
                last_error = ProviderError("transport_error", retryable=True)
            else:
                if response.status_code == 429 or response.status_code >= 500:
                    last_error = ProviderError(f"http_{response.status_code}", retryable=True)
                elif response.status_code >= 400:
                    raise ProviderError(f"http_{response.status_code}")
                else:
                    return self._parse(response)

            if not last_error.retryable or attempt >= self._max_retries:
                break
            logger.warning("provider_retry attempt=%s reason=%s", attempt + 1, last_error.reason)
            if self._backoff:
                time.sleep(self._backoff)

        raise last_error or ProviderError("provider_error")

    def _parse(self, response: httpx.Response) -> ProviderResult:
        try:
            body = response.json()
            choice = body["choices"][0]
            content = choice["message"]["content"]
        except (ValueError, KeyError, IndexError, TypeError):
            raise ProviderError("invalid_provider_response") from None

        if not isinstance(content, str) or not content.strip():
            raise ProviderError("empty_provider_response")

        usage = body.get("usage") if isinstance(body, dict) else None
        tokens_in = int(usage.get("prompt_tokens", 0)) if isinstance(usage, dict) else 0
        tokens_out = int(usage.get("completion_tokens", 0)) if isinstance(usage, dict) else 0

        return ProviderResult(
            text=content,
            model=str(body.get("model") or self._model),
            tokens_in=max(0, tokens_in),
            tokens_out=max(0, tokens_out),
        )


def get_provider(config: Settings = settings) -> AnswerProvider | None:
    """Renvoie `None` si aucun fournisseur n'est configuré : repli sûr, pas d'erreur."""
    if not config.provider_configured:
        return None
    if config.ai_provider != "openai_compatible":
        logger.warning("provider_unknown name=%s", config.ai_provider)
        return None
    return OpenAICompatibleProvider(config)
