"""CivicPulse - In-App Notification Endpoints.

Provides endpoints for users to fetch notifications, check unread badge count,
and mark notifications as read.
"""

from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_db, get_current_active_user
from app.models.user import User
from app.schemas.notification import (
    NotificationOut,
    UnreadCountResponse,
    MarkAllReadResponse,
)
from app.services.notification_service import (
    get_user_notifications,
    get_unread_count,
    mark_notification_read,
    mark_all_notifications_read,
)

router = APIRouter()


@router.get(
    "/",
    response_model=List[NotificationOut],
    summary="Get user notifications",
    description="Returns list of in-app notifications for the logged-in user, newest first.",
)
def list_notifications(
    limit: int = 50,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """Retrieve notifications for the authenticated user."""
    notifs = get_user_notifications(db, user_id=current_user.id, limit=limit)
    out = []
    for n in notifs:
        item = NotificationOut(
            id=n.id,
            user_id=n.user_id,
            complaint_id=n.complaint_id,
            complaint_ref=n.complaint.complaint_id if n.complaint else None,
            title=n.title,
            message=n.message,
            notification_type=n.notification_type,
            is_read=n.is_read,
            created_at=n.created_at,
        )
        out.append(item)
    return out


@router.get(
    "/unread-count",
    response_model=UnreadCountResponse,
    summary="Get unread notifications count",
    description="Returns the count of unread notifications for badge rendering.",
)
def get_unread_notification_count(
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """Count unread notifications for the current user."""
    count = get_unread_count(db, user_id=current_user.id)
    return UnreadCountResponse(unread_count=count)


@router.patch(
    "/{notification_id}/read",
    response_model=NotificationOut,
    summary="Mark single notification as read",
    description="Updates read status for a specific notification owned by the caller.",
)
def read_notification(
    notification_id: int,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """Mark a notification as read with ownership validation."""
    notif = mark_notification_read(db, notification_id=notification_id, user_id=current_user.id)
    if not notif:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Notification #{notification_id} was not found for your account.",
        )
    return NotificationOut(
        id=notif.id,
        user_id=notif.user_id,
        complaint_id=notif.complaint_id,
        complaint_ref=notif.complaint.complaint_id if notif.complaint else None,
        title=notif.title,
        message=notif.message,
        notification_type=notif.notification_type,
        is_read=notif.is_read,
        created_at=notif.created_at,
    )


@router.post(
    "/mark-all-read",
    response_model=MarkAllReadResponse,
    summary="Mark all user notifications as read",
    description="Clears unread status on all notifications for the authenticated user.",
)
def read_all_notifications(
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """Mark all unread notifications as read."""
    count = mark_all_notifications_read(db, user_id=current_user.id)
    return MarkAllReadResponse(
        message="All notifications marked as read.",
        marked_count=count,
    )
