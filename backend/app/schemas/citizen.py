"""CivicPulse - Citizen Schemas.

Data models for citizen dashboard statistics, complaint summaries,
and profile management.
"""

from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, Field

from app.schemas.user import UserOut


class CitizenProfileUpdate(BaseModel):
    """Schema for updating citizen personal profile and ward info."""
    full_name: Optional[str] = Field(None, min_length=2, max_length=100, description="Full citizen name")
    phone_number: Optional[str] = Field(None, max_length=20, description="Mobile contact number")
    ward_number: Optional[int] = Field(None, ge=1, le=85, description="Bhopal Municipal Ward Number (1-85)")


class ChangePasswordRequest(BaseModel):
    """Schema for secure citizen password change."""
    current_password: str = Field(..., min_length=1, description="Existing account password")
    new_password: str = Field(..., min_length=8, description="New password (minimum 8 characters)")


class CitizenStats(BaseModel):
    """Metrics for complaints filed by the citizen."""
    total_complaints: int = Field(0, description="Total complaints submitted by this citizen")
    pending_complaints: int = Field(0, description="Complaints awaiting initial municipal review")
    in_progress_complaints: int = Field(0, description="Complaints assigned to field engineers")
    resolved_complaints: int = Field(0, description="Complaints verified and closed with proof")


class ComplaintSummary(BaseModel):
    """High-level summary of a citizen's complaint."""
    id: int
    complaint_id: str
    category: str
    title: str
    description: Optional[str] = None
    status: str
    location: str
    ward_number: Optional[int] = None
    urgency_score: float = 25.0
    priority: str = "LOW"
    duplicate_status: str = "NONE"
    created_at: datetime
    updated_at: datetime


class CitizenDashboardOverview(BaseModel):
    """Aggregated citizen dashboard payload."""
    citizen: UserOut
    stats: CitizenStats
    recent_complaints: List[ComplaintSummary] = Field(default_factory=list)
