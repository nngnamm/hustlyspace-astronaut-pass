"""Application settings loaded from environment variables."""

from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime configuration for Hustlyspace backend."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"
    gemini_fallback_model: str = "gemini-3.5-flash"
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
