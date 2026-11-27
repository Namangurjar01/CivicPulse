"""CivicPulse - Geographic Hotspot & Recurring Issue Schemas (Part 16).

Defines Pydantic request and response schemas for:
- Geographic Hotspot Clusters (PostGIS DBSCAN)
- Recurring Issue Locations & Chronicity
- Ward-Level Hotspot Summaries
- Cluster Detail Drilldowns with Complaint Items
"""

from datetime import datetime
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field


class HotspotComplaintItem(BaseModel):
    """Sanitized complaint record participating in a hotspot or recurring cluster."""
    id: int
    complaint_id: str
    title: str
    category: str
    status: str
    location: str
    latitude: float
    longitude: float
    ward_number: Optional[int] = None
    urgency_score: float = 25.0
    priority: str = "LOW"
    duplicate_status: str = "NONE"
    created_at: datetime


class GeographicHotspot(BaseModel):
    """Geographic cluster of nearby civic complaints identified via PostGIS DBSCAN."""
    cluster_id: int
    centroid_lat: float
    centroid_lon: float
    radius_meters: float
    total_complaints: int
    unresolved_count: int
    resolved_count: int
    density_level: str = Field(..., description="HIGH, MEDIUM, or LOW density classification")
    dominant_category: str
    category_counts: Dict[str, int]
    status_counts: Dict[str, int]
    urgency_distribution: Dict[str, int]
    avg_urgency_score: float
    ward_numbers: List[int]
    primary_location_name: str
    complaints: List[HotspotComplaintItem] = []


class RecurringIssueCluster(BaseModel):
    """Cluster of recurring complaints sharing the same category at the same location."""
    id: str
    category: str
    centroid_lat: float
    centroid_lon: float
    radius_meters: float
    recurrence_count: int
    unresolved_count: int
    resolved_count: int
    first_reported_at: datetime
    latest_reported_at: datetime
    timespan_days: float
    ward_number: Optional[int] = None
    location_name: str
    is_chronic: bool = Field(..., description="True if recurrence >= 3 or unresolved >= 2")
    complaints: List[HotspotComplaintItem] = []


class WardHotspotSummary(BaseModel):
    """Summary of spatial hotspots and recurring problem patterns by municipal ward."""
    ward_number: int
    ward_name: str
    total_complaints: int
    hotspots_count: int
    recurring_issues_count: int
    unresolved_count: int
    highest_density: str = Field("NONE", description="HIGH, MEDIUM, LOW, or NONE")
    dominant_category: str = "N/A"
    category_breakdown: Dict[str, int] = {}


class HotspotsSummaryResponse(BaseModel):
    """API response envelope for geographic hotspots query."""
    total_hotspots: int
    total_hotspot_complaints: int
    high_density_count: int
    medium_density_count: int
    low_density_count: int
    clustering_params: Dict[str, Any]
    hotspots: List[GeographicHotspot]


class RecurringIssuesResponse(BaseModel):
    """API response envelope for recurring civic problem locations query."""
    total_recurring_clusters: int
    total_recurring_complaints: int
    chronic_locations_count: int
    clusters: List[RecurringIssueCluster]


class WardHotspotSummariesResponse(BaseModel):
    """API response envelope for ward-level hotspot summaries."""
    total_wards_analyzed: int
    items: List[WardHotspotSummary]
