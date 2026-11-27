"""CivicPulse - Notification Pydantic Schemas.

Data models for citizen in-app notifications and unread counters.
"""

from datetime import datetime
from typing import Optional
from pydantic import BaseModel


class NotificationOut(BaseModel):
    """Notification item displayed in user notification center."""
    id: int
    user_id: int
    complaint_id: Optional[int] = None
    complaint_ref: Optional[str] = None
    title: str
    message: str
    notification_type: str
    is_read: bool
    created_at: datetime

    class Config:
        from_attributes = True


class UnreadCountResponse(BaseModel):
    """Payload returning badge unread count."""
    unread_count: int


class MarkAllReadResponse(BaseModel):
    """Response confirming mass notification read action."""
    message: str
    marked_count: int
