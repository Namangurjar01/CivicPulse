"""CivicPulse - Administrator Service Layer.

Provides citywide grievance monitoring, municipal KPI calculations,
performance intelligence, and user role administration from PostgreSQL.
"""

import math
from datetime import datetime
from typing import Optional, List, Dict, Any
from fastapi import HTTPException, status
from sqlalchemy import select, func, or_, desc, asc
from sqlalchemy.orm import Session, joinedload

from app.core.security import get_password_hash
from app.models.user import User, UserRole
from app.models.complaint import Complaint, ComplaintStatus
from app.models.complaint_history import ComplaintStatusHistory
from app.schemas.complaint import ComplaintOut
from app.schemas.admin import (
    AdminOverviewStats,
    CategoryDistributionItem,
    WardDistributionItem,
    OfficerWorkloadItem,
    TimelineDataPoint,
    AdminPerformanceMetrics,
    AdminDashboardResponse,
    AdminUserOut,
    AdminUserListResponse,
    OfficerCreateRequest,
    OfficerUpdateRequest,
    AdminComplaintListResponse,
)
from app.services.officer_service import to_complaint_out


def get_admin_overview_stats(db: Session) -> AdminOverviewStats:
    """Query live PostgreSQL aggregates for complaints and platform users."""
    def count_complaints(target_status: Optional[str] = None) -> int:
        q = select(func.count(Complaint.id))
        if target_status:
            q = q.where(Complaint.status == target_status)
        return db.execute(q).scalar() or 0

    total_complaints = count_complaints(None)
    pending_complaints = count_complaints(ComplaintStatus.PENDING.value)
    under_review_complaints = count_complaints(ComplaintStatus.UNDER_REVIEW.value)
    in_progress_complaints = count_complaints(ComplaintStatus.IN_PROGRESS.value)
    resolved_complaints = count_complaints(ComplaintStatus.RESOLVED.value)
    rejected_complaints = count_complaints(ComplaintStatus.REJECTED.value)

    # User counts
    q_citizens = select(func.count(User.id)).where(User.role == UserRole.CITIZEN)
    total_citizens = db.execute(q_citizens).scalar() or 0

    q_officers = select(func.count(User.id)).where(User.role == UserRole.OFFICER)
    total_officers = db.execute(q_officers).scalar() or 0

    q_active_officers = select(func.count(User.id)).where(
        User.role == UserRole.OFFICER,
        User.is_active.is_(True),
    )
    active_officers = db.execute(q_active_officers).scalar() or 0

    return AdminOverviewStats(
        total_complaints=total_complaints,
        pending_complaints=pending_complaints,
        under_review_complaints=under_review_complaints,
        in_progress_complaints=in_progress_complaints,
        resolved_complaints=resolved_complaints,
        rejected_complaints=rejected_complaints,
        total_citizens=total_citizens,
        total_officers=total_officers,
        active_officers=active_officers,
    )


