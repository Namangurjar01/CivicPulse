"""CivicPulse - Officer Service Layer.

Provides business logic for officer dashboard metrics, assigned grievance
queries, status transitions, role validation, and administrator assignment workflows.
"""

import math
from datetime import datetime
from typing import Optional, List, Tuple
from fastapi import HTTPException, status
from sqlalchemy import select, func, or_, desc, asc
from sqlalchemy.orm import Session, joinedload

from app.models.user import User, UserRole
from app.models.complaint import Complaint, ComplaintStatus
from app.models.notification import NotificationType
from app.schemas.complaint import ComplaintOut
from app.schemas.officer import (
    OfficerStats,
    OfficerDetails,
    OfficerDashboardOverview,
    OfficerComplaintListResponse,
    OfficerListItem,
)
from app.services.notification_service import (
    create_notification,
    record_status_transition,
)


def to_complaint_out(c: Complaint) -> ComplaintOut:
    """Transform SQLAlchemy Complaint ORM instance into ComplaintOut schema."""
    return ComplaintOut(
        id=c.id,
        complaint_id=c.complaint_id,
        citizen_id=c.citizen_id,
        title=c.title,
        description=c.description,
        category=c.category,
        location=c.location,
        latitude=c.latitude,
        longitude=c.longitude,
        ward_number=c.ward_number,
        image_url=c.image_url,
        status=c.status,
        assigned_officer_id=c.assigned_officer_id,
        assigned_officer_name=c.assigned_officer.full_name if c.assigned_officer else None,
        assigned_officer_department=c.assigned_officer.department if c.assigned_officer else None,
        resolution_notes=c.resolution_notes,
        urgency_score=getattr(c, "urgency_score", 25.0) or 25.0,
        priority=getattr(c, "priority", "LOW") or "LOW",
        duplicate_status=getattr(c, "duplicate_status", "NONE") or "NONE",
        duplicate_of_id=getattr(c, "duplicate_of_id", None),
        duplicate_of_ref=c.duplicate_of.complaint_id if getattr(c, "duplicate_of", None) else None,
        duplicate_score=getattr(c, "duplicate_score", None),
        created_at=c.created_at,
        updated_at=c.updated_at,
        citizen_name=c.citizen.full_name if c.citizen else None,
    )


def get_officer_overview(db: Session, officer: User) -> OfficerDashboardOverview:
    """Calculate aggregate counts and retrieve recent complaints for the officer."""
    is_admin = officer.role == UserRole.ADMIN

    # Base query filter
    base_filter = []
    if not is_admin:
        base_filter.append(Complaint.assigned_officer_id == officer.id)

    # 1. Calculate status counts
    def count_status(target_status: Optional[str] = None) -> int:
        query = select(func.count(Complaint.id))
        if base_filter:
            query = query.where(*base_filter)
        if target_status:
            query = query.where(Complaint.status == target_status)
        return db.execute(query).scalar() or 0

    total_assigned = count_status(None)
    pending = count_status(ComplaintStatus.PENDING.value)
    under_review = count_status(ComplaintStatus.UNDER_REVIEW.value)
    in_progress = count_status(ComplaintStatus.IN_PROGRESS.value)
    resolved = count_status(ComplaintStatus.RESOLVED.value)
    rejected = count_status(ComplaintStatus.REJECTED.value)

    stats = OfficerStats(
        total_assigned=total_assigned,
        pending=pending,
        under_review=under_review,
        in_progress=in_progress,
        resolved=resolved,
        rejected=rejected,
    )

    # 2. Fetch up to 5 recent complaints
    recent_query = select(Complaint)
    if base_filter:
        recent_query = recent_query.where(*base_filter)
    recent_query = recent_query.order_by(Complaint.created_at.desc()).limit(5)
    recent_complaints = db.execute(recent_query).scalars().all()

    return OfficerDashboardOverview(
        officer=OfficerDetails.model_validate(officer),
        stats=stats,
        recent_assigned_complaints=[to_complaint_out(c) for c in recent_complaints],
    )


