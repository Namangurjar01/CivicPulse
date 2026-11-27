"""CivicPulse - Admin Dashboard & Citywide Governance Pydantic Schemas.

Serialization and validation models for citywide grievance analytics,
KPI metrics, user governance, and officer account management.
"""

from datetime import datetime
from typing import List, Optional, Dict, Any
from pydantic import BaseModel, EmailStr, Field

from app.schemas.complaint import ComplaintOut


class AdminOverviewStats(BaseModel):
    """Real-time municipal grievance and registration metrics from PostgreSQL."""
    total_complaints: int
    pending_complaints: int
    under_review_complaints: int
    in_progress_complaints: int
    resolved_complaints: int
    rejected_complaints: int
    total_citizens: int
    total_officers: int
    active_officers: int


class CategoryDistributionItem(BaseModel):
    """Grievance volume by category."""
    category: str
    count: int
    percentage: float


class WardDistributionItem(BaseModel):
    """Grievance volume by municipal ward."""
    ward_number: int
    count: int


class OfficerWorkloadItem(BaseModel):
    """Operational productivity by assigned field officer."""
    officer_id: int
    officer_name: str
    email: str
    department: Optional[str] = None
    ward_number: Optional[int] = None
    total_assigned: int
    pending: int
    under_review: int
    in_progress: int
    resolved: int
    rejected: int
    is_active: bool


class TimelineDataPoint(BaseModel):
    """Complaints received count grouped by date."""
    date: str
    count: int


class AdminPerformanceMetrics(BaseModel):
    """Comprehensive municipal performance intelligence."""
    resolution_rate: float
    avg_resolution_hours: Optional[float] = None
    complaints_over_time: List[TimelineDataPoint]
    category_distribution: List[CategoryDistributionItem]
    ward_distribution: List[WardDistributionItem]
    officer_workloads: List[OfficerWorkloadItem]


class AdminDashboardResponse(BaseModel):
    """Unified administration portal dashboard payload."""
    stats: AdminOverviewStats
    performance: AdminPerformanceMetrics
    recent_complaints: List[ComplaintOut]


class AdminUserOut(BaseModel):
    """Public administrator view of a registered platform user."""
    id: int
    full_name: str
    email: str
    role: str
    phone_number: Optional[str] = None
    ward_number: Optional[int] = None
    department: Optional[str] = None
    is_active: bool
    created_at: datetime
    complaints_count: int = 0

    class Config:
        from_attributes = True


class AdminUserListResponse(BaseModel):
    """Paginated list of platform users."""
    items: List[AdminUserOut]
    total: int
    page: int
    page_size: int
    total_pages: int


class OfficerCreateRequest(BaseModel):
    """Payload to create a new field engineer officer account (strictly prevents role escalation)."""
    full_name: str = Field(..., min_length=2, max_length=100, description="Officer full legal name")
    email: EmailStr = Field(..., description="Official government / municipal email address")
    password: str = Field(..., min_length=8, description="Secure initial password")
    phone_number: Optional[str] = Field(None, description="Contact phone number")
    department: Optional[str] = Field(None, max_length=100, description="Municipal department or unit")
    ward_number: Optional[int] = Field(None, ge=1, le=85, description="Primary assigned Bhopal ward (1-85)")


class OfficerUpdateRequest(BaseModel):
    """Payload to update an existing officer's departmental or ward assignment."""
    full_name: Optional[str] = Field(None, min_length=2, max_length=100)
    phone_number: Optional[str] = None
    department: Optional[str] = Field(None, max_length=100)
    ward_number: Optional[int] = Field(None, ge=1, le=85)
    is_active: Optional[bool] = None


class UserStatusUpdateRequest(BaseModel):
    """Payload to activate or deactivate an account."""
    is_active: bool = Field(..., description="Target active account status")


class AdminComplaintListResponse(BaseModel):
    """Citywide paginated complaint management response."""
    items: List[ComplaintOut]
    total: int
    page: int
    page_size: int
    total_pages: int
