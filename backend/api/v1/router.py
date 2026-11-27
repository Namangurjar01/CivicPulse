"""CivicPulse - API v1 Central Router Blueprint.

Aggregates modular endpoint routers under their respective resource prefixes:
- /auth: Authentication and user registration.
- /complaints: Citizen grievance submission, tracking, and upvotes.
- /officers: Field engineer queues, status updates, and proof verification.
- /wards: Ward geographic boundaries and jurisdiction lookups.
- /analytics: Citywide KPIs, department performance, and hotspot predictions.
"""

from typing import List, Dict, Any


def get_v1_router_blueprint() -> Dict[str, List[Dict[str, Any]]]:
    """Provides a structural representation of registered v1 route modules."""
    return {
        "modules": [
            {"prefix": "/auth", "tags": ["Authentication"]},
            {"prefix": "/complaints", "tags": ["Complaints"]},
            {"prefix": "/officers", "tags": ["Officer Management"]},
            {"prefix": "/wards", "tags": ["Wards & GIS"]},
            {"prefix": "/analytics", "tags": ["Citywide Analytics"]},
        ]
    }
