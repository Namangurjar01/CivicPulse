"""CivicPulse - Pydantic Validation Schemas Package.

Defines request/response data contracts and validation rules for:
- User schemas: UserCreate, UserLogin, UserResponse, Token, TokenPayload.
- Complaint schemas: ComplaintCreate, ComplaintUpdateStatus, ComplaintResponse, ComplaintDetailResponse.
- Ward schemas: WardCreate, WardResponse, WardBoundaryGeoJSON.
- Category schemas: CategoryCreate, CategoryResponse.
- Analytics schemas: WardPerformanceSummary, HotspotClusterResponse, SLABreachMetric.
"""

from typing import List

__all__: List[str] = [
    # Auth & Users
    "UserCreate",
    "UserLogin",
    "UserResponse",
    "Token",
    # Complaints
    "ComplaintCreate",
    "ComplaintStatusUpdate",
    "ComplaintResponse",
    "ComplaintDetailResponse",
    # Wards & Geospatial
    "WardResponse",
    "WardBoundaryGeoJSON",
    # Analytics & Hotspots
    "HotspotClusterResponse",
    "WardKPIReport",
]
