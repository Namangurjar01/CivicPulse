"""CivicPulse - Application Configuration Specification.

This module defines the schema and default values for all application settings.
It utilizes Pydantic BaseSettings in production to validate environment variables
loaded from the root .env file.
"""

from typing import List


class SettingsBlueprint:
    """Blueprint of application configuration variables."""

    # Application metadata
    APP_NAME: str = "CivicPulse"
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

    # PostgreSQL + PostGIS Connection Settings
    POSTGRES_SERVER: str = "localhost"
    POSTGRES_PORT: int = 5432
    POSTGRES_DB: str = "civicpulse_db"
    POSTGRES_USER: str = "postgres_user"
    POSTGRES_PASSWORD: str = "your_secure_password_here"

    # Spatial Coordinate Reference System
    SPATIAL_SRID: int = 4326  # WGS 84

    # Machine Learning and Intelligence
    ML_MODEL_DIR: str = "ml/models"
    HOTSPOT_EPS_METERS: float = 500.0
    HOTSPOT_MIN_SAMPLES: int = 3
    HOTSPOT_LOOKBACK_DAYS: int = 30


# Singleton instance placeholder for Part 1 architecture
settings = SettingsBlueprint()
