"""CivicPulse - Geographic Hotspot & Recurring Issue Endpoints (Part 16).

Provides PostGIS-powered spatial clustering and recurring problem intelligence:
- Geographic Hotspot Clusters (PostGIS DBSCAN in EPSG:3857)
- Recurring Issue Locations & Chronicity Analysis
- Ward-Level Hotspot Summaries
- Hotspot Cluster Detail Drilldowns
- Strictly protected by ADMIN role authorization
"""

from typing import Optional
from datetime import datetime
from fastapi import APIRouter, Depends, Query, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_db, require_admin
from app.models.user import User
from app.schemas.hotspots import (
    GeographicHotspot,
    HotspotsSummaryResponse,
    RecurringIssuesResponse,
    WardHotspotSummariesResponse,
)
from app.services.hotspot_service import (
    detect_geographic_hotspots,
    detect_recurring_issues,
    get_ward_hotspot_summaries,
    get_hotspot_details,
)

router = APIRouter()


@router.get(
    "",
    response_model=HotspotsSummaryResponse,
    summary="Get Geographic Hotspot Clusters (PostGIS DBSCAN)",
    description="Groups nearby complaints into geographic clusters with density ratings (HIGH/MEDIUM/LOW). Avoids single complaint false positives (min_points >= 2). ADMIN only.",
)
def get_geographic_hotspots(
    eps_meters: float = Query(400.0, ge=50.0, le=2500.0, description="DBSCAN epsilon clustering search radius in meters"),
    min_points: int = Query(2, ge=2, le=50, description="Minimum complaints to qualify as a hotspot (default: 2)"),
    category: Optional[str] = Query(None, description="Optional filter by problem domain category"),
    ward: Optional[int] = Query(None, ge=1, le=85, description="Optional filter by Bhopal municipal ward number"),
    date_from: Optional[datetime] = Query(None, description="Filter complaints created on or after this ISO date"),
    date_to: Optional[datetime] = Query(None, description="Filter complaints created on or before this ISO date"),
    severity: Optional[str] = Query(None, description="Optional filter by density level: HIGH, MEDIUM, LOW"),
    current_admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Retrieve spatial hotspot clusters computed dynamically via PostGIS."""
    return detect_geographic_hotspots(
        db=db,
        eps_meters=eps_meters,
        min_points=min_points,
        category=category,
        ward=ward,
        date_from=date_from,
        date_to=date_to,
        severity=severity,
    )


@router.get(
    "/recurring",
    response_model=RecurringIssuesResponse,
    summary="Get Recurring Issue Locations & Chronicity",
    description="Identifies areas where the same category of complaint repeatedly occurs and tracks chronicity. ADMIN only.",
)
def get_recurring_issues(
    proximity_meters: float = Query(250.0, ge=30.0, le=1500.0, description="Spatial proximity threshold in meters for same-category recurrence"),
    min_occurrences: int = Query(2, ge=2, le=50, description="Minimum repetitions to qualify as recurring (default: 2)"),
    category: Optional[str] = Query(None, description="Filter by problem category (e.g. Pothole, Garbage)"),
    ward: Optional[int] = Query(None, ge=1, le=85, description="Filter by municipal ward"),
    date_from: Optional[datetime] = Query(None, description="Filter complaints on or after this date"),
    date_to: Optional[datetime] = Query(None, description="Filter complaints on or before this date"),
    current_admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Retrieve recurring complaint clusters partitioned by category."""
    return detect_recurring_issues(
        db=db,
        proximity_meters=proximity_meters,
        min_occurrences=min_occurrences,
        category=category,
        ward=ward,
        date_from=date_from,
        date_to=date_to,
    )


@router.get(
    "/wards",
    response_model=WardHotspotSummariesResponse,
    summary="Get Ward-Level Hotspot and Recurring Issue Summaries",
    description="Aggregates spatial hotspots, recurring issues, and unresolved backlog by Bhopal municipal ward. ADMIN only.",
)
def get_ward_hotspots(
    date_from: Optional[datetime] = Query(None, description="Filter complaints on or after this date"),
    date_to: Optional[datetime] = Query(None, description="Filter complaints on or before this date"),
    current_admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Retrieve ward-level spatial intelligence summaries."""
    return get_ward_hotspot_summaries(db=db, date_from=date_from, date_to=date_to)


@router.get(
    "/{cluster_id}",
    response_model=GeographicHotspot,
    summary="Get Hotspot Cluster Drilldown Details",
    description="Retrieves granular details, complaint list, and urgency distribution for a specific cluster. ADMIN only.",
)
def get_single_hotspot_details(
    cluster_id: int,
    eps_meters: float = Query(400.0, ge=50.0, le=2500.0, description="DBSCAN epsilon radius in meters used to generate cluster"),
    min_points: int = Query(2, ge=2, le=50, description="Minimum points threshold"),
    current_admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Retrieve full details of a specific hotspot cluster."""
    hotspot = get_hotspot_details(db=db, cluster_id=cluster_id, eps_meters=eps_meters, min_points=min_points)
    if not hotspot:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Hotspot cluster #{cluster_id} not found under specified spatial parameters.",
        )
    return hotspot
