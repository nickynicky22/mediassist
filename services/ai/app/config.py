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
    ai_max_output_chars: int = 3600
    prompt_version: str = "1.1.0"

    @property
    def provider_configured(self) -> bool:
        return bool(self.ai_provider != "disabled" and self.ai_provider_api_key and self.ai_model)


def validate_runtime_settings(value: Settings) -> None:
    """Refuse un jeton par défaut ou trop court hors développement local.

    Le staging reçoit de vraies données comme la production : il applique donc
    la même règle de refus au démarrage.
    """
    if value.app_env in {"production", "staging"} and (
        value.internal_service_token == "change-me-internal-token"
        or "change-me" in value.internal_service_token
        or len(value.internal_service_token) < 16
    ):
        raise RuntimeError(
            "INTERNAL_SERVICE_TOKEN doit être un secret aléatoire d'au moins 16 caractères."
        )


settings = Settings()
validate_runtime_settings(settings)
