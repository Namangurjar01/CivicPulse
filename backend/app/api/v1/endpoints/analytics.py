"""CivicPulse - Municipal Data Intelligence & Analytics Endpoints.

Dedicated administrative analytics routes powered by PostgreSQL and Pandas:
- Executive KPI summaries (volume, resolution rate, resolution latency, critical flags).
- Multi-scale time-series trends (daily, weekly, monthly).
- Categorical domain distributions, status breakdowns, and ward density.
- Field engineer operations and resolution velocity.
- Strictly protected by ADMIN role authorization.
"""

from typing import Optional, List, Dict, Any
from datetime import datetime
from fastapi import APIRouter, Depends, Query, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_db, require_admin
from app.models.user import User
from app.schemas.analytics import (
    KPISummary,
    TrendDataPoint,
    DistributionItem,
    WardDistributionItem,
    OfficerPerformanceItem,
    AnalyticsDashboardResponse,
)
from app.services.analytics_service import get_analytics_dashboard

router = APIRouter()


@router.get(
    "/dashboard",
    response_model=AnalyticsDashboardResponse,
    summary="Get Comprehensive Municipal Analytics Intelligence Dashboard",
    description="Calculates executive KPIs, trends, distributions, and officer performance using Pandas and PostgreSQL. ADMIN only.",
)
def get_analytics_overview(
    start_date: Optional[datetime] = Query(None, description="Filter complaints created on or after this ISO date"),
    end_date: Optional[datetime] = Query(None, description="Filter complaints created on or before this ISO date"),
    category: Optional[str] = Query(None, description="Filter by problem category (e.g. Pothole, Drainage)"),
    ward: Optional[int] = Query(None, description="Filter by Bhopal municipal ward number (1-85)"),
    status: Optional[str] = Query(None, description="Filter by lifecycle status (PENDING, RESOLVED, etc.)"),
    priority: Optional[str] = Query(None, description="Filter by priority tier (CRITICAL, HIGH, MEDIUM, LOW)"),
    interval: str = Query("daily", pattern="^(daily|weekly|monthly)$", description="Trend timeline interval (daily, weekly, monthly)"),
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Retrieve full analytical intelligence payload with applied filters."""
    return get_analytics_dashboard(
        db=db,
        start_date=start_date,
        end_date=end_date,
        category=category,
        ward_number=ward,
        status_filter=status,
        priority=priority,
        interval=interval,
    )


@router.get(
    "/kpis",
    response_model=KPISummary,
    summary="Get Core Municipal Operations KPIs",
    description="Returns aggregate complaint volume, resolution rate %, avg resolution time, and critical count. ADMIN only.",
)
def get_kpis(
    start_date: Optional[datetime] = Query(None),
    end_date: Optional[datetime] = Query(None),
    category: Optional[str] = Query(None),
    ward: Optional[int] = Query(None),
    status: Optional[str] = Query(None),
    priority: Optional[str] = Query(None),
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Retrieve top-level KPI metrics."""
    data = get_analytics_dashboard(
        db=db,
        start_date=start_date,
        end_date=end_date,
        category=category,
        ward_number=ward,
        status_filter=status,
        priority=priority,
    )
    return data.kpis


@router.get(
    "/trends",
    response_model=List[TrendDataPoint],
    summary="Get Grievance Trends Over Time",
    description="Returns resampled timeline buckets (daily, weekly, monthly) with registered vs resolved volume. ADMIN only.",
)
def get_trends(
    start_date: Optional[datetime] = Query(None),
    end_date: Optional[datetime] = Query(None),
    category: Optional[str] = Query(None),
    ward: Optional[int] = Query(None),
    interval: str = Query("daily", pattern="^(daily|weekly|monthly)$"),
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Retrieve timeline trends."""
    data = get_analytics_dashboard(
        db=db,
        start_date=start_date,
        end_date=end_date,
        category=category,
        ward_number=ward,
        interval=interval,
    )
    return data.trends


@router.get(
    "/officers",
    response_model=List[OfficerPerformanceItem],
    summary="Get Field Engineer Operational Benchmarks",
    description="Returns assigned vs resolved counts, resolution rates, and turnaround times per field officer. ADMIN only.",
)
def get_officer_benchmarks(
    start_date: Optional[datetime] = Query(None),
    end_date: Optional[datetime] = Query(None),
    category: Optional[str] = Query(None),
    ward: Optional[int] = Query(None),
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Retrieve field officer workload and resolution efficiency."""
    data = get_analytics_dashboard(
        db=db,
        start_date=start_date,
        end_date=end_date,
        category=category,
        ward_number=ward,
    )
    return data.officer_performance
