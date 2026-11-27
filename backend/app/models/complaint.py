"""CivicPulse - Complaint ORM Model.

Stores civic problem reports filed by citizens, including spatial coordinates
(PostGIS Point SRID 4326), reference identifier, category, status, and photo attachments.
"""

from datetime import datetime
import enum
from typing import Optional
from sqlalchemy import (
    String,
    Integer,
    Float,
    Text,
    DateTime,
    ForeignKey,
    Enum as SAEnum,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from geoalchemy2 import Geometry

from app.database.base import Base


class ComplaintCategory(str, enum.Enum):
    """Standardized civic problem domains."""
    POTHOLE = "Pothole"
    GARBAGE = "Garbage"
    STREETLIGHT = "Broken Streetlight"
    WATER_LEAKAGE = "Water Leakage"
    DRAINAGE = "Drainage"
    OTHER = "Other"


class ComplaintStatus(str, enum.Enum):
    """Lifecycle statuses for complaint resolution."""
    PENDING = "PENDING"
    UNDER_REVIEW = "UNDER_REVIEW"
    IN_PROGRESS = "IN_PROGRESS"
    RESOLVED = "RESOLVED"
    REJECTED = "REJECTED"


class DuplicateStatus(str, enum.Enum):
    """Lifecycle statuses for duplicate relationship."""
    NONE = "NONE"
    SUSPECTED = "SUSPECTED"
    CONFIRMED = "CONFIRMED"
    DISMISSED = "DISMISSED"


class PriorityLevel(str, enum.Enum):
    """Urgency priority tiers."""
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"
    CRITICAL = "CRITICAL"


class Complaint(Base):
    """SQLAlchemy ORM model representing citizen-submitted complaints."""

    __tablename__ = "complaints"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True, autoincrement=True)
    complaint_id: Mapped[str] = mapped_column(String(32), unique=True, index=True, nullable=False)
    citizen_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    title: Mapped[str] = mapped_column(String(150), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    category: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    location: Mapped[str] = mapped_column(String(255), nullable=False)

    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)

    # PostGIS Spatial Point (SRID 4326 WGS 84)
    coordinates = mapped_column(
        Geometry(geometry_type="POINT", srid=4326, spatial_index=True),
        nullable=True,
    )

    ward_number: Mapped[Optional[int]] = mapped_column(Integer, nullable=True, index=True)
    image_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)

    status: Mapped[str] = mapped_column(
        String(30),
        default=ComplaintStatus.PENDING.value,
        nullable=False,
        index=True,
    )

    # Officer assignment & resolution notes
    assigned_officer_id: Mapped[Optional[int]] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    resolution_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    # Urgency & Priority Intelligence
    urgency_score: Mapped[float] = mapped_column(
        Float,
        default=25.0,
        server_default="25.0",
        nullable=False,
    )
    priority: Mapped[str] = mapped_column(
        String(20),
        default="LOW",
        server_default="LOW",
        nullable=False,
        index=True,
    )

    # Duplicate Intelligence
    duplicate_status: Mapped[str] = mapped_column(
        String(20),
        default="NONE",
        server_default="NONE",
        nullable=False,
        index=True,
    )
    duplicate_of_id: Mapped[Optional[int]] = mapped_column(
        Integer,
        ForeignKey("complaints.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    duplicate_score: Mapped[Optional[float]] = mapped_column(
        Float,
        nullable=True,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    # Relationships to users
    citizen = relationship("User", foreign_keys=[citizen_id], backref="complaints")
    assigned_officer = relationship("User", foreign_keys=[assigned_officer_id], backref="assigned_complaints")

    # Duplicate relationships
    duplicate_of = relationship(
        "Complaint",
        remote_side=[id],
        foreign_keys=[duplicate_of_id],
        backref="suspected_duplicates",
    )

    def __repr__(self) -> str:
        return f"<Complaint(id={self.id}, complaint_id='{self.complaint_id}', category='{self.category}', status='{self.status}')>"
