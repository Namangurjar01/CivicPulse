"""CivicPulse - Spatial Query Service.

Executes PostGIS geometry bounding-box spatial envelope queries (SRID 4326),
bounding filters, and role-sanitized map marker serialization.
"""

from typing import Optional, List, Dict
from sqlalchemy import select, func, and_
from sqlalchemy.orm import Session

from app.models.user import User, UserRole
from app.models.complaint import Complaint
from app.schemas.spatial import ComplaintSpatialMarker, SpatialComplaintsResponse


def to_spatial_marker(c: Complaint) -> ComplaintSpatialMarker:
    """Transform Complaint ORM instance into sanitized map marker (omits private citizen details)."""
    return ComplaintSpatialMarker(
        id=c.id,
        complaint_id=c.complaint_id,
        title=c.title,
        category=c.category,
        location=c.location,
        latitude=c.latitude,
        longitude=c.longitude,
        status=c.status,
        ward_number=c.ward_number,
        created_at=c.created_at,
        image_url=c.image_url,
        assigned_officer_id=c.assigned_officer_id,
        assigned_officer_name=c.assigned_officer.full_name if c.assigned_officer else None,
        urgency_score=getattr(c, "urgency_score", 25.0) or 25.0,
        priority=getattr(c, "priority", "LOW") or "LOW",
        duplicate_status=getattr(c, "duplicate_status", "NONE") or "NONE",
    )


def query_spatial_complaints(
    db: Session,
    user: User,
    min_lat: Optional[float] = None,
    max_lat: Optional[float] = None,
    min_lon: Optional[float] = None,
    max_lon: Optional[float] = None,
    category: Optional[str] = None,
    status_filter: Optional[str] = None,
    ward: Optional[int] = None,
    assigned_only: bool = False,
) -> SpatialComplaintsResponse:
    """Retrieve complaints within spatial bounds or role filters using PostGIS ST_Within."""
    filters = []

    # 1. Role-based isolation if assigned_only is requested
    if assigned_only:
        if user.role == UserRole.OFFICER:
            filters.append(Complaint.assigned_officer_id == user.id)
        elif user.role == UserRole.CITIZEN:
            filters.append(Complaint.citizen_id == user.id)

    # 2. PostGIS Bounding-Box Spatial Envelope (SRID 4326)
    if (
        min_lat is not None
        and max_lat is not None
        and min_lon is not None
        and max_lon is not None
    ):
        # ST_MakeEnvelope(min_x, min_y, max_x, max_y, srid) where x=lon, y=lat
        envelope = func.ST_MakeEnvelope(min_lon, min_lat, max_lon, max_lat, 4326)
        filters.append(func.ST_Within(Complaint.coordinates, envelope))

    # 3. Categorical & Status Filters
    if category and category.strip() and category.upper() != "ALL":
        filters.append(Complaint.category == category.strip())

    if status_filter and status_filter.strip() and status_filter.upper() != "ALL":
        filters.append(Complaint.status == status_filter.strip().upper())

    if ward is not None:
        filters.append(Complaint.ward_number == ward)

    stmt = select(Complaint).where(*filters).order_by(Complaint.created_at.desc())
    complaints = db.execute(stmt).scalars().all()

    # Calculate status count tally for legend
    status_counts: Dict[str, int] = {}
    markers = []
    for c in complaints:
        status_counts[c.status] = status_counts.get(c.status, 0) + 1
        markers.append(to_spatial_marker(c))

    return SpatialComplaintsResponse(
        total=len(markers),
        items=markers,
        bhopal_center={"latitude": 23.2599, "longitude": 77.4126},
        status_counts=status_counts,
    )
