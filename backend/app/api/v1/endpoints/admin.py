"""CivicPulse - Administrator Operations & Governance Endpoints.

Dedicated operational routes for municipal administrators:
- Real-time citywide complaint statistics and performance analytics.
- Citywide grievance filtering, detail inspection, and officer assignment.
- User management: listing, creating officers, activation/deactivation, and department/ward updates.
All endpoints strictly enforce ADMIN-only authorization.
"""

from typing import Optional
from datetime import datetime
from fastapi import APIRouter, Depends, Query, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_db, require_admin
from app.models.user import User
from app.schemas.complaint import ComplaintOut
from app.schemas.complaint_history import ComplaintAssignRequest
from app.schemas.admin import (
    AdminDashboardResponse,
    AdminPerformanceMetrics,
    AdminComplaintListResponse,
    AdminUserListResponse,
    AdminUserOut,
    OfficerCreateRequest,
    OfficerUpdateRequest,
    UserStatusUpdateRequest,
)
from app.schemas.intelligence import (
    DuplicateConfirmRequest,
    DuplicateDismissRequest,
)
from app.services.admin_service import (
    get_admin_dashboard,
    get_admin_performance_metrics,
    get_admin_complaints,
    get_admin_users,
    create_officer_account,
    update_officer_account,
    set_user_active_status,
    confirm_complaint_duplicate,
    dismiss_complaint_duplicate,
)
from app.services.officer_service import (
    assign_complaint_to_officer,
    get_officer_complaint_by_ref,
    to_complaint_out,
)

router = APIRouter()


