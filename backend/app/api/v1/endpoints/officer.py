"""CivicPulse - Officer Operations & Grievance Management Endpoints.

Dedicated operational routes for municipal field officers and administrators
to monitor grievance queues, execute status transitions, and manage field assignments.
"""

from typing import Optional, List
from datetime import datetime
from fastapi import APIRouter, Depends, Query, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_db, require_officer, require_admin
from app.models.user import User, UserRole
from app.schemas.complaint import ComplaintOut
from app.schemas.complaint_history import (
    ComplaintStatusUpdateRequest,
    ComplaintAssignRequest,
)
from app.schemas.officer import (
    OfficerDashboardOverview,
    OfficerComplaintListResponse,
    OfficerListItem,
)
from app.services.officer_service import (
    get_officer_overview,
    get_officer_complaints,
    get_officer_complaint_by_ref,
    update_officer_complaint_status,
    assign_complaint_to_officer,
    list_active_officers,
    to_complaint_out,
)

router = APIRouter()


@router.get(
    "/overview",
    response_model=OfficerDashboardOverview,
    summary="Get Officer Dashboard Overview",
    description="Returns aggregate counts (pending, under review, in progress, resolved) and recent assigned complaints.",
)
def get_dashboard_overview(
    current_user: User = Depends(require_officer),
    db: Session = Depends(get_db),
):
    """Retrieve overview metrics and queue summary for the authenticated officer."""
    return get_officer_overview(db=db, officer=current_user)


@router.get(
    "/complaints",
    response_model=OfficerComplaintListResponse,
    summary="List and filter assigned complaints",
    description="Search by ID or title, filter by category/status/dates, sort by newest/oldest, and paginate.",
)
def list_assigned_complaints(
    search: Optional[str] = Query(None, description="Search term for complaint ID, title, or location"),
    category: Optional[str] = Query(None, description="Filter by problem category"),
    status: Optional[str] = Query(None, description="Filter by status: PENDING, UNDER_REVIEW, IN_PROGRESS, RESOLVED, REJECTED"),
    sort: str = Query("newest", pattern="^(newest|oldest)$", description="Sort order: newest or oldest"),
    page: int = Query(1, ge=1, description="Page number"),
    page_size: int = Query(10, ge=1, le=100, description="Items per page"),
    start_date: Optional[datetime] = Query(None, description="ISO Start date filter"),
    end_date: Optional[datetime] = Query(None, description="ISO End date filter"),
    priority: Optional[str] = Query(None, description="Filter by priority level: CRITICAL, HIGH, MEDIUM, LOW"),
    duplicate_status: Optional[str] = Query(None, description="Filter by duplicate status: NONE, SUSPECTED, CONFIRMED, DISMISSED"),
    current_user: User = Depends(require_officer),
    db: Session = Depends(get_db),
):
    """Retrieve paginated assigned complaints queue."""
    return get_officer_complaints(
        db=db,
        officer=current_user,
        search=search,
        category=category,
        status_filter=status,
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
    summary="Get assigned complaint details",
    description="Returns detailed complaint record including coordinates, photo, and assignment details. Enforces assignment check.",
)
def get_assigned_complaint_detail(
    complaint_ref: str,
    current_user: User = Depends(require_officer),
    db: Session = Depends(get_db),
):
    """Retrieve complaint details ensuring assignment authorization for officers."""
    complaint = get_officer_complaint_by_ref(db=db, officer=current_user, complaint_ref=complaint_ref)
    return to_complaint_out(complaint)


@router.patch(
    "/complaints/{complaint_ref}/status",
    response_model=ComplaintOut,
    summary="Update complaint status & resolution notes",
    description="Allows assigned officers or admins to transition status (PENDING -> UNDER_REVIEW -> IN_PROGRESS -> RESOLVED or REJECTED) with mandatory reason on rejection.",
)
def update_complaint_status_endpoint(
    complaint_ref: str,
    payload: ComplaintStatusUpdateRequest,
    current_user: User = Depends(require_officer),
    db: Session = Depends(get_db),
):
    """Execute lifecycle transition on an assigned complaint."""
    complaint = update_officer_complaint_status(
        db=db,
        officer=current_user,
        complaint_ref=complaint_ref,
        to_status=payload.status.value,
        remarks=payload.remarks,
        resolution_notes=payload.resolution_notes,
    )
    return to_complaint_out(complaint)


@router.post(
    "/complaints/{complaint_ref}/assign",
    response_model=ComplaintOut,
    summary="Assign complaint to an officer (Admins only)",
    description="Allows administrators to assign complaints to field officers and notifies the citizen and officer.",
)
def assign_complaint_endpoint(
    complaint_ref: str,
    payload: ComplaintAssignRequest,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Assign a complaint to a municipal field officer (Admin restricted)."""
    complaint = assign_complaint_to_officer(
        db=db,
        admin=current_user,
        complaint_ref=complaint_ref,
        officer_id=payload.officer_id,
        notes=payload.notes,
    )
    return to_complaint_out(complaint)


@router.get(
    "/officers",
    response_model=List[OfficerListItem],
    summary="List available field officers",
    description="Returns list of active municipal officers for assignment operations.",
)
def get_officers_list(
    current_user: User = Depends(require_officer),
    db: Session = Depends(get_db),
):
    """Retrieve list of active officers."""
    return list_active_officers(db=db)
