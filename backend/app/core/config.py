from typing import List, Union
from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
import os
import tempfile


def _default_lite_mode() -> bool:
    env_val = os.getenv("FORMA_LITE")
    if env_val is not None:
        return env_val.strip().lower() in ("1", "true", "yes", "on")
    return bool(os.getenv("VERCEL"))


class Settings(BaseSettings):
    ENVIRONMENT: str = "development"
    DEBUG: bool = False
    API_V1_PREFIX: str = "/api/v1"
    LITE_MODE: bool = Field(default_factory=_default_lite_mode, validation_alias="FORMA_LITE")
    LITE_MAX_UPLOAD_MB: int = 4
    LITE_MAX_DOWNLOAD_MB: int = 150
    
    # Redis / Celery
    REDIS_URL: str = "redis://localhost:6379/0"
    CELERY_BROKER_URL: str = "redis://localhost:6379/0"
    CELERY_RESULT_BACKEND: str = "redis://localhost:6379/0"
    
    # Storage settings
    # Default to cross-platform safe temp directory if /tmp/modul_storage does not exist
    STORAGE_DIR: str = os.getenv("STORAGE_DIR", os.path.join(tempfile.gettempdir(), "forma_storage"))
    MAX_FILE_SIZE_MB: int = 500
    FILE_TTL_SECONDS: int = 1800  # 30 minutes
    
    # CORS
    CORS_ORIGINS: Union[str, List[str]] = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:8000"
    ]
    
    # Optional yt-dlp configuration
    YTDLP_PROXY_URL: str | None = None
    YTDLP_COOKIES_FILE: str | None = None

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def assemble_cors_origins(cls, v: Union[str, List[str]]) -> List[str]:
        if isinstance(v, str) and not v.startswith("["):
            return [i.strip() for i in v.split(",") if i.strip()]
        elif isinstance(v, list):
            return v
        return ["http://localhost:3000", "http://127.0.0.1:3000"]

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )

settings = Settings()
