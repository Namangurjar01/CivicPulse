"""CivicPulse - API v1 Endpoint Controllers Package.

Contains route handlers:
- auth: User registration, login, and token refresh.
- complaints: Grievance submission, nearby radius search, and upvotes.
- officers: Ward queue, status progression, and photo verification.
- wards: Ward GeoJSON boundaries and spatial point lookup.
- analytics: Citywide metrics and hotspot prediction reports.
"""

from typing import List

__all__: List[str] = [
    "auth",
    "complaints",
    "officers",
    "wards",
    "analytics",
]
