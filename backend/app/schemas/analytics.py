"""CivicPulse - Analytics Pydantic Schemas.

Serialization models for municipal data intelligence, trends over time,
categorical distributions, and field officer operational performance.
"""

from datetime import datetime
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field


class KPISummary(BaseModel):
    """Core key performance indicators for citywide grievance operations."""
    total_complaints: int = Field(0, description="Total complaints matching filter criteria")
    resolved_count: int = Field(0, description="Total resolved complaints")
    pending_count: int = Field(0, description="Complaints pending initial triage")
    in_progress_count: int = Field(0, description="Complaints currently under review or work in progress")
    rejected_count: int = Field(0, description="Rejected or invalid submissions")
    resolution_rate: float = Field(0.0, description="Resolution rate percentage (0.0 to 100.0%)")
    avg_resolution_hours: Optional[float] = Field(None, description="Average resolution time in hours")
    avg_resolution_days: Optional[float] = Field(None, description="Average resolution time in days")
    critical_count: int = Field(0, description="Complaints with CRITICAL priority (score 80-100)")
    high_count: int = Field(0, description="Complaints with HIGH priority (score 60-79)")
    active_officers_count: int = Field(0, description="Number of distinct officers handling complaints")


class TrendDataPoint(BaseModel):
    """Aggregated timeline metrics for complaints over time."""
    date: str = Field(..., description="Timestamp label (YYYY-MM-DD or period start)")
    total: int = Field(0, description="Total complaints logged in this period")
    resolved: int = Field(0, description="Total complaints resolved in this period")


class DistributionItem(BaseModel):
    """Categorical distribution breakdown with count and percentage."""
    label: str = Field(..., description="Category, status, or urgency level label")
    count: int = Field(0, description="Frequency count")
    percentage: float = Field(0.0, description="Percentage of total (0.0 to 100.0%)")


class WardDistributionItem(BaseModel):
    """Geographic breakdown across Bhopal municipal wards."""
    ward_number: int = Field(..., description="Municipal Ward Number (1-85)")
    count: int = Field(0, description="Total complaints in this ward")
    resolved_count: int = Field(0, description="Resolved complaints in this ward")
    resolution_rate: float = Field(0.0, description="Ward resolution rate percentage")


class OfficerPerformanceItem(BaseModel):
    """Field engineer resolution efficiency and workload metrics."""
    officer_id: int
    officer_name: str
    department: Optional[str] = None
    ward_number: Optional[int] = None
    assigned_count: int = Field(0, description="Total complaints assigned")
    resolved_count: int = Field(0, description="Total complaints resolved")
    in_progress_count: int = Field(0, description="Active work in progress")
    pending_count: int = Field(0, description="Pending review")
    resolution_rate: float = Field(0.0, description="Officer resolution rate percentage")
    avg_resolution_hours: Optional[float] = Field(None, description="Officer average resolution time in hours")


class AnalyticsDashboardResponse(BaseModel):
    """Aggregated municipal analytics intelligence payload."""
    kpis: KPISummary
    trends: List[TrendDataPoint]
    category_distribution: List[DistributionItem]
    status_distribution: List[DistributionItem]
    urgency_distribution: List[DistributionItem]
    ward_distribution: List[WardDistributionItem]
    officer_performance: List[OfficerPerformanceItem]
    applied_filters: Dict[str, Any] = Field(default_factory=dict)
