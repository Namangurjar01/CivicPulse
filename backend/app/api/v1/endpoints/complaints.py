"""CivicPulse - Complaint Submission & Retrieval Endpoints.

Handles multipart grievance reporting with photo evidence,
PostGIS spatial coordinates, and strict citizen role authorization.
"""

from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, status, Form, File, UploadFile
from sqlalchemy.orm import Session

from app.api.deps import (
    get_db,
    require_strict_citizen,
    require_officer,
    get_current_active_user,
)
from app.models.user import User, UserRole
from app.models.complaint import ComplaintCategory, ComplaintStatus
from app.schemas.complaint import (
    ComplaintCreate,
    ComplaintOut,
    ComplaintSubmissionResponse,
)
from app.schemas.complaint_history import (
    StatusTransitionOut,
    ComplaintStatusUpdateRequest,
    ComplaintTimelineResponse,
)
from app.schemas.intelligence import (
    DuplicateCheckRequest,
    DuplicateCheckResponse,
    DuplicateCandidate,
    UrgencyBreakdown,
)
from app.services.complaint_service import (
    create_complaint,
    validate_and_save_image,
    get_complaint_by_ref,
)
from app.services.officer_service import to_complaint_out
from app.services.intelligence_service import (
    find_duplicate_candidates,
    calculate_urgency_score,
)
from app.services.notification_service import (
    record_status_transition,
    get_complaint_history,
)

router = APIRouter()


@router.get(
    "/categories",
    response_model=List[str],
    summary="List available problem categories",
    description="Returns standardized municipal grievance domains.",
)
def get_categories():
    """Return all standardized grievance categories."""
    return [c.value for c in ComplaintCategory]


@router.post(
    "/",
    response_model=ComplaintSubmissionResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Submit a new civic grievance",
    description="Registers a citizen complaint with optional photo evidence. Only CITIZEN users are authorized.",
)
async def submit_complaint(
    title: str = Form(..., description="Brief issue summary"),
    description: str = Form(..., description="Detailed description of the problem"),
    category: str = Form(..., description="Problem category"),
    location: str = Form(..., description="Street address or landmark"),
    latitude: float = Form(..., description="Latitude coordinate (-90 to +90)"),
    longitude: float = Form(..., description="Longitude coordinate (-180 to +180)"),
    ward_number: Optional[int] = Form(None, description="Bhopal Municipal Ward (1-85)"),
    image: Optional[UploadFile] = File(None, description="Optional photo evidence (JPG, PNG, WEBP, max 5MB)"),
    current_user: User = Depends(require_strict_citizen),
    db: Session = Depends(get_db),
):
    """Register a new complaint filed by the authenticated citizen."""
    # 1. Backend validation using ComplaintCreate
    try:
        complaint_in = ComplaintCreate(
            title=title,
            description=description,
            category=category,
            location=location,
            latitude=latitude,
            longitude=longitude,
            ward_number=ward_number,
        )
    except Exception as err:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(err),
        )

    # 2. Process image upload if provided
    image_url: Optional[str] = None
    if image and image.filename:
        image_url = validate_and_save_image(image)

    # 3. Create database record with PostGIS coordinates, urgency score, and duplicate check
    complaint = create_complaint(
        db=db,
        citizen=current_user,
        complaint_in=complaint_in,
        image_url=image_url,
    )

    out_data = to_complaint_out(complaint)

    return ComplaintSubmissionResponse(
        message="Grievance filed successfully. Bhopal Municipal Corporation authorities have been notified.",
        reference_id=complaint.complaint_id,
        complaint=out_data,
    )


@router.post(
    "/check-duplicates",
    response_model=DuplicateCheckResponse,
    summary="Scan for potential duplicate grievances before submission",
    description="Evaluates text similarity, category matching, and PostGIS geographic distance.",
)
def check_duplicates(
    payload: DuplicateCheckRequest,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """Detect similar grievances in the vicinity using hybrid text and spatial proximity."""
    candidates = find_duplicate_candidates(
        db=db,
        title=payload.title,
        description=payload.description,
        category=payload.category,
        latitude=payload.latitude,
        longitude=payload.longitude,
        radius_meters=payload.radius_meters or 500.0,
    )

    highest_sim = candidates[0]["similarity_score"] if candidates else 0.0
    has_dups = any(c["is_suspected"] for c in candidates)

    cand_models = [DuplicateCandidate(**c) for c in candidates]

    return DuplicateCheckResponse(
        has_duplicates=has_dups,
        highest_similarity=highest_sim,
        candidates_count=len(cand_models),
        candidates=cand_models,
    )


@router.get(
    "/{complaint_ref}",
    response_model=ComplaintOut,
    summary="Fetch complaint details by reference ID",
    description="Returns complaint record. Citizens can only view their own complaints.",
)
def get_complaint(
    complaint_ref: str,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """Retrieve complaint details with ownership enforcement."""
    complaint = get_complaint_by_ref(db, complaint_ref=complaint_ref)
    if not complaint:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Complaint '{complaint_ref}' was not found.",
        )

    # If citizen, verify ownership
    if current_user.role == UserRole.CITIZEN and complaint.citizen_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access forbidden: You cannot view complaints filed by another citizen.",
        )

    return to_complaint_out(complaint)


