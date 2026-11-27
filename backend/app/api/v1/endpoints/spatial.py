"""CivicPulse - PostGIS Spatial Queries & Map Endpoints.

Dedicated spatial endpoints providing bounding-box envelope lookups,
sanitized map markers, and role-based grievance spatial data for Leaflet maps.
"""

from typing import Optional
from fastapi import APIRouter, Depends, Query, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_db, get_current_active_user
from app.models.user import User
from app.schemas.spatial import SpatialComplaintsResponse
from app.services.spatial_service import query_spatial_complaints

router = APIRouter()


@router.get(
    "/complaints",
    response_model=SpatialComplaintsResponse,
    summary="Get complaints within bounding box and spatial filters",
    description="Returns sanitized complaint markers for Leaflet maps using PostGIS ST_Within. Citizens cannot access other citizens' private data.",
)
def get_spatial_complaints(
    min_lat: Optional[float] = Query(None, description="Minimum latitude for bounding box"),
    max_lat: Optional[float] = Query(None, description="Maximum latitude for bounding box"),
    min_lon: Optional[float] = Query(None, description="Minimum longitude for bounding box"),
    max_lon: Optional[float] = Query(None, description="Maximum longitude for bounding box"),
    category: Optional[str] = Query(None, description="Filter by problem category"),
    status: Optional[str] = Query(None, description="Filter by status: PENDING, UNDER_REVIEW, IN_PROGRESS, RESOLVED, REJECTED"),
    ward: Optional[int] = Query(None, description="Filter by ward number"),
    assigned_only: bool = Query(False, description="Whether to filter only assigned complaints for officers"),
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """Query complaints spatially with PostGIS bounding box and role protections."""
    return query_spatial_complaints(
        db=db,
        user=current_user,
        min_lat=min_lat,
        max_lat=max_lat,
        min_lon=min_lon,
        max_lon=max_lon,
        category=category,
        status_filter=status,
        ward=ward,
        assigned_only=assigned_only,
    )
