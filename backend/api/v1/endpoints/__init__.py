"""CivicPulse - API v1 Endpoint Controllers Package.

Contains discrete route handlers for:
- auth.py: User sign-up, login, token refresh, and profile fetching.
- complaints.py: Complaint CRUD, geospatial search, and upvoting.
- officers.py: Ward-level triage queue, status transition with photo uploads.
- wards.py: Ward boundary GeoJSON delivery and spatial point lookup.
- analytics.py: Plotly-compatible dataset endpoints and hotspot clusters.
"""

from typing import List

__all__: List[str] = [
    "auth",
    "complaints",
    "officers",
    "wards",
    "analytics",
]
