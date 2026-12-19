"""Application settings loaded from environment variables."""

from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

PROMPT_CACHE_VERSION: str = "v3"
DEFAULT_GEMINI_FALLBACK_MODEL: str = "gemini-3.5-flash"
DEFAULT_GEMINI_FALLBACK_MODELS: str = "gemini-3.5-flash,gemini-3.6-flash,gemini-3.1-flash-lite"


class Settings(BaseSettings):
    """Runtime configuration for Hustlyspace backend."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"
    gemini_fallback_model: str = DEFAULT_GEMINI_FALLBACK_MODEL
    gemini_fallback_models: str = DEFAULT_GEMINI_FALLBACK_MODELS
    allowed_origins: str = "*"
    database_path: str = "./data/hustly.db"
    max_pdf_mb: int = Field(default=5, ge=1, le=25)
    gemini_timeout_seconds: float = Field(default=25.0, ge=1.0, le=120.0)
    skip_live_link_check: bool = False
    link_verify_timeout_sec: float = Field(default=2.0, ge=0.2, le=15.0)
    rate_limit_live_ai_per_hour: int = Field(default=20, ge=1, le=10000)
    disable_rate_limit: bool = False
    log_level: str = "INFO"

    @property
    def fallback_model_list(self) -> list[str]:
        """Return ordered, deduplicated fallback models excluding the primary gemini_model."""
        parsed = [item.strip() for item in self.gemini_fallback_models.split(",") if item.strip()]
        single = self.gemini_fallback_model.strip()
        single_customized = (
            "gemini_fallback_model" in self.model_fields_set
            or single != DEFAULT_GEMINI_FALLBACK_MODEL
        )

        candidates: list[str] = []
        if single_customized and single:
            candidates.append(single)
        candidates.extend(parsed)
        if not candidates and single:
            candidates.append(single)

        primary = self.gemini_model.strip()
        seen: set[str] = set()
        result: list[str] = []
        for model_name in candidates:
            if model_name == primary or model_name in seen:
                continue
            seen.add(model_name)
            result.append(model_name)
        return result

    @property
    def cors_origins(self) -> list[str]:
        """Return parsed list of CORS origins."""
        raw = self.allowed_origins.strip()
        if not raw or raw == "*":
            return ["*"]
        return [origin.strip() for origin in raw.split(",") if origin.strip()]

    @property
    def ai_configured(self) -> bool:
        """Whether a non-empty Gemini API key is configured."""
        return bool(self.gemini_api_key.strip())

    @property
    def max_pdf_bytes(self) -> int:
        """Maximum allowed PDF upload size in bytes."""
        return self.max_pdf_mb * 1024 * 1024


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached Settings instance."""
    return Settings()
