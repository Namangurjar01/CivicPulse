"""CivicPulse - Spatial & Map Pydantic Schemas.

Serialization models for PostGIS spatial queries, bounding-box complaint filters,
and sanitized map markers omitting sensitive personal data.
"""

from datetime import datetime
from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field


class ComplaintSpatialMarker(BaseModel):
    """Sanitized complaint map marker strictly excluding sensitive citizen personal data."""
    id: int
    complaint_id: str
    title: str
    category: str
    location: str
    latitude: float
    longitude: float
    status: str
    ward_number: Optional[int] = None
    created_at: datetime
    image_url: Optional[str] = None
    assigned_officer_id: Optional[int] = None
    assigned_officer_name: Optional[str] = None
    urgency_score: float = 25.0
    priority: str = "LOW"
    duplicate_status: str = "NONE"

    class Config:
        from_attributes = True


class SpatialComplaintsResponse(BaseModel):
    """Spatial query response payload for interactive map visualizers."""
    total: int
    items: List[ComplaintSpatialMarker]
    bhopal_center: Dict[str, float] = {
        "latitude": 23.2599,
        "longitude": 77.4126,
    }
    status_counts: Dict[str, int] = Field(default_factory=dict)