def get_admin_performance_metrics(db: Session) -> AdminPerformanceMetrics:
    """Compute citywide resolution efficiency, distributions, and officer workloads."""
    stats = get_admin_overview_stats(db)
    total = stats.total_complaints
    resolved = stats.resolved_complaints

    # 1. Resolution rate
    resolution_rate = round((resolved / total * 100.0), 2) if total > 0 else 0.0

    # 2. Average resolution time in hours
    # Query complaints that have status RESOLVED and calculate duration
    avg_hours_stmt = (
        select(
            func.avg(
                func.extract('epoch', Complaint.updated_at - Complaint.created_at) / 3600.0
            )
        )
        .where(Complaint.status == ComplaintStatus.RESOLVED.value)
    )
    avg_hours_val = db.execute(avg_hours_stmt).scalar()
    avg_resolution_hours = round(float(avg_hours_val), 1) if avg_hours_val is not None else None

    # 3. Complaints over time (grouped by date)
    date_stmt = (
        select(
            func.to_char(Complaint.created_at, 'YYYY-MM-DD').label('date_str'),
            func.count(Complaint.id).label('cnt'),
        )
        .group_by('date_str')
        .order_by('date_str')
    )
    timeline_rows = db.execute(date_stmt).all()
    complaints_over_time = [
        TimelineDataPoint(date=r.date_str, count=r.cnt) for r in timeline_rows
    ]

    # 4. Category distribution
    cat_stmt = (
        select(
            Complaint.category,
            func.count(Complaint.id).label('cnt'),
        )
        .group_by(Complaint.category)
        .order_by(desc('cnt'))
    )
    cat_rows = db.execute(cat_stmt).all()
    category_distribution = [
        CategoryDistributionItem(
            category=r.category,
            count=r.cnt,
            percentage=round((r.cnt / total * 100.0), 1) if total > 0 else 0.0,
        )
        for r in cat_rows
    ]

    # 5. Ward distribution
    ward_stmt = (
        select(
            Complaint.ward_number,
            func.count(Complaint.id).label('cnt'),
        )
        .where(Complaint.ward_number.isnot(None))
        .group_by(Complaint.ward_number)
        .order_by(Complaint.ward_number)
    )
    ward_rows = db.execute(ward_stmt).all()
    ward_distribution = [
        WardDistributionItem(ward_number=r.ward_number, count=r.cnt)
        for r in ward_rows
    ]

    # 6. Officer workload and performance
    officers_stmt = (
        select(User)
        .where(User.role.in_([UserRole.OFFICER, UserRole.ADMIN]))
        .order_by(User.full_name.asc())
    )
    all_officers = db.execute(officers_stmt).scalars().all()

    officer_workloads = []
    for off in all_officers:
        assigned_q = (
            select(
                Complaint.status,
                func.count(Complaint.id).label('cnt'),
            )
            .where(Complaint.assigned_officer_id == off.id)
            .group_by(Complaint.status)
        )
        status_counts = dict(db.execute(assigned_q).all())

        total_assigned = sum(status_counts.values())
        officer_workloads.append(
            OfficerWorkloadItem(
                officer_id=off.id,
                officer_name=off.full_name,
                email=off.email,
                department=off.department,
                ward_number=off.ward_number,
                total_assigned=total_assigned,
                pending=status_counts.get(ComplaintStatus.PENDING.value, 0),
                under_review=status_counts.get(ComplaintStatus.UNDER_REVIEW.value, 0),
                in_progress=status_counts.get(ComplaintStatus.IN_PROGRESS.value, 0),
                resolved=status_counts.get(ComplaintStatus.RESOLVED.value, 0),
                rejected=status_counts.get(ComplaintStatus.REJECTED.value, 0),
                is_active=off.is_active,
            )
        )

    return AdminPerformanceMetrics(
        resolution_rate=resolution_rate,
        avg_resolution_hours=avg_resolution_hours,
        complaints_over_time=complaints_over_time,
        category_distribution=category_distribution,
        ward_distribution=ward_distribution,
        officer_workloads=officer_workloads,
    )


def get_admin_dashboard(db: Session) -> AdminDashboardResponse:
    """Aggregate overview stats, performance intelligence, and recent complaints."""
    stats = get_admin_overview_stats(db)
    performance = get_admin_performance_metrics(db)

    # 5 Most recent complaints across the city with eager loaded relations
    recent_stmt = (
        select(Complaint)
        .options(
            joinedload(Complaint.citizen),
            joinedload(Complaint.assigned_officer),
            joinedload(Complaint.duplicate_of),
        )
        .order_by(Complaint.created_at.desc())
        .limit(5)
    )
    recent_complaints = db.execute(recent_stmt).scalars().all()

    return AdminDashboardResponse(
        stats=stats,
        performance=performance,
        recent_complaints=[to_complaint_out(c) for c in recent_complaints],
    )


def get_admin_complaints(
    db: Session,
    search: Optional[str] = None,
    category: Optional[str] = None,
    status_filter: Optional[str] = None,
    ward_number: Optional[int] = None,
    sort_order: str = "newest",
    page: int = 1,
    page_size: int = 10,
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    priority: Optional[str] = None,
    duplicate_status: Optional[str] = None,
) -> AdminComplaintListResponse:
    """Query, filter, and paginate citywide complaints for administrative monitoring."""
    filters = []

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

    if ward_number is not None:
        filters.append(Complaint.ward_number == ward_number)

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

    # Sorting and eager-load relations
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

    # Pagination
    safe_page = max(1, page)
    safe_page_size = max(1, min(page_size, 100))
    offset = (safe_page - 1) * safe_page_size
    query = query.offset(offset).limit(safe_page_size)

    items = db.execute(query).scalars().all()
    total_pages = math.ceil(total_count / safe_page_size) if total_count > 0 else 1

    return AdminComplaintListResponse(
        items=[to_complaint_out(c) for c in items],
        total=total_count,
        page=safe_page,
        page_size=safe_page_size,
        total_pages=total_pages,
    )


