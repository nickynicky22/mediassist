from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent


class Settings(BaseSettings):
    """Configuration du service, chargée depuis l'environnement ou .env."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_env: str = "development"
    log_level: str = "info"

    # Jeton partagé avec Express. Le service n'est jamais exposé publiquement.
    internal_service_token: str = "change-me-internal-token"

    # Fournisseur IA (D1). "disabled" tant qu'aucun fournisseur n'est retenu.
    ai_provider: str = "disabled"
    ai_provider_api_key: str | None = None
    ai_provider_base_url: str = "https://api.openai.com/v1"
    ai_model: str | None = None
    ai_timeout_seconds: float = 15.0
    ai_max_retries: int = 1
    ai_retry_backoff_seconds: float = 2.0
    ai_temperature: float = 0.2

    # Retrieval documentaire.
    ai_top_k: int = 5
    ai_min_score: float = 0.3
    corpus_dir: Path = BASE_DIR / "knowledge" / "corpus"

    # Garde-fous de sortie.
    ai_max_output_chars: int = 2500
    prompt_version: str = "1.0.0"

    @property
    def provider_configured(self) -> bool:
        return bool(self.ai_provider != "disabled" and self.ai_provider_api_key and self.ai_model)


settings = Settings()

# Un jeton d'exemple est public : en production, le service refuse de démarrer
# plutôt que d'accepter un appel signé avec une valeur connue.
if settings.app_env == "production" and (
    settings.internal_service_token == "change-me-internal-token"
    or len(settings.internal_service_token) < 16
):
    raise RuntimeError(
        "INTERNAL_SERVICE_TOKEN doit être un secret aléatoire d'au moins 16 caractères."
    )
