"""CivicPulse - Officer Dashboard & Management Pydantic Schemas.

Serialization and validation models for officer dashboard metrics,
assigned grievance queues, status management, and assignment lists.
"""

from typing import List, Optional
from pydantic import BaseModel
from app.schemas.complaint import ComplaintOut


class OfficerStats(BaseModel):
    """Aggregate statistics for complaints assigned to the officer."""
    total_assigned: int = 0
    pending: int = 0
    under_review: int = 0
    in_progress: int = 0
    resolved: int = 0
    rejected: int = 0


class OfficerDetails(BaseModel):
    """Profile details of the authenticated field officer."""
    id: int
    full_name: str
    email: str
    role: str
    department: Optional[str] = None
    ward_number: Optional[int] = None
    phone_number: Optional[str] = None

    class Config:
        from_attributes = True


class OfficerDashboardOverview(BaseModel):
    """Combined dashboard response for the officer portal."""
    officer: OfficerDetails
    stats: OfficerStats
    recent_assigned_complaints: List[ComplaintOut]


class OfficerComplaintListResponse(BaseModel):
    """Paginated complaint list response for officer management queue."""
    items: List[ComplaintOut]
    total: int
    page: int
    page_size: int
    total_pages: int


class OfficerListItem(BaseModel):
    """Lightweight representation of an officer for assignment dropdowns."""
    id: int
    full_name: str
    email: str
    department: Optional[str] = None
    ward_number: Optional[int] = None

    class Config:
        from_attributes = True