def get_admin_users(
    db: Session,
    search: Optional[str] = None,
    role_filter: Optional[str] = None,
    status_filter: Optional[str] = None,
    page: int = 1,
    page_size: int = 10,
) -> AdminUserListResponse:
    """Retrieve and paginate platform users with role filters and workload tallies."""
    filters = []

    if search and search.strip():
        term = f"%{search.strip()}%"
        filters.append(
            or_(
                User.full_name.ilike(term),
                User.email.ilike(term),
                User.phone_number.ilike(term),
                User.department.ilike(term),
            )
        )

    if role_filter and role_filter.strip() and role_filter.upper() != "ALL":
        filters.append(User.role == role_filter.strip().upper())

    if status_filter and status_filter.strip() and status_filter.upper() != "ALL":
        if status_filter.lower() == "active":
            filters.append(User.is_active.is_(True))
        elif status_filter.lower() == "inactive":
            filters.append(User.is_active.is_(False))

    # Total matching users
    count_stmt = select(func.count(User.id)).where(*filters)
    total_count = db.execute(count_stmt).scalar() or 0

    safe_page = max(1, page)
    safe_page_size = max(1, min(page_size, 100))
    offset = (safe_page - 1) * safe_page_size

    users_stmt = (
        select(User)
        .where(*filters)
        .order_by(desc(User.created_at))
        .offset(offset)
        .limit(safe_page_size)
    )
    users = db.execute(users_stmt).scalars().all()

    # Calculate complaint counts for each user
    items = []
    for u in users:
        if u.role == UserRole.OFFICER:
            cnt_stmt = select(func.count(Complaint.id)).where(Complaint.assigned_officer_id == u.id)
        else:
            cnt_stmt = select(func.count(Complaint.id)).where(Complaint.citizen_id == u.id)
        c_count = db.execute(cnt_stmt).scalar() or 0

        items.append(
            AdminUserOut(
                id=u.id,
                full_name=u.full_name,
                email=u.email,
                role=u.role.value if hasattr(u.role, 'value') else str(u.role),
                phone_number=u.phone_number,
                ward_number=u.ward_number,
                department=u.department,
                is_active=u.is_active,
                created_at=u.created_at,
                complaints_count=c_count,
            )
        )

    total_pages = math.ceil(total_count / safe_page_size) if total_count > 0 else 1

    return AdminUserListResponse(
        items=items,
        total=total_count,
        page=safe_page,
        page_size=safe_page_size,
        total_pages=total_pages,
    )


def create_officer_account(
    db: Session,
    req: OfficerCreateRequest,
    admin_user: User,
) -> User:
    """Create a new municipal field officer account (strictly prevents privilege escalation)."""
    if admin_user.role != UserRole.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access forbidden: Only Municipal Administrators can create officer accounts.",
        )

    # Check for existing email
    existing = db.execute(select(User).where(User.email == req.email.lower().strip())).scalar_one_or_none()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"An account with email '{req.email}' already exists.",
        )

    # Strictly set role to OFFICER
    officer = User(
        full_name=req.full_name.strip(),
        email=req.email.lower().strip(),
        hashed_password=get_password_hash(req.password),
        role=UserRole.OFFICER,
        department=req.department.strip() if req.department else "Public Works Department",
        ward_number=req.ward_number or 45,
        phone_number=req.phone_number.strip() if req.phone_number else None,
        is_active=True,
    )
    db.add(officer)
    db.commit()
    db.refresh(officer)
    return officer


