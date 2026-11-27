"""CivicPulse - Municipal Data Intelligence & Analytics Service.

Provides high-performance analytical aggregation using PostgreSQL and Pandas for:
1. Executive KPI Summary (Total volume, resolution rate %, avg resolution time, critical alerts).
2. Time-Series Trends over time with dynamic granularity (daily, weekly, monthly).
3. Categorical Distributions (domain, lifecycle status, urgency priority, municipal wards).
4. Field Officer Operations & Resolution Efficiency benchmarks.
5. Multi-dimensional filtering (date range, category, ward, status).
6. Safe edge-case handling for zero records / empty filter sets.
"""

from datetime import datetime, timezone
import math
from typing import Optional, List, Dict, Any

import pandas as pd
from sqlalchemy import select, and_, or_, desc, asc
from sqlalchemy.orm import Session

from app.models.complaint import Complaint, ComplaintStatus, PriorityLevel
from app.models.user import User, UserRole
from app.schemas.analytics import (
    KPISummary,
    TrendDataPoint,
    DistributionItem,
    WardDistributionItem,
    OfficerPerformanceItem,
    AnalyticsDashboardResponse,
)


def get_analytics_dashboard(
    db: Session,
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    category: Optional[str] = None,
    ward_number: Optional[int] = None,
    status_filter: Optional[str] = None,
    priority: Optional[str] = None,
    interval: str = "daily",
) -> AnalyticsDashboardResponse:
    """Compute comprehensive municipal intelligence metrics with dynamic filtering and Pandas aggregation."""
    # 1. Build SQLAlchemy query filters
    filters = []

    if start_date:
        filters.append(Complaint.created_at >= start_date)
    if end_date:
        filters.append(Complaint.created_at <= end_date)
    if category and category.strip() and category.upper() != "ALL":
        filters.append(Complaint.category == category.strip())
    if ward_number is not None:
        filters.append(Complaint.ward_number == ward_number)
    if status_filter and status_filter.strip() and status_filter.upper() != "ALL":
        filters.append(Complaint.status == status_filter.strip().upper())
    if priority and priority.strip() and priority.upper() != "ALL":
        filters.append(Complaint.priority == priority.strip().upper())

    # Execute complaint query
    stmt = select(Complaint).where(*filters).order_by(asc(Complaint.created_at))
    complaints = db.execute(stmt).scalars().all()

    applied_filters = {
        "start_date": start_date.isoformat() if start_date else None,
        "end_date": end_date.isoformat() if end_date else None,
        "category": category if category and category != "ALL" else None,
        "ward_number": ward_number,
        "status": status_filter if status_filter and status_filter != "ALL" else None,
        "priority": priority if priority and priority != "ALL" else None,
        "interval": interval,
    }

    # 2. Extract into Pandas DataFrame
    records = []
    for c in complaints:
        created = c.created_at
        updated = c.updated_at
        is_resolved = (c.status == ComplaintStatus.RESOLVED.value)

        # Resolution elapsed duration in hours
        res_hours = None
        if is_resolved and updated and created:
            # Normalize timezones
            dt_created = created if created.tzinfo else created.replace(tzinfo=timezone.utc)
            dt_updated = updated if updated.tzinfo else updated.replace(tzinfo=timezone.utc)
            diff = (dt_updated - dt_created).total_seconds()
            res_hours = max(0.1, round(diff / 3600.0, 1))

        records.append({
            "id": c.id,
            "complaint_id": c.complaint_id,
            "created_at": created,
            "updated_at": updated,
            "category": c.category,
            "status": c.status,
            "ward_number": c.ward_number or 0,
            "priority": c.priority or PriorityLevel.LOW.value,
            "urgency_score": c.urgency_score if c.urgency_score is not None else 25.0,
            "assigned_officer_id": c.assigned_officer_id,
            "is_resolved": is_resolved,
            "resolution_hours": res_hours,
        })

    df = pd.DataFrame(records)

    # 3. Handle Empty Dataset safely
    if df.empty:
        return AnalyticsDashboardResponse(
            kpis=KPISummary(
                total_complaints=0,
                resolved_count=0,
                pending_count=0,
                in_progress_count=0,
                rejected_count=0,
                resolution_rate=0.0,
                avg_resolution_hours=None,
                avg_resolution_days=None,
                critical_count=0,
                high_count=0,
                active_officers_count=0,
            ),
            trends=[],
            category_distribution=[],
            status_distribution=[],
            urgency_distribution=[],
            ward_distribution=[],
            officer_performance=_get_all_officers_empty(db),
            applied_filters=applied_filters,
        )

    # Convert created_at to datetime in Pandas
    df["created_at"] = pd.to_datetime(df["created_at"], utc=True)

    # 4. Compute Executive KPIs
    total_count = len(df)
    resolved_count = int(df["is_resolved"].sum())
    pending_count = int((df["status"] == ComplaintStatus.PENDING.value).sum())
    in_progress_count = int(
        df["status"].isin([ComplaintStatus.UNDER_REVIEW.value, ComplaintStatus.IN_PROGRESS.value]).sum()
    )
    rejected_count = int((df["status"] == ComplaintStatus.REJECTED.value).sum())

    resolution_rate = round((resolved_count / total_count * 100.0), 1) if total_count > 0 else 0.0

    resolved_hours_series = df.loc[df["is_resolved"] & df["resolution_hours"].notna(), "resolution_hours"]
    avg_hours = round(float(resolved_hours_series.mean()), 1) if not resolved_hours_series.empty else None
    avg_days = round(avg_hours / 24.0, 1) if avg_hours is not None else None

    critical_count = int((df["priority"] == PriorityLevel.CRITICAL.value).sum())
    high_count = int((df["priority"] == PriorityLevel.HIGH.value).sum())
    active_officers_count = int(df["assigned_officer_id"].dropna().nunique())

    kpis = KPISummary(
        total_complaints=total_count,
        resolved_count=resolved_count,
        pending_count=pending_count,
        in_progress_count=in_progress_count,
        rejected_count=rejected_count,
        resolution_rate=resolution_rate,
        avg_resolution_hours=avg_hours,
        avg_resolution_days=avg_days,
        critical_count=critical_count,
        high_count=high_count,
        active_officers_count=active_officers_count,
    )

    # 5. Compute Timeline Trends with Pandas
    trends = _compute_timeline_trends(df, interval)

    # 6. Compute Categorical Distributions
    category_distribution = _compute_distribution(df, "category", total_count)
    status_distribution = _compute_distribution(df, "status", total_count)
    urgency_distribution = _compute_distribution(df, "priority", total_count)

    # 7. Compute Ward Distribution
    ward_distribution = _compute_ward_distribution(df)

    # 8. Compute Officer Performance
    officer_performance = _compute_officer_performance(db, df)

    return AnalyticsDashboardResponse(
        kpis=kpis,
        trends=trends,
        category_distribution=category_distribution,
        status_distribution=status_distribution,
        urgency_distribution=urgency_distribution,
        ward_distribution=ward_distribution,
        officer_performance=officer_performance,
        applied_filters=applied_filters,
    )


