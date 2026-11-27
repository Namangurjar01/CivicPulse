"""CivicPulse - Citizen Dashboard & Profile Endpoints.

Provides authenticated citizen overview, dynamic statistics, complaint history,
and profile/password management with real PostgreSQL queries.
"""

from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_db, require_citizen
from app.core.security import verify_password, get_password_hash
from app.models.user import User
from app.schemas.user import UserOut, MessageResponse
from app.schemas.citizen import (
    CitizenProfileUpdate,
    ChangePasswordRequest,
    CitizenStats,
    ComplaintSummary,
    CitizenDashboardOverview,
)
from app.services.complaint_service import (
    get_citizen_complaints,
    get_citizen_stats,
    get_complaint_by_ref,
)

router = APIRouter()


@router.get(
    "/overview",
    response_model=CitizenDashboardOverview,
    summary="Get aggregated citizen dashboard overview",
    description="Returns authenticated citizen's profile, dynamic complaint metrics, and recent grievances.",
)
def get_citizen_overview(
    current_user: User = Depends(require_citizen),
    db: Session = Depends(get_db),
):
    """Aggregate live dashboard metrics and recent complaints for the logged-in citizen."""
    stats_dict = get_citizen_stats(db, citizen_id=current_user.id)
    complaints = get_citizen_complaints(db, citizen_id=current_user.id)

    complaint_summaries = [
        ComplaintSummary(
            id=c.id,
            complaint_id=c.complaint_id,
            category=c.category,
            title=c.title,
            description=c.description,
            status=c.status,
            location=c.location,
            ward_number=c.ward_number or 0,
            urgency_score=getattr(c, "urgency_score", 25.0) or 25.0,
            priority=getattr(c, "priority", "LOW") or "LOW",
            duplicate_status=getattr(c, "duplicate_status", "NONE") or "NONE",
            created_at=c.created_at,
            updated_at=c.updated_at,
        )
        for c in complaints
    ]

    return CitizenDashboardOverview(
        citizen=UserOut.model_validate(current_user),
        stats=CitizenStats(**stats_dict),
        recent_complaints=complaint_summaries,
    )


@router.get(
    "/stats",
    response_model=CitizenStats,
    summary="Get citizen complaint metrics",
    description="Returns live counts of total, pending, in-progress, and resolved complaints for the citizen.",
)
def get_citizen_complaint_metrics(
    current_user: User = Depends(require_citizen),
    db: Session = Depends(get_db),
):
    """Return live complaint statistics for the current citizen."""
    stats_dict = get_citizen_stats(db, citizen_id=current_user.id)
    return CitizenStats(**stats_dict)


@router.get(
    "/complaints",
    response_model=List[ComplaintSummary],
    summary="List citizen complaints",
    description="Returns all complaints submitted by the authenticated citizen.",
)
def list_citizen_complaints(
    current_user: User = Depends(require_citizen),
    db: Session = Depends(get_db),
):
    """List grievances filed exclusively by the current citizen."""
    complaints = get_citizen_complaints(db, citizen_id=current_user.id)
    return [
        ComplaintSummary(
            id=c.id,
            complaint_id=c.complaint_id,
            category=c.category,
            title=c.title,
            description=c.description,
            status=c.status,
            location=c.location,
            ward_number=c.ward_number or 0,
            urgency_score=getattr(c, "urgency_score", 25.0) or 25.0,
            priority=getattr(c, "priority", "LOW") or "LOW",
            duplicate_status=getattr(c, "duplicate_status", "NONE") or "NONE",
            created_at=c.created_at,
            updated_at=c.updated_at,
        )
        for c in complaints
    ]


@router.get(
    "/complaints/{complaint_ref}",
    response_model=ComplaintSummary,
    summary="Get single complaint detail",
    description="Returns details for a complaint owned by the authenticated citizen.",
)
def get_citizen_complaint(
    complaint_ref: str,
    current_user: User = Depends(require_citizen),
    db: Session = Depends(get_db),
):
    """Fetch complaint details ensuring citizen ownership."""
    complaint = get_complaint_by_ref(db, complaint_ref=complaint_ref)
    if not complaint or complaint.citizen_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Complaint '{complaint_ref}' was not found in your account.",
        )

    return ComplaintSummary(
        id=complaint.id,
        complaint_id=complaint.complaint_id,
        category=complaint.category,
        title=complaint.title,
        description=complaint.description,
        status=complaint.status,
        location=complaint.location,
        ward_number=complaint.ward_number or 0,
        urgency_score=getattr(complaint, "urgency_score", 25.0) or 25.0,
        priority=getattr(complaint, "priority", "LOW") or "LOW",
        duplicate_status=getattr(complaint, "duplicate_status", "NONE") or "NONE",
        created_at=complaint.created_at,
        updated_at=complaint.updated_at,
    )


@router.get(
    "/profile",
    response_model=UserOut,
    summary="Get citizen profile details",
    description="Returns profile attributes including name, email, phone, ward, and timestamps.",
)
def get_citizen_profile(
    current_user: User = Depends(require_citizen),
):
    """Return profile details for the authenticated citizen."""
    return UserOut.model_validate(current_user)


@router.put(
    "/profile",
    response_model=UserOut,
    summary="Update citizen profile",
    description="Allows editing full name, mobile number, and Bhopal ward selection.",
)
def update_citizen_profile(
    profile_in: CitizenProfileUpdate,
    current_user: User = Depends(require_citizen),
    db: Session = Depends(get_db),
):
    """Update profile information for the authenticated citizen."""
    if profile_in.full_name is not None:
        name_clean = profile_in.full_name.strip()
        if len(name_clean) < 2:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Full name must be at least 2 characters.",
            )
        current_user.full_name = name_clean

    if profile_in.phone_number is not None:
        current_user.phone_number = profile_in.phone_number.strip() or None

    if profile_in.ward_number is not None:
        current_user.ward_number = profile_in.ward_number

    db.add(current_user)
    db.commit()
    db.refresh(current_user)

    return UserOut.model_validate(current_user)


@router.post(
    "/change-password",
    response_model=MessageResponse,
    summary="Change account password",
    description="Securely updates the password after verifying the existing credentials.",
)
def change_citizen_password(
    password_in: ChangePasswordRequest,
    current_user: User = Depends(require_citizen),
    db: Session = Depends(get_db),
):
    """Verify existing password and set new bcrypt-hashed password."""
    # 1. Verify existing password
    if not verify_password(password_in.current_password, current_user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect.",
        )

    # 2. Validate new password length
    if len(password_in.new_password) < 8:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password must be at least 8 characters long.",
        )

    # 3. Hash and store new password
    current_user.hashed_password = get_password_hash(password_in.new_password)
    db.add(current_user)
    db.commit()

    return MessageResponse(
        message="Password updated successfully.",
        detail="Your credentials have been securely updated. Use your new password on subsequent logins.",
    )