def get_officer_complaints(
    db: Session,
    officer: User,
    search: Optional[str] = None,
    category: Optional[str] = None,
    status_filter: Optional[str] = None,
    sort_order: str = "newest",
    page: int = 1,
    page_size: int = 10,
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    priority: Optional[str] = None,
    duplicate_status: Optional[str] = None,
) -> OfficerComplaintListResponse:
    """Search, filter, sort, and paginate complaints assigned to the officer."""
    is_admin = officer.role == UserRole.ADMIN

    filters = []
    if not is_admin:
        filters.append(Complaint.assigned_officer_id == officer.id)

    if search and search.strip():
        term = f"%{search.strip()}%"
        filters.append(
            or_(
                Complaint.complaint_id.ilike(term),
                Complaint.title.ilike(term),
                Complaint.location.ilike(term),
            )
        )

    if category and category.strip() and category.upper() != "ALL":
        filters.append(Complaint.category == category.strip())

    if status_filter and status_filter.strip() and status_filter.upper() != "ALL":
        filters.append(Complaint.status == status_filter.strip().upper())

    if start_date:
        filters.append(Complaint.created_at >= start_date)

    if end_date:
        filters.append(Complaint.created_at <= end_date)

    if priority and priority.strip() and priority.upper() != "ALL":
        filters.append(Complaint.priority == priority.strip().upper())

    if duplicate_status and duplicate_status.strip() and duplicate_status.upper() != "ALL":
        filters.append(Complaint.duplicate_status == duplicate_status.strip().upper())

    # Count total matching
    count_stmt = select(func.count(Complaint.id)).where(*filters)
    total_count = db.execute(count_stmt).scalar() or 0

    # Apply sorting and eager-load relationships to avoid N+1 queries
    query = (
        select(Complaint)
        .options(
            joinedload(Complaint.citizen),
            joinedload(Complaint.assigned_officer),
            joinedload(Complaint.duplicate_of),
        )
        .where(*filters)
    )
    if sort_order.lower() == "oldest":
        query = query.order_by(asc(Complaint.created_at))
    else:
        query = query.order_by(desc(Complaint.created_at))

    # Paginate
    safe_page = max(1, page)
    safe_page_size = max(1, min(page_size, 100))
    offset = (safe_page - 1) * safe_page_size
    query = query.offset(offset).limit(safe_page_size)

    items = db.execute(query).scalars().all()
    total_pages = math.ceil(total_count / safe_page_size) if total_count > 0 else 1

    return OfficerComplaintListResponse(
        items=[to_complaint_out(c) for c in items],
        total=total_count,
        page=safe_page,
        page_size=safe_page_size,
        total_pages=total_pages,
    )


def get_officer_complaint_by_ref(db: Session, officer: User, complaint_ref: str) -> Complaint:
    """Retrieve complaint ensuring assignment authorization for officers."""
    stmt = (
        select(Complaint)
        .options(
            joinedload(Complaint.citizen),
            joinedload(Complaint.assigned_officer),
            joinedload(Complaint.duplicate_of),
        )
        .where(
            or_(
                Complaint.complaint_id == complaint_ref,
                Complaint.id == int(complaint_ref) if complaint_ref.isdigit() else False,
            )
        )
    )
    complaint = db.execute(stmt).scalar_one_or_none()

    if not complaint:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Complaint '{complaint_ref}' was not found.",
        )

    # Enforce assignment check: officers can only access complaints assigned to them
    if officer.role == UserRole.OFFICER and complaint.assigned_officer_id != officer.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Access forbidden: Complaint '{complaint_ref}' is not assigned to you.",
        )

    return complaint


def update_officer_complaint_status(
    db: Session,
    officer: User,
    complaint_ref: str,
    to_status: str,
    remarks: Optional[str] = None,
    resolution_notes: Optional[str] = None,
) -> Complaint:
    """Update status of an assigned complaint with audit trail and citizen alert."""
    complaint = get_officer_complaint_by_ref(db, officer=officer, complaint_ref=complaint_ref)

    # Valid status lifecycle transitions check
    valid_statuses = [s.value for s in ComplaintStatus]
    if to_status not in valid_statuses:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Invalid status '{to_status}'. Must be one of {valid_statuses}.",
        )

    if to_status == ComplaintStatus.REJECTED.value and (not remarks or not remarks.strip()):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="A mandatory rejection reason must be provided when rejecting a complaint.",
        )

    # Record status transition (generates history + citizen notification)
    record_status_transition(
        db=db,
        complaint=complaint,
        to_status=to_status,
        remarks=remarks,
        changed_by_user=officer,
        resolution_notes=resolution_notes,
    )

    db.refresh(complaint)
    return complaint


