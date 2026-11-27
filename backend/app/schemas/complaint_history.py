"""CivicPulse - Complaint Status History & Timeline Schemas.

Data models for tracking grievance status transitions, officer remarks,
and visual progress timelines.
"""

from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, Field, model_validator

from app.models.complaint import ComplaintStatus


class StatusTransitionOut(BaseModel):
    """Audit transition step in a complaint's lifecycle."""
    id: int
    from_status: Optional[str] = None
    to_status: str
    remarks: Optional[str] = None
    changed_by_name: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class ComplaintStatusUpdateRequest(BaseModel):
    """Payload to transition a complaint status (Officers / Admins only)."""
    status: ComplaintStatus
    remarks: Optional[str] = Field(None, max_length=500, description="Field inspection or status transition remarks")
    resolution_notes: Optional[str] = Field(None, max_length=2000, description="Technical resolution notes")

    @model_validator(mode="after")
    def validate_transition_details(self):
        if self.status == ComplaintStatus.REJECTED:
            if not self.remarks or not self.remarks.strip():
                raise ValueError("A mandatory rejection reason must be provided when rejecting a complaint.")
        return self


class ComplaintAssignRequest(BaseModel):
    """Payload to assign a complaint to an officer (Admins only)."""
    officer_id: int = Field(..., description="ID of the municipal field officer to assign")
    notes: Optional[str] = Field(None, max_length=500, description="Optional assignment instructions")


class ComplaintTimelineResponse(BaseModel):
    """Comprehensive lifecycle timeline response."""
    complaint_ref: str
    title: str
    category: str
    current_status: str
    created_at: datetime
    updated_at: datetime
    history: List[StatusTransitionOut]