def update_officer_account(
    db: Session,
    user_id: int,
    req: OfficerUpdateRequest,
    admin_user: User,
) -> User:
    """Update officer department, assigned ward, or contact information."""
    if admin_user.role != UserRole.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access forbidden: Administrator permissions required.",
        )

    target_user = db.execute(select(User).where(User.id == user_id)).scalar_one_or_none()
    if not target_user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"User with ID {user_id} was not found.",
        )

    # Prevent modifying other administrators
    if target_user.role == UserRole.ADMIN and target_user.id != admin_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Modifying fellow municipal administrators is restricted.",
        )

    if req.full_name is not None and req.full_name.strip():
        target_user.full_name = req.full_name.strip()
    if req.phone_number is not None:
        target_user.phone_number = req.phone_number.strip() or None
    if req.department is not None:
        target_user.department = req.department.strip() or None
    if req.ward_number is not None:
        target_user.ward_number = req.ward_number
    if req.is_active is not None:
        target_user.is_active = req.is_active

    db.add(target_user)
    db.commit()
    db.refresh(target_user)
    return target_user


def set_user_active_status(
    db: Session,
    user_id: int,
    is_active: bool,
    admin_user: User,
) -> User:
    """Activate or deactivate a platform user account."""
    if admin_user.role != UserRole.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access forbidden: Administrator permissions required.",
        )

    if user_id == admin_user.id and not is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Security restriction: You cannot deactivate your own administrator account.",
        )

    target_user = db.execute(select(User).where(User.id == user_id)).scalar_one_or_none()
    if not target_user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"User with ID {user_id} was not found.",
        )

    target_user.is_active = is_active
    db.add(target_user)
    db.commit()
    db.refresh(target_user)
    return target_user


def confirm_complaint_duplicate(
    db: Session,
    complaint_ref: str,
    target_ref: str,
    admin_user: User,
    remarks: Optional[str] = None,
) -> Complaint:
    """Confirm that a complaint is a duplicate of another existing complaint."""
    if admin_user.role != UserRole.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access forbidden: Administrator permissions required to manage duplicates.",
        )

    complaint = db.execute(
        select(Complaint).where(Complaint.complaint_id == complaint_ref)
    ).scalar_one_or_none()

    if not complaint:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Complaint '{complaint_ref}' was not found.",
        )

    target_complaint = db.execute(
        select(Complaint).where(Complaint.complaint_id == target_ref)
    ).scalar_one_or_none()

    if not target_complaint:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Target master complaint '{target_ref}' was not found.",
        )

    if complaint.id == target_complaint.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A complaint cannot be confirmed as a duplicate of itself.",
        )

    complaint.duplicate_status = "CONFIRMED"
    complaint.duplicate_of_id = target_complaint.id
    db.add(complaint)

    # Record status transition history note
    from app.services.notification_service import record_status_transition
    transition_note = f"Duplicate confirmed by admin {admin_user.full_name}. Duplicate of {target_ref}."
    if remarks:
        transition_note += f" Notes: {remarks.strip()}"

    record_status_transition(
        db=db,
        complaint=complaint,
        to_status=complaint.status,
        remarks=transition_note,
        changed_by_user=admin_user,
    )

    db.commit()
    db.refresh(complaint)
    return complaint


def dismiss_complaint_duplicate(
    db: Session,
    complaint_ref: str,
    admin_user: User,
    remarks: Optional[str] = None,
) -> Complaint:
    """Dismiss suspected duplicate status for a complaint, marking it as unique."""
    if admin_user.role != UserRole.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access forbidden: Administrator permissions required to manage duplicates.",
        )

    complaint = db.execute(
        select(Complaint).where(Complaint.complaint_id == complaint_ref)
    ).scalar_one_or_none()

    if not complaint:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Complaint '{complaint_ref}' was not found.",
        )

    complaint.duplicate_status = "DISMISSED"
    db.add(complaint)

    from app.services.notification_service import record_status_transition
    transition_note = f"Suspected duplicate dismissed as unique grievance by admin {admin_user.full_name}."
    if remarks:
        transition_note += f" Notes: {remarks.strip()}"

    record_status_transition(
        db=db,
        complaint=complaint,
        to_status=complaint.status,
        remarks=transition_note,
        changed_by_user=admin_user,
    )

    db.commit()
    db.refresh(complaint)
    return complaint
