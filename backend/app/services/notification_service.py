"""CivicPulse - In-App Notification & Status Transition Service.

Generates real-time in-app notifications upon complaint lifecycle events,
maintains audit history trails, and manages citizen notification status.
"""

from typing import List, Optional, Dict, Any
from sqlalchemy import select, update, func
from sqlalchemy.orm import Session

from app.models.notification import Notification, NotificationType
from app.models.complaint import Complaint, ComplaintStatus
from app.models.complaint_history import ComplaintStatusHistory
from app.models.user import User


def create_notification(
    db: Session,
    user_id: int,
    title: str,
    message: str,
    complaint_id: Optional[int] = None,
    notification_type: str = NotificationType.STATUS_UPDATE.value,
) -> Notification:
    """Create and persist an in-app citizen notification."""
    notif = Notification(
        user_id=user_id,
        complaint_id=complaint_id,
        title=title,
        message=message,
        notification_type=notification_type,
        is_read=False,
    )
    db.add(notif)
    db.commit()
    db.refresh(notif)
    return notif


def get_user_notifications(db: Session, user_id: int, limit: int = 50) -> List[Notification]:
    """Retrieve notifications for a user, newest first."""
    stmt = (
        select(Notification)
        .where(Notification.user_id == user_id)
        .order_by(Notification.created_at.desc())
        .limit(limit)
    )
    return list(db.execute(stmt).scalars().all())


def get_unread_count(db: Session, user_id: int) -> int:
    """Count unread notifications for a user."""
    stmt = select(func.count(Notification.id)).where(
        Notification.user_id == user_id,
        Notification.is_read.is_(False),
    )
    return db.execute(stmt).scalar() or 0


def mark_notification_read(db: Session, notification_id: int, user_id: int) -> Optional[Notification]:
    """Mark a specific notification as read, enforcing user ownership."""
    stmt = select(Notification).where(
        Notification.id == notification_id,
        Notification.user_id == user_id,
    )
    notif = db.execute(stmt).scalar_one_or_none()
    if notif:
        notif.is_read = True
        db.add(notif)
        db.commit()
        db.refresh(notif)
    return notif


def mark_all_notifications_read(db: Session, user_id: int) -> int:
    """Mark all unread notifications for a user as read."""
    stmt = (
        update(Notification)
        .where(Notification.user_id == user_id, Notification.is_read.is_(False))
        .values(is_read=True)
    )
    result = db.execute(stmt)
    db.commit()
    return result.rowcount or 0


def record_status_transition(
    db: Session,
    complaint: Complaint,
    to_status: str,
    remarks: Optional[str] = None,
    changed_by_user: Optional[User] = None,
    resolution_notes: Optional[str] = None,
) -> ComplaintStatusHistory:
    """Record status transition in audit history and notify the citizen."""
    from_status = complaint.status

    # 1. Create history audit entry
    history = ComplaintStatusHistory(
        complaint_id=complaint.id,
        from_status=from_status,
        to_status=to_status,
        remarks=remarks,
        changed_by_id=changed_by_user.id if changed_by_user else None,
    )
    db.add(history)

    # 2. Update complaint status & optional resolution notes
    complaint.status = to_status
    if resolution_notes:
        complaint.resolution_notes = resolution_notes
    db.add(complaint)
    db.commit()
    db.refresh(history)
    db.refresh(complaint)

    # 3. Generate tailored notification for the citizen
    ref = complaint.complaint_id
    title_map = {
        ComplaintStatus.PENDING.value: "Grievance Registered",
        ComplaintStatus.UNDER_REVIEW.value: "Complaint Under Review",
        ComplaintStatus.IN_PROGRESS.value: "Work in Progress",
        ComplaintStatus.RESOLVED.value: "Grievance Resolved",
        ComplaintStatus.REJECTED.value: "Complaint Status Update",
    }
    title = title_map.get(to_status, f"Complaint Status: {to_status}")

    if to_status == ComplaintStatus.UNDER_REVIEW.value:
        msg = f"Your grievance ({ref}) is currently under review by municipal field engineers for Ward {complaint.ward_number or 23}."
    elif to_status == ComplaintStatus.IN_PROGRESS.value:
        msg = f"Field work has commenced on complaint {ref}. Field engineers have been dispatched to {complaint.location}."
    elif to_status == ComplaintStatus.RESOLVED.value:
        msg = f"Good news! Your complaint {ref} ({complaint.title}) has been verified and resolved by the municipal department."
        if resolution_notes:
            msg += f" Resolution: {resolution_notes}"
    elif to_status == ComplaintStatus.REJECTED.value:
        msg = f"Your complaint {ref} could not be resolved. Reason: {remarks or 'Does not fall within municipal jurisdiction.'}"
    else:
        msg = f"Complaint {ref} status changed from {from_status} to {to_status}."

    if remarks and to_status != ComplaintStatus.REJECTED.value:
        msg += f" Note: {remarks}"

    create_notification(
        db=db,
        user_id=complaint.citizen_id,
        title=title,
        message=msg,
        complaint_id=complaint.id,
        notification_type=NotificationType.STATUS_UPDATE.value,
    )

    return history


def get_complaint_history(db: Session, complaint_id: int) -> List[ComplaintStatusHistory]:
    """Retrieve chronologically ordered status transitions for a complaint."""
    stmt = (
        select(ComplaintStatusHistory)
        .where(ComplaintStatusHistory.complaint_id == complaint_id)
        .order_by(ComplaintStatusHistory.created_at.asc())
    )
    return list(db.execute(stmt).scalars().all())
