"""PRALAY Core Configuration."""
from functools import lru_cache
from typing import List, Optional
from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import AnyUrl, validator
import json


class Settings(BaseSettings):
    # ── App ───────────────────────────────────────────────────────────────────
    APP_NAME: str = "PRALAY"
    APP_VERSION: str = "1.0.0"
    ENVIRONMENT: str = "development"
    DEBUG: bool = True
    LOG_LEVEL: str = "INFO"

    # ── Database ──────────────────────────────────────────────────────────────
    DATABASE_URL: str = "sqlite+aiosqlite:///./pralay.db"
    DATABASE_POOL_SIZE: int = 10
    DATABASE_MAX_OVERFLOW: int = 20

    # ── Redis ─────────────────────────────────────────────────────────────────
    REDIS_URL: str = "redis://localhost:6379/0"

    # ── JWT ───────────────────────────────────────────────────────────────────
    JWT_SECRET: str = "CHANGE_THIS_SUPER_SECRET_JWT_KEY_MINIMUM_32_CHARS"
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRE_MINUTES: int = 60
    JWT_REFRESH_EXPIRE_DAYS: int = 7

    # ── CORS ──────────────────────────────────────────────────────────────────
    BACKEND_CORS_ORIGINS: str = '["http://localhost:5173","http://localhost:3000","http://localhost:8080"]'

    @property
    def cors_origins(self) -> List[str]:
        raw = self.BACKEND_CORS_ORIGINS.strip()
        if raw.startswith("["):
            return json.loads(raw)
        return [o.strip() for o in raw.split(",") if o.strip()]

    # ── Weather APIs ──────────────────────────────────────────────────────────
    OPENWEATHER_API_KEY: Optional[str] = None
    WEATHER_API_KEY: Optional[str] = None

    # ── Map ───────────────────────────────────────────────────────────────────
    MAP_API_KEY: Optional[str] = None

    # ── LLM ───────────────────────────────────────────────────────────────────
    LLM_API_KEY: Optional[str] = None
    LLM_PROVIDER: str = "gemini"

    # ── Email ─────────────────────────────────────────────────────────────────
    SMTP_HOST: Optional[str] = None
    SMTP_PORT: int = 587
    SMTP_USER: Optional[str] = None
    SMTP_PASSWORD: Optional[str] = None
    EMAIL_FROM: str = "pralay@system.local"

    # ── ML Service ────────────────────────────────────────────────────────────
    ML_SERVICE_URL: str = "http://localhost:8001"
    ML_TIMEOUT_SECONDS: int = 30

    # ── Demo Mode ─────────────────────────────────────────────────────────────
    DEMO_MODE: bool = True

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )


@lru_cache()
def get_settings() -> Settings:
    s = Settings()
    if s.ENVIRONMENT == "production":
        if s.JWT_SECRET == "CHANGE_THIS_SUPER_SECRET_JWT_KEY_MINIMUM_32_CHARS" or len(s.JWT_SECRET) < 32:
            raise ValueError("JWT_SECRET must be set to a unique 32+ character secret in production")
        if s.DEMO_MODE:
            raise ValueError("DEMO_MODE must be False in production")
    return s


settings = get_settings()
