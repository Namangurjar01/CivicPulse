"""CivicPulse - Business Logic Services Package.

Encapsulates core domain operations and workflows:
- ComplaintService:
    - Submission validation and ticket number generation.
    - Automatic ward assignment via PostGIS ST_Contains.
    - Status lifecycle transitions with proof-of-work enforcement.
- WardService:
    - Ward boundary loading and spatial containment queries.
    - Officer allocation and workload balancing.
- AnalyticsService:
    - Aggregation of resolution metrics, SLA compliance, and trend reports.
- MLIntegrationService:
    - Interface with Scikit-learn models for NLP triage and spatial hotspot detection.
"""

from typing import List

__all__: List[str] = [
    "ComplaintService",
    "WardService",
    "AnalyticsService",
    "MLIntegrationService",
]