@router.get(
    "/overview",
    response_model=AdminDashboardResponse,
    summary="Get Citywide Admin Dashboard Intelligence",
    description="Returns aggregate counts (complaints, citizens, officers), performance metrics, and recent complaints. ADMIN only.",
)
def get_dashboard_overview(
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Retrieve citywide municipal overview and performance intelligence."""
    return get_admin_dashboard(db=db)


@router.get(
    "/performance",
    response_model=AdminPerformanceMetrics,
    summary="Get Detailed Municipal Performance Metrics",
    description="Returns resolution rates, average resolution time, complaints timeline, category and ward distributions, and officer workloads.",
)
def get_performance_intelligence(
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Retrieve detailed resolution efficiency and workload metrics."""
    return get_admin_performance_metrics(db=db)


@router.get(
    "/complaints",
    response_model=AdminComplaintListResponse,
    summary="Query and filter all complaints citywide",
    description="Search by ID/title/location, filter by category/status/ward/date, sort and paginate across all Bhopal grievances.",
)
def list_citywide_complaints(
    search: Optional[str] = Query(None, description="Search term for complaint ID, title, or location"),
    category: Optional[str] = Query(None, description="Filter by problem category"),
    status: Optional[str] = Query(None, description="Filter by status: PENDING, UNDER_REVIEW, IN_PROGRESS, RESOLVED, REJECTED"),
    ward: Optional[int] = Query(None, description="Filter by Bhopal municipal ward number"),
    sort: str = Query("newest", pattern="^(newest|oldest)$", description="Sort order: newest or oldest"),
    page: int = Query(1, ge=1, description="Page number"),
    page_size: int = Query(10, ge=1, le=100, description="Items per page"),
    start_date: Optional[datetime] = Query(None, description="Start date filter"),
    end_date: Optional[datetime] = Query(None, description="End date filter"),
    priority: Optional[str] = Query(None, description="Filter by priority level: CRITICAL, HIGH, MEDIUM, LOW"),
    duplicate_status: Optional[str] = Query(None, description="Filter by duplicate status: NONE, SUSPECTED, CONFIRMED, DISMISSED"),
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Retrieve paginated citywide complaints queue."""
    return get_admin_complaints(
        db=db,
        search=search,
        category=category,
        status_filter=status,
        ward_number=ward,
        sort_order=sort,
        page=page,
        page_size=page_size,
        start_date=start_date,
        end_date=end_date,
        priority=priority,
        duplicate_status=duplicate_status,
    )


@router.get(
    "/complaints/{complaint_ref}",
    response_model=ComplaintOut,
    summary="Get complete complaint details",
    description="Returns full complaint record including coordinates, photo, and assignment details.",
)
def get_complaint_detail(
    complaint_ref: str,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Retrieve any complaint citywide."""
    complaint = get_officer_complaint_by_ref(db=db, officer=current_user, complaint_ref=complaint_ref)
    return to_complaint_out(complaint)


@router.post(
    "/complaints/{complaint_ref}/assign",
    response_model=ComplaintOut,
    summary="Assign complaint to a field officer",
    description="Allocates a grievance to an officer, advances status to UNDER_REVIEW, and generates notifications for both citizen and officer.",
)
def assign_complaint(
    complaint_ref: str,
    payload: ComplaintAssignRequest,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Assign or reassign a complaint to a field officer."""
    complaint = assign_complaint_to_officer(
        db=db,
        admin=current_user,
        complaint_ref=complaint_ref,
        officer_id=payload.officer_id,
        notes=payload.notes,
    )
    return to_complaint_out(complaint)


@router.post(
    "/complaints/{complaint_ref}/confirm-duplicate",
    response_model=ComplaintOut,
    summary="Confirm that a complaint is a duplicate of a master complaint",
    description="Sets duplicate_status to CONFIRMED and links target master complaint. ADMIN only.",
)
def confirm_duplicate(
    complaint_ref: str,
    payload: DuplicateConfirmRequest,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Confirm duplicate relationship for a grievance."""
    complaint = confirm_complaint_duplicate(
        db=db,
        complaint_ref=complaint_ref,
        target_ref=payload.target_complaint_ref,
        admin_user=current_user,
        remarks=payload.remarks,
    )
    return to_complaint_out(complaint)


@router.post(
    "/complaints/{complaint_ref}/dismiss-duplicate",
    response_model=ComplaintOut,
    summary="Dismiss suspected duplicate status for a complaint",
    description="Sets duplicate_status to DISMISSED, confirming grievance is unique. ADMIN only.",
)
def dismiss_duplicate(
    complaint_ref: str,
    payload: DuplicateDismissRequest = DuplicateDismissRequest(),
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Dismiss suspected duplicate status for a grievance."""
    complaint = dismiss_complaint_duplicate(
        db=db,
        complaint_ref=complaint_ref,
        admin_user=current_user,
        remarks=payload.remarks,
    )
    return to_complaint_out(complaint)


@router.get(
    "/users",
    response_model=AdminUserListResponse,
    summary="List and filter platform users",
    description="Search by name/email, filter by role (CITIZEN, OFFICER, ADMIN) and status (active, inactive), with pagination.",
)
def list_platform_users(
    search: Optional[str] = Query(None, description="Search term for name or email"),
    role: Optional[str] = Query(None, description="Filter by role: CITIZEN, OFFICER, ADMIN"),
    status: Optional[str] = Query(None, description="Filter by account status: active or inactive"),
    page: int = Query(1, ge=1, description="Page number"),
    page_size: int = Query(10, ge=1, le=100, description="Items per page"),
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Retrieve paginated user directory with workload statistics."""
    return get_admin_users(
        db=db,
        search=search,
        role_filter=role,
        status_filter=status,
        page=page,
        page_size=page_size,
    )


@router.post(
    "/officers",
    response_model=AdminUserOut,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new municipal field officer account",
    description="Registers an authenticated officer account with designated department and ward. Strictly prevents role escalation.",
)
def create_officer(
    payload: OfficerCreateRequest,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Provision a new field engineer account."""
    new_officer = create_officer_account(db=db, req=payload, admin_user=current_user)
    return AdminUserOut(
        id=new_officer.id,
        full_name=new_officer.full_name,
        email=new_officer.email,
        role=new_officer.role.value if hasattr(new_officer.role, 'value') else str(new_officer.role),
        phone_number=new_officer.phone_number,
        ward_number=new_officer.ward_number,
        department=new_officer.department,
        is_active=new_officer.is_active,
        created_at=new_officer.created_at,
        complaints_count=0,
    )


@router.patch(
    "/users/{user_id}",
    response_model=AdminUserOut,
    summary="Update officer department, assigned ward, or contact details",
    description="Modify field officer assignments or profile attributes.",
)
def update_officer(
    user_id: int,
    payload: OfficerUpdateRequest,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Update officer attributes."""
    updated = update_officer_account(db=db, user_id=user_id, req=payload, admin_user=current_user)
    return AdminUserOut(
        id=updated.id,
        full_name=updated.full_name,
        email=updated.email,
        role=updated.role.value if hasattr(updated.role, 'value') else str(updated.role),
        phone_number=updated.phone_number,
        ward_number=updated.ward_number,
        department=updated.department,
        is_active=updated.is_active,
        created_at=updated.created_at,
        complaints_count=0,
    )


@router.patch(
    "/users/{user_id}/status",
    response_model=AdminUserOut,
    summary="Activate or deactivate a user account",
    description="Toggles user active status. Administrators cannot deactivate their own accounts.",
)
def toggle_user_status(
    user_id: int,
    payload: UserStatusUpdateRequest,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Activate or deactivate user account."""
    updated = set_user_active_status(db=db, user_id=user_id, is_active=payload.is_active, admin_user=current_user)
    return AdminUserOut(
        id=updated.id,
        full_name=updated.full_name,
        email=updated.email,
        role=updated.role.value if hasattr(updated.role, 'value') else str(updated.role),
        phone_number=updated.phone_number,
        ward_number=updated.ward_number,
        department=updated.department,
        is_active=updated.is_active,
        created_at=updated.created_at,
        complaints_count=0,
    )
