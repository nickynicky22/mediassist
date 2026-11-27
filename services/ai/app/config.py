from pydantic_settings import BaseSettings, SettingsConfigDict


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

    # Fournisseur IA (à trancher : décision D1)
    ai_provider_api_key: str | None = None
    ai_model: str | None = None
    ai_timeout_seconds: float = 15.0


settings = Settings()
