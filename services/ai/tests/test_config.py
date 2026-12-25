import pytest

from app.config import Settings, validate_runtime_settings


def test_staging_refuse_le_jeton_internal_par_defaut() -> None:
    with pytest.raises(RuntimeError):
        validate_runtime_settings(
            Settings(app_env="staging", internal_service_token="change-me-internal-token")
        )


def test_staging_refuse_un_jeton_trop_court() -> None:
    with pytest.raises(RuntimeError):
        validate_runtime_settings(Settings(app_env="staging", internal_service_token="court"))


def test_staging_accepte_un_jeton_aleatoire_suffisant() -> None:
    validate_runtime_settings(
        Settings(app_env="staging", internal_service_token="jeton-aleatoire-suffisant-1234")
    )


def test_developpement_reste_souple() -> None:
    validate_runtime_settings(
        Settings(app_env="development", internal_service_token="change-me-internal-token")
    )
