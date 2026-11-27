"""CivicPulse - Intelligence Pydantic Schemas.

Validation and serialization models for duplicate detection candidates,
urgency score telemetry, and administrative duplicate resolution requests.
"""

from datetime import datetime
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field


class DuplicateCandidate(BaseModel):
    """Potential duplicate grievance matching text, category, and spatial proximity."""
    complaint_id: str
    title: str
    category: str
    status: str
    location: str
    latitude: float
    longitude: float
    distance_meters: float
    similarity_score: float
    text_similarity: float
    ward_number: Optional[int] = None
    created_at: datetime
    image_url: Optional[str] = None
    is_suspected: bool = False


class DuplicateCheckRequest(BaseModel):
    """Pre-submission grievance payload to probe for duplicates."""
    title: str = Field(..., min_length=3, max_length=150)
    description: str = Field(..., min_length=5, max_length=2000)
    category: str
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)
    radius_meters: Optional[float] = Field(500.0, ge=50.0, le=2000.0)


class DuplicateCheckResponse(BaseModel):
    """Result of duplicate grievance candidate scan."""
    has_duplicates: bool
    highest_similarity: float
    candidates_count: int
    candidates: List[DuplicateCandidate]


class UrgencyBreakdown(BaseModel):
    """Algorithmic breakdown of urgency scoring factors."""
    category_baseline: int
    keyword_score: int
    matched_keywords: List[str]
    cluster_score: int
    nearby_unresolved_count: int
    infra_score: int
    aging_score: int
    total_score: float
    priority: str
    disclaimer: str


class DuplicateConfirmRequest(BaseModel):
    """Administrative request to confirm a duplicate relationship."""
    target_complaint_ref: str = Field(..., description="Master grievance reference ID this complaint duplicates")
    remarks: Optional[str] = Field(None, description="Optional administrative notes")


class DuplicateDismissRequest(BaseModel):
    """Administrative request to dismiss suspected duplicate status."""
    remarks: Optional[str] = Field(None, description="Optional administrative notes confirming unique issue")