# ============================================================================
# HELPER AGGREGATION FUNCTIONS
# ============================================================================

def _compute_timeline_trends(df: pd.DataFrame, interval: str) -> List[TrendDataPoint]:
    """Resample complaints over time into uniform intervals using Pandas."""
    if df.empty:
        return []

    # Choose resampling rule
    rule_map = {
        "daily": "D",
        "weekly": "W",
        "monthly": "ME",
    }
    freq = rule_map.get(interval.lower(), "D")

    # Set datetime index
    ts_df = df.set_index("created_at")

    # Total complaints per bucket
    total_series = ts_df["id"].resample(freq).count()

    # Resolved complaints in the same bucket
    resolved_series = ts_df["is_resolved"].resample(freq).sum().astype(int)

    trends = []
    for dt_index, count in total_series.items():
        if interval.lower() == "monthly":
            date_str = dt_index.strftime("%Y-%m")
        elif interval.lower() == "weekly":
            date_str = f"Wk of {dt_index.strftime('%Y-%m-%d')}"
        else:
            date_str = dt_index.strftime("%Y-%m-%d")

        res_count = int(resolved_series.get(dt_index, 0))
        trends.append(TrendDataPoint(
            date=date_str,
            total=int(count),
            resolved=res_count,
        ))

    return trends


