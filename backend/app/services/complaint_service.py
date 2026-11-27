"""CivicPulse - Complaint Management & Image Upload Service.

Handles complaint reference generation, file type/size validation,
image disk storage, spatial geometry mapping (SRID 4326), and database queries.
"""

from datetime import datetime
import os
import random
import string
from typing import Optional, List, Dict
import uuid

from fastapi import UploadFile, HTTPException, status
from sqlalchemy import select, func, case
from sqlalchemy.orm import Session, joinedload
from geoalchemy2.elements import WKTElement

from app.core.config import settings
from app.models.complaint import Complaint, ComplaintStatus
from app.models.user import User
from app.schemas.complaint import ComplaintCreate


def generate_complaint_id(db: Session) -> str:
    """Generate a unique human-friendly complaint reference ID like CP-2026-78492."""
    year = datetime.utcnow().year
    while True:
        # 5 characters: mixture of uppercase letters and digits, excluding confusing characters (0, O, I, 1)
        charset = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"
        suffix = "".join(random.choices(charset, k=5))
        candidate = f"CP-{year}-{suffix}"

        # Ensure uniqueness in database
        stmt = select(Complaint.id).where(Complaint.complaint_id == candidate)
        existing = db.execute(stmt).scalar_one_or_none()
        if not existing:
            return candidate


def validate_and_save_image(file: UploadFile) -> Optional[str]:
    """Validate image extension, MIME type, and size; then safely save to local uploads dir."""
    if not file or not file.filename:
        return None

    # 1. Validate file extension
    ext = os.path.splitext(file.filename)[1].lower()
    if ext not in settings.ALLOWED_IMAGE_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file format '{ext}'. Allowed formats: {', '.join(settings.ALLOWED_IMAGE_EXTENSIONS)}",
        )

    # 2. Validate MIME type
    if file.content_type not in settings.ALLOWED_IMAGE_MIME_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid MIME type '{file.content_type}'. Must be a valid JPEG, PNG, or WEBP image.",
        )

    # 3. Read and check file size (5 MB limit)
    contents = file.file.read()
    if len(contents) > settings.MAX_UPLOAD_SIZE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File exceeds maximum allowed size of 5 MB ({len(contents) / (1024 * 1024):.2f} MB provided).",
        )

    # 4. Generate safe unique filename
    safe_filename = f"cp_{uuid.uuid4().hex}{ext}"
    target_dir = os.path.join(settings.UPLOAD_DIR, "complaints")
    os.makedirs(target_dir, exist_ok=True)
    target_path = os.path.join(target_dir, safe_filename)

    # 5. Write to disk securely
    with open(target_path, "wb") as out_file:
        out_file.write(contents)

    # Return relative web-accessible URL
    return f"/uploads/complaints/{safe_filename}"


