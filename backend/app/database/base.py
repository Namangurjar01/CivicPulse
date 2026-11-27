"""CivicPulse - Declarative Base Module.

Provides the SQLAlchemy declarative Base for all database models.
"""

from sqlalchemy.orm import DeclarativeBase


class Base(DeclarativeBase):
    """Base class for all SQLAlchemy ORM models."""
    pass