def _compute_distribution(df: pd.DataFrame, col: str, total_count: int) -> List[DistributionItem]:
    """Group by a column and calculate frequencies and percentages."""
    if df.empty or col not in df.columns:
        return []

    counts = df[col].value_counts()
    items = []
    for label, count in counts.items():
        pct = round((count / total_count * 100.0), 1) if total_count > 0 else 0.0
        items.append(DistributionItem(
            label=str(label),
            count=int(count),
            percentage=pct,
        ))
    return items


def _compute_ward_distribution(df: pd.DataFrame) -> List[WardDistributionItem]:
    """Calculate grievance frequency and resolution rate per Bhopal municipal ward."""
    if df.empty:
        return []

    # Exclude 0/unassigned ward if present
    ward_df = df[df["ward_number"] > 0]
    if ward_df.empty:
        return []

    grouped = ward_df.groupby("ward_number").agg(
        total=("id", "count"),
        resolved=("is_resolved", "sum"),
    ).reset_index()

    grouped = grouped.sort_values(by="ward_number")

    items = []
    for _, row in grouped.iterrows():
        t = int(row["total"])
        r = int(row["resolved"])
        rate = round((r / t * 100.0), 1) if t > 0 else 0.0
        items.append(WardDistributionItem(
            ward_number=int(row["ward_number"]),
            count=t,
            resolved_count=r,
            resolution_rate=rate,
        ))
    return items


def _compute_officer_performance(db: Session, df: pd.DataFrame) -> List[OfficerPerformanceItem]:
    """Aggregate individual field engineer workloads and resolution times."""
    officers = db.execute(
        select(User).where(User.role == UserRole.OFFICER).order_by(asc(User.full_name))
    ).scalars().all()

    items = []
    for off in officers:
        off_df = df[df["assigned_officer_id"] == off.id] if not df.empty else pd.DataFrame()

        assigned_cnt = len(off_df)
        resolved_cnt = int(off_df["is_resolved"].sum()) if not off_df.empty else 0
        in_prog_cnt = int(
            off_df["status"].isin([ComplaintStatus.UNDER_REVIEW.value, ComplaintStatus.IN_PROGRESS.value]).sum()
        ) if not off_df.empty else 0
        pending_cnt = int((off_df["status"] == ComplaintStatus.PENDING.value).sum()) if not off_df.empty else 0

        rate = round((resolved_cnt / assigned_cnt * 100.0), 1) if assigned_cnt > 0 else 0.0

        res_hours_sub = off_df.loc[off_df["is_resolved"] & off_df["resolution_hours"].notna(), "resolution_hours"] if not off_df.empty else pd.Series(dtype=float)
        avg_h = round(float(res_hours_sub.mean()), 1) if not res_hours_sub.empty else None

        items.append(OfficerPerformanceItem(
            officer_id=off.id,
            officer_name=off.full_name,
            department=off.department or "Field Operations",
            ward_number=off.ward_number,
            assigned_count=assigned_cnt,
            resolved_count=resolved_cnt,
            in_progress_count=in_prog_cnt,
            pending_count=pending_cnt,
            resolution_rate=rate,
            avg_resolution_hours=avg_h,
        ))

    return items


def _get_all_officers_empty(db: Session) -> List[OfficerPerformanceItem]:
    """Return zeroed officer benchmarks when filter matches 0 complaints."""
    officers = db.execute(
        select(User).where(User.role == UserRole.OFFICER).order_by(asc(User.full_name))
    ).scalars().all()

    return [
        OfficerPerformanceItem(
            officer_id=off.id,
            officer_name=off.full_name,
            department=off.department or "Field Operations",
            ward_number=off.ward_number,
            assigned_count=0,
            resolved_count=0,
            in_progress_count=0,
            pending_count=0,
            resolution_rate=0.0,
            avg_resolution_hours=None,
        )
        for off in officers
    ]
