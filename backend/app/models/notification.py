"""CivicPulse - Notification ORM Model.

Stores in-app notifications generated for citizens upon complaint status transitions,
review assignments, and municipal alerts.
"""

from datetime import datetime
from typing import Optional
import enum
from sqlalchemy import String, Integer, Text, Boolean, DateTime, ForeignKey, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base


class NotificationType(str, enum.Enum):
    """Categories of in-app notifications."""
    STATUS_UPDATE = "STATUS_UPDATE"
    COMPLAINT_FILED = "COMPLAINT_FILED"
    OFFICER_ASSIGNED = "OFFICER_ASSIGNED"
    SYSTEM_ALERT = "SYSTEM_ALERT"


class Notification(Base):
    """In-app citizen notification record."""

    __tablename__ = "notifications"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    complaint_id: Mapped[Optional[int]] = mapped_column(
        Integer,
        ForeignKey("complaints.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )

    title: Mapped[str] = mapped_column(String(150), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    notification_type: Mapped[str] = mapped_column(
        String(50),
        default=NotificationType.STATUS_UPDATE.value,
        nullable=False,
        index=True,
    )
    is_read: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, index=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    # Relationships
    user = relationship("User", backref="notifications")
    complaint = relationship("Complaint")

    def __repr__(self) -> str:
        return f"<Notification(id={self.id}, user_id={self.user_id}, title='{self.title}', is_read={self.is_read})>"
