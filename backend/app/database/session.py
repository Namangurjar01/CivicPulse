"""CivicPulse - Database Session and Connection Lifecycle.

Manages the SQLAlchemy engine, SessionLocal factory, and scoped session
dependency injection with guaranteed cleanup.
"""

import os
from typing import Generator
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, Session
from app.core.config import settings

# 8. Configure Psycopg pure-Python implementation and PostgreSQL bin PATH on Windows
if "PSYCOPG_IMPL" not in os.environ:
    os.environ["PSYCOPG_IMPL"] = "python"

_pg_bin = r"C:\Program Files\PostgreSQL\19\bin"
if os.path.exists(_pg_bin) and _pg_bin not in os.environ.get("PATH", ""):
    os.environ["PATH"] = _pg_bin + os.pathsep + os.environ.get("PATH", "")

# 4. Configure SQLAlchemy engine with pool_pre_ping=True
# hide_parameters=True ensures credentials and sensitive parameters are masked in logs
engine = create_engine(
    settings.SQLALCHEMY_DATABASE_URI,
    pool_pre_ping=True,
    hide_parameters=True,
)

# 5. Create SessionLocal using sessionmaker with autocommit=False and autoflush=False
SessionLocal = sessionmaker(
    bind=engine,
    autocommit=False,
    autoflush=False,
)


# 6. Implement get_db() as a proper yield-based session dependency with guaranteed cleanup
def get_db() -> Generator[Session, None, None]:
    """Provide a transactional database session per request and guarantee cleanup."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
