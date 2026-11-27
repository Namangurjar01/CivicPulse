"""CivicPulse - Alembic Migration Environment Configuration.

Configures Alembic for offline and online schema migrations using:
- SQLAlchemy 2.0 DeclarativeBase metadata from app.database.base.
- Database connection settings from app.core.config.
- Psycopg pure-Python driver compatibility on Windows.
- GeoAlchemy2 spatial geometry type support and object filters.
"""

import os
import sys
from logging.config import fileConfig

from sqlalchemy import pool
from alembic import context
from geoalchemy2 import alembic_helpers

# 1. Configure Psycopg pure-Python implementation and PostgreSQL bin PATH on Windows
if "PSYCOPG_IMPL" not in os.environ:
    os.environ["PSYCOPG_IMPL"] = "python"

_pg_bin = r"C:\Program Files\PostgreSQL\19\bin"
if os.path.exists(_pg_bin) and _pg_bin not in os.environ.get("PATH", ""):
    os.environ["PATH"] = _pg_bin + os.pathsep + os.environ.get("PATH", "")

# 2. Ensure the backend directory is in sys.path
_current_dir = os.path.dirname(os.path.abspath(__file__))
_backend_dir = os.path.abspath(os.path.join(_current_dir, ".."))
if _backend_dir not in sys.path:
    sys.path.insert(0, _backend_dir)

# 3. Import application Base metadata, models, and settings
from app.database.base import Base
import app.models  # Ensures all ORM models are registered on Base.metadata
from app.core.config import settings

# Alembic Config object
config = context.config

# Interpret the config file for Python logging
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

# Target metadata for autogenerate support
target_metadata = Base.metadata


def run_migrations_offline() -> None:
    """Run migrations in 'offline' mode.

    Configures the context with just a URL and emits SQL to script output.
    """
    url = str(settings.SQLALCHEMY_DATABASE_URI)
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        include_object=alembic_helpers.include_object,
        process_revision_directives=alembic_helpers.writer,
        render_item=alembic_helpers.render_item,
    )

    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    """Run migrations in 'online' mode.

    Reuses the configured SQLAlchemy engine with pool_pre_ping and masked credentials.
    """
    from app.database.session import engine

    with engine.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            include_object=alembic_helpers.include_object,
            process_revision_directives=alembic_helpers.writer,
            render_item=alembic_helpers.render_item,
        )

        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
