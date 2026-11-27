"""CivicPulse - Complaint Pydantic Schemas.

Validation and serialization models for citizen grievance reporting,
spatial coordinates, and status tracking.
"""

from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field, field_validator

from app.models.complaint import ComplaintCategory, ComplaintStatus


class ComplaintBase(BaseModel):
    """Core grievance details."""
    title: str = Field(..., min_length=5, max_length=150, description="Short summary of the civic problem")
    description: str = Field(..., min_length=10, max_length=2000, description="Detailed problem description")
    category: str = Field(..., description="Problem category: Pothole, Garbage, Broken Streetlight, Water Leakage, Drainage, Other")
    location: str = Field(..., min_length=3, max_length=255, description="Street address, landmark, or area")
    latitude: float = Field(..., ge=-90.0, le=90.0, description="GPS Latitude (-90 to +90)")
    longitude: float = Field(..., ge=-180.0, le=180.0, description="GPS Longitude (-180 to +180)")
    ward_number: Optional[int] = Field(None, ge=1, le=85, description="Bhopal Municipal Ward Number (1-85)")

    @field_validator("category")
    @classmethod
    def validate_category(cls, val: str) -> str:
        """Validate problem category matches supported domains."""
        valid_cats = [c.value for c in ComplaintCategory]
        # Match case-insensitively or standard string
        match = next((c.value for c in ComplaintCategory if c.value.lower() == val.strip().lower()), None)
        if not match:
            raise ValueError(f"Category '{val}' is not valid. Must be one of: {valid_cats}")
        return match


class ComplaintCreate(ComplaintBase):
    """Complaint creation schema for JSON payload."""
    pass


class ComplaintOut(BaseModel):
    """Public representation of a submitted complaint."""
    id: int
    complaint_id: str
    citizen_id: int
    title: str
    description: str
    category: str
    location: str
    latitude: float
    longitude: float
    ward_number: Optional[int] = None
    image_url: Optional[str] = None
    status: str
    assigned_officer_id: Optional[int] = None
    assigned_officer_name: Optional[str] = None
    assigned_officer_department: Optional[str] = None
    resolution_notes: Optional[str] = None

    # Intelligence & Prioritization (Part 14)
    urgency_score: float = 25.0
    priority: str = "LOW"
    duplicate_status: str = "NONE"
    duplicate_of_id: Optional[int] = None
    duplicate_of_ref: Optional[str] = None
    duplicate_score: Optional[float] = None

    created_at: datetime
    updated_at: datetime
    citizen_name: Optional[str] = None

    class Config:
        from_attributes = True


class ComplaintSubmissionResponse(BaseModel):
    """Response returned upon successful grievance registration."""
    message: str = "Complaint registered successfully."
    reference_id: str
    complaint: ComplaintOut