@router.get(
    "/{complaint_ref}/timeline",
    response_model=ComplaintTimelineResponse,
    summary="Get grievance lifecycle timeline",
    description="Returns chronological status history, officer remarks, and timestamps for the complaint.",
)
def get_complaint_timeline(
    complaint_ref: str,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """Retrieve full audit history timeline for a complaint."""
    complaint = get_complaint_by_ref(db, complaint_ref=complaint_ref)
    if not complaint:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Complaint '{complaint_ref}' was not found.",
        )

    # Citizen ownership check
    if current_user.role == UserRole.CITIZEN and complaint.citizen_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access forbidden: You cannot view timeline for another citizen's complaint.",
        )

    history_records = get_complaint_history(db, complaint_id=complaint.id)
    history_out = [
        StatusTransitionOut(
            id=h.id,
            from_status=h.from_status,
            to_status=h.to_status,
            remarks=h.remarks,
            changed_by_name=h.changed_by.full_name if h.changed_by else "Municipal System",
            created_at=h.created_at,
        )
        for h in history_records
    ]

    return ComplaintTimelineResponse(
        complaint_ref=complaint.complaint_id,
        title=complaint.title,
        category=complaint.category,
        current_status=complaint.status,
        created_at=complaint.created_at,
        updated_at=complaint.updated_at,
        history=history_out,
    )


@router.get(
    "/{complaint_ref}/duplicates",
    response_model=List[DuplicateCandidate],
    summary="Fetch potential duplicate grievances in proximity",
    description="Returns list of candidates matching text and spatial proximity.",
)
def get_complaint_duplicates(
    complaint_ref: str,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """Retrieve candidate duplicates for a specific complaint."""
    complaint = get_complaint_by_ref(db, complaint_ref=complaint_ref)
    if not complaint:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Complaint '{complaint_ref}' was not found.",
        )

    # Citizen ownership check
    if current_user.role == UserRole.CITIZEN and complaint.citizen_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access forbidden: You cannot view duplicates for another citizen's complaint.",
        )

    candidates = find_duplicate_candidates(
        db=db,
        title=complaint.title,
        description=complaint.description,
        category=complaint.category,
        latitude=complaint.latitude,
        longitude=complaint.longitude,
        radius_meters=1000.0,
        exclude_complaint_id=complaint.id,
    )
    return [DuplicateCandidate(**c) for c in candidates]


@router.get(
    "/{complaint_ref}/urgency",
    response_model=UrgencyBreakdown,
    summary="Get algorithmic urgency scoring breakdown",
    description="Provides transparent insight into how urgency score and priority level were derived.",
)
def get_complaint_urgency(
    complaint_ref: str,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """Retrieve urgency scoring telemetry for a complaint."""
    complaint = get_complaint_by_ref(db, complaint_ref=complaint_ref)
    if not complaint:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Complaint '{complaint_ref}' was not found.",
        )

    # Citizen ownership check
    if current_user.role == UserRole.CITIZEN and complaint.citizen_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access forbidden: You cannot view urgency telemetry for another citizen's complaint.",
        )

    _, _, breakdown = calculate_urgency_score(
        db=db,
        title=complaint.title,
        description=complaint.description,
        category=complaint.category,
        latitude=complaint.latitude,
        longitude=complaint.longitude,
        location=complaint.location,
        created_at=complaint.created_at,
        current_status=complaint.status,
    )
    return UrgencyBreakdown(**breakdown)


@router.patch(
    "/{complaint_ref}/status",
    response_model=ComplaintOut,
    summary="Update complaint status (Officers / Admins only)",
    description="Transitions a complaint status, logs audit history, and notifies the citizen. Citizens are forbidden.",
)
def update_status(
    complaint_ref: str,
    update_in: ComplaintStatusUpdateRequest,
    current_user: User = Depends(require_officer),
    db: Session = Depends(get_db),
):
    """Transition complaint status with officer remarks and citizen notification."""
    complaint = get_complaint_by_ref(db, complaint_ref=complaint_ref)
    if not complaint:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Complaint '{complaint_ref}' was not found.",
        )

    record_status_transition(
        db=db,
        complaint=complaint,
        to_status=update_in.status.value,
        remarks=update_in.remarks,
        changed_by_user=current_user,
    )

    return ComplaintOut(
        id=complaint.id,
        complaint_id=complaint.complaint_id,
        citizen_id=complaint.citizen_id,
        title=complaint.title,
        description=complaint.description,
        category=complaint.category,
        location=complaint.location,
        latitude=complaint.latitude,
        longitude=complaint.longitude,
        ward_number=complaint.ward_number,
        image_url=complaint.image_url,
        status=complaint.status,
        created_at=complaint.created_at,
        updated_at=complaint.updated_at,
        citizen_name=complaint.citizen.full_name if complaint.citizen else None,
    )