def create_complaint(
    db: Session,
    citizen: User,
    complaint_in: ComplaintCreate,
    image_url: Optional[str] = None,
) -> Complaint:
    """Create a new complaint record with PostGIS spatial coordinates and initial PENDING status."""
    complaint_ref = generate_complaint_id(db)

    # Construct WGS84 Point (longitude, latitude)
    spatial_point = WKTElement(
        f"POINT({complaint_in.longitude} {complaint_in.latitude})",
        srid=settings.SPATIAL_SRID,
    )

    ward = complaint_in.ward_number if complaint_in.ward_number else citizen.ward_number

    # Calculate transparent urgency score & priority level
    from app.services.intelligence_service import calculate_urgency_score, find_duplicate_candidates, DUPLICATE_CONFIG

    urgency_score, priority, _ = calculate_urgency_score(
        db=db,
        title=complaint_in.title,
        description=complaint_in.description,
        category=complaint_in.category,
        latitude=complaint_in.latitude,
        longitude=complaint_in.longitude,
        location=complaint_in.location,
    )

    # Check for suspected duplicates in vicinity
    duplicate_candidates = find_duplicate_candidates(
        db=db,
        title=complaint_in.title,
        description=complaint_in.description,
        category=complaint_in.category,
        latitude=complaint_in.latitude,
        longitude=complaint_in.longitude,
        radius_meters=DUPLICATE_CONFIG["default_radius_meters"],
    )

    duplicate_status = "NONE"
    duplicate_of_id = None
    duplicate_score = None

    if duplicate_candidates and duplicate_candidates[0]["is_suspected"]:
        top_match = duplicate_candidates[0]
        duplicate_status = "SUSPECTED"
        duplicate_of_id = top_match["id"]
        duplicate_score = top_match["similarity_score"]

    db_complaint = Complaint(
        complaint_id=complaint_ref,
        citizen_id=citizen.id,
        title=complaint_in.title.strip(),
        description=complaint_in.description.strip(),
        category=complaint_in.category,
        location=complaint_in.location.strip(),
        latitude=complaint_in.latitude,
        longitude=complaint_in.longitude,
        coordinates=spatial_point,
        ward_number=ward,
        image_url=image_url,
        status=ComplaintStatus.PENDING.value,
        urgency_score=urgency_score,
        priority=priority,
        duplicate_status=duplicate_status,
        duplicate_of_id=duplicate_of_id,
        duplicate_score=duplicate_score,
    )

    db.add(db_complaint)
    db.commit()
    db.refresh(db_complaint)

    # 1. Add initial status history record
    from app.models.complaint_history import ComplaintStatusHistory
    from app.models.notification import Notification, NotificationType

    init_history = ComplaintStatusHistory(
        complaint_id=db_complaint.id,
        from_status=None,
        to_status=ComplaintStatus.PENDING.value,
        remarks="Grievance filed by citizen via online portal.",
        changed_by_id=citizen.id,
    )
    db.add(init_history)

    # 2. Add initial notification for citizen
    init_notif = Notification(
        user_id=citizen.id,
        complaint_id=db_complaint.id,
        title="Grievance Registered",
        message=f"Your complaint ({complaint_ref}) regarding '{db_complaint.title}' has been logged and is pending municipal review.",
        notification_type=NotificationType.COMPLAINT_FILED.value,
        is_read=False,
    )
    db.add(init_notif)
    db.commit()

    return db_complaint


def get_citizen_complaints(db: Session, citizen_id: int) -> List[Complaint]:
    """Retrieve all complaints submitted by a specific citizen ordered by newest first with eager relationships."""
    stmt = (
        select(Complaint)
        .options(
            joinedload(Complaint.citizen),
            joinedload(Complaint.assigned_officer),
            joinedload(Complaint.duplicate_of),
        )
        .where(Complaint.citizen_id == citizen_id)
        .order_by(Complaint.created_at.desc())
    )
    return list(db.execute(stmt).scalars().all())


def get_complaint_by_ref(db: Session, complaint_ref: str) -> Optional[Complaint]:
    """Find a complaint by human-readable reference ID e.g. CP-2026-XXXXX with eager relationships."""
    stmt = (
        select(Complaint)
        .options(
            joinedload(Complaint.citizen),
            joinedload(Complaint.assigned_officer),
            joinedload(Complaint.duplicate_of),
        )
        .where(Complaint.complaint_id == complaint_ref.strip().upper())
    )
    return db.execute(stmt).scalar_one_or_none()


def get_complaint_by_id(db: Session, complaint_id: int) -> Optional[Complaint]:
    """Find a complaint by database integer primary key ID with eager relationships."""
    stmt = (
        select(Complaint)
        .options(
            joinedload(Complaint.citizen),
            joinedload(Complaint.assigned_officer),
            joinedload(Complaint.duplicate_of),
        )
        .where(Complaint.id == complaint_id)
    )
    return db.execute(stmt).scalar_one_or_none()


def get_citizen_stats(db: Session, citizen_id: int) -> Dict[str, int]:
    """Calculate live complaint counts for the citizen in a single unified aggregate query."""
    stmt = (
        select(
            func.count(Complaint.id).label("total"),
            func.count(case((Complaint.status.in_([ComplaintStatus.PENDING.value, ComplaintStatus.UNDER_REVIEW.value]), 1))).label("pending"),
            func.count(case((Complaint.status == ComplaintStatus.IN_PROGRESS.value, 1))).label("in_progress"),
            func.count(case((Complaint.status == ComplaintStatus.RESOLVED.value, 1))).label("resolved"),
        )
        .where(Complaint.citizen_id == citizen_id)
    )
    row = db.execute(stmt).one()
    return {
        "total_complaints": row.total or 0,
        "pending_complaints": row.pending or 0,
        "in_progress_complaints": row.in_progress or 0,
        "resolved_complaints": row.resolved or 0,
    }
