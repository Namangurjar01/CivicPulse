"""CivicPulse - API v1 Router Registration.

Aggregates modular endpoint routers:
- /auth: Authentication, RBAC, and user accounts.
- /citizen: Citizen dashboard, profile, and complaints overview.
- /complaints: Citizen grievance submission, timeline, and tracking.
- /notifications: In-app notifications and unread counters.
- /officers: Field engineer queues and resolution proof updates (Part 11).
- /wards: Ward geographic boundaries and spatial point lookup (Part 12).
- /analytics: Citywide KPIs and hotspot predictions (Part 13).
"""

from fastapi import APIRouter
from app.api.v1.endpoints import auth
from app.api.v1.endpoints import citizen
from app.api.v1.endpoints import complaints
from app.api.v1.endpoints import notifications
from app.api.v1.endpoints import officer
from app.api.v1.endpoints import admin
from app.api.v1.endpoints import spatial
from app.api.v1.endpoints import analytics
from app.api.v1.endpoints import hotspots
from app.api.v1.endpoints import predictions

api_router = APIRouter()

# Register Authentication endpoints
api_router.include_router(auth.router, prefix="/auth", tags=["Authentication & Access Control"])

# Register Citizen Dashboard & Profile endpoints
api_router.include_router(citizen.router, prefix="/citizen", tags=["Citizen Operations & Profile"])

# Register Complaint Reporting & Tracking endpoints
api_router.include_router(complaints.router, prefix="/complaints", tags=["Complaint Submission & Tracking"])

# Register In-App Notifications endpoints
api_router.include_router(notifications.router, prefix="/notifications", tags=["In-App Notifications"])

# Register Officer Operations & Management endpoints
api_router.include_router(officer.router, prefix="/officer", tags=["Officer & Grievance Management"])

# Register Administrator Governance & Monitoring endpoints
api_router.include_router(admin.router, prefix="/admin", tags=["Administrator Governance & Analytics"])

# Register PostGIS Spatial & Map endpoints
api_router.include_router(spatial.router, prefix="/spatial", tags=["PostGIS Spatial & Map Queries"])

# Register Municipal Analytics & Data Intelligence endpoints (Part 15)
api_router.include_router(analytics.router, prefix="/analytics", tags=["Municipal Analytics & Visualizations"])

# Register Geographic Hotspot & Recurring Issue Intelligence endpoints (Part 16)
api_router.include_router(hotspots.router, prefix="/hotspots", tags=["Geographic Hotspots & Recurring Issues"])

# Register Machine Learning & Predictive Intelligence endpoints (Part 17)
api_router.include_router(predictions.router, prefix="/predictions", tags=["Machine Learning & Predictive Intelligence"])