def assign_complaint_to_officer(
    db: Session,
    admin: User,
    complaint_ref: str,
    officer_id: int,
    notes: Optional[str] = None,
) -> Complaint:
    """Allow Administrator to assign or reassign a complaint to a municipal field officer."""
    if admin.role != UserRole.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access forbidden: Only Municipal Administrators can assign complaints.",
        )

    # Verify target officer exists and is an OFFICER or ADMIN
    target_officer = db.execute(select(User).where(User.id == officer_id)).scalar_one_or_none()
    if not target_officer:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Target officer with ID {officer_id} was not found.",
        )
    if target_officer.role not in (UserRole.OFFICER, UserRole.ADMIN):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"User '{target_officer.full_name}' cannot be assigned complaints (role: {target_officer.role.value}).",
        )

    # Fetch complaint
    stmt = (
        select(Complaint)
        .options(
            joinedload(Complaint.citizen),
            joinedload(Complaint.assigned_officer),
            joinedload(Complaint.duplicate_of),
        )
        .where(
            or_(
                Complaint.complaint_id == complaint_ref,
                Complaint.id == int(complaint_ref) if complaint_ref.isdigit() else False,
            )
        )
    )
    complaint = db.execute(stmt).scalar_one_or_none()
    if not complaint:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Complaint '{complaint_ref}' was not found.",
        )

    previous_officer_id = complaint.assigned_officer_id
    complaint.assigned_officer_id = target_officer.id

    # If currently PENDING, transition to UNDER_REVIEW
    if complaint.status == ComplaintStatus.PENDING.value:
        record_status_transition(
            db=db,
            complaint=complaint,
            to_status=ComplaintStatus.UNDER_REVIEW.value,
            remarks=f"Assigned to {target_officer.full_name} ({target_officer.department or 'Field Operations'})" + (f". Note: {notes}" if notes else ""),
            changed_by_user=admin,
        )
    else:
        # Just record an assignment audit entry in history
        history_remarks = f"Assigned to {target_officer.full_name} ({target_officer.department or 'Field Operations'})"
        if notes:
            history_remarks += f". Note: {notes}"
        from app.models.complaint_history import ComplaintStatusHistory
        history = ComplaintStatusHistory(
            complaint_id=complaint.id,
            from_status=complaint.status,
            to_status=complaint.status,
            remarks=history_remarks,
            changed_by_id=admin.id,
        )
        db.add(history)
        db.commit()

    db.refresh(complaint)

    # Send citizen notification
    create_notification(
        db=db,
        user_id=complaint.citizen_id,
        title=f"Officer Assigned - {complaint.complaint_id}",
        message=f"Field Officer {target_officer.full_name} ({target_officer.department or 'Bhopal Municipal Corporation'}) has been assigned to inspect and resolve your complaint {complaint.complaint_id}.",
        complaint_id=complaint.id,
        notification_type=NotificationType.OFFICER_ASSIGNED.value,
    )

    # Send officer notification
    create_notification(
        db=db,
        user_id=target_officer.id,
        title=f"New Grievance Assigned - {complaint.complaint_id}",
        message=f"You have been assigned complaint {complaint.complaint_id} ({complaint.title}) located at {complaint.location} (Ward {complaint.ward_number or 'N/A'}).",
        complaint_id=complaint.id,
        notification_type=NotificationType.OFFICER_ASSIGNED.value,
    )

    return complaint


def list_active_officers(db: Session) -> List[OfficerListItem]:
    """Return all active field officers for assignment selection."""
    stmt = (
        select(User)
        .where(User.role.in_([UserRole.OFFICER, UserRole.ADMIN]), User.is_active.is_(True))
        .order_by(User.full_name.asc())
    )
    users = db.execute(stmt).scalars().all()
    return [OfficerListItem.model_validate(u) for u in users]
