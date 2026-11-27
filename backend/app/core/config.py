"""CivicPulse - Application Configuration Module.

Reads environment variables and provides structured settings using Pydantic Settings.
Constructs safe SQLAlchemy connection URLs for PostgreSQL with PostGIS.
"""

import os
from pathlib import Path
from typing import List, Optional, Union
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.engine import URL, make_url

# 8. Configure Psycopg pure-Python implementation and PostgreSQL bin PATH on Windows
if "PSYCOPG_IMPL" not in os.environ:
    os.environ["PSYCOPG_IMPL"] = "python"

_pg_bin = r"C:\Program Files\PostgreSQL\19\bin"
if os.path.exists(_pg_bin) and _pg_bin not in os.environ.get("PATH", ""):
    os.environ["PATH"] = _pg_bin + os.pathsep + os.environ.get("PATH", "")

_BASE_DIR = Path(__file__).resolve().parent.parent.parent  # backend root directory
_ENV_FILE = _BASE_DIR / ".env"


class Settings(BaseSettings):
    """Application runtime settings and environment variables."""

    # Application metadata
    APP_NAME: str = "CivicPulse API"
    APP_ENV: str = "development"
    DEBUG: bool = True
    API_V1_STR: str = "/api/v1"

    # Security & Tokens
    SECRET_KEY: str = "replace-with-a-secure-random-secret-key-in-production"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 24 hours
    ALGORITHM: str = "HS256"

    # Server settings
    BACKEND_HOST: str = "127.0.0.1"
    BACKEND_PORT: int = 8000
    BACKEND_CORS_ORIGINS: List[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ]

    @field_validator("BACKEND_CORS_ORIGINS", mode="before")
    @classmethod
    def assemble_cors_origins(cls, v: Union[str, List[str]]) -> List[str]:
        if isinstance(v, str) and not v.startswith("["):
            return [i.strip() for i in v.split(",") if i.strip()]
        elif isinstance(v, (list, str)):
            return v
        raise ValueError(v)

    # PostgreSQL + PostGIS Connection Settings
    DATABASE_URL: Optional[str] = None
    POSTGRES_SERVER: str = "localhost"
    POSTGRES_PORT: int = 5432
    POSTGRES_DB: str = "civicpulse_db"
    POSTGRES_USER: str = "postgres"
    POSTGRES_PASSWORD: str = ""

    # Psycopg implementation setting
    PSYCOPG_IMPL: str = "python"

    # Spatial Coordinate Reference System
    SPATIAL_SRID: int = 4326  # WGS 84

    # File Upload Settings
    UPLOAD_DIR: str = str(_BASE_DIR / "uploads")
    MAX_UPLOAD_SIZE_BYTES: int = 5 * 1024 * 1024  # 5 MB
    ALLOWED_IMAGE_EXTENSIONS: List[str] = [".jpg", ".jpeg", ".png", ".webp"]
    ALLOWED_IMAGE_MIME_TYPES: List[str] = [
        "image/jpeg",
        "image/png",
        "image/webp",
    ]

    # Machine Learning & Analytics Settings
    ML_MODEL_DIR: str = "ml/models"
    HOTSPOT_EPS_METERS: float = 500.0
    HOTSPOT_MIN_SAMPLES: int = 3
    HOTSPOT_LOOKBACK_DAYS: int = 30

    @property
    def SQLALCHEMY_DATABASE_URI(self) -> URL:
        """Construct or parse a safe SQLAlchemy connection URL using the psycopg driver.
        
        Supports full production DATABASE_URL or individual host/port credentials.
        """
        if self.DATABASE_URL:
            raw_url = self.DATABASE_URL.strip()
            if raw_url.startswith("postgres://"):
                raw_url = "postgresql+psycopg://" + raw_url[len("postgres://"):]
            elif raw_url.startswith("postgresql://") and not raw_url.startswith("postgresql+psycopg://"):
                raw_url = "postgresql+psycopg://" + raw_url[len("postgresql://"):]
            return make_url(raw_url)

        return URL.create(
            drivername="postgresql+psycopg",
            username=self.POSTGRES_USER or None,
            password=self.POSTGRES_PASSWORD if self.POSTGRES_PASSWORD else None,
            host=self.POSTGRES_SERVER,
            port=self.POSTGRES_PORT,
            database=self.POSTGRES_DB,
        )

    model_config = SettingsConfigDict(
        env_file=(str(_ENV_FILE), ".env"),
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )


settings = Settings()
