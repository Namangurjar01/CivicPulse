"""CivicPulse - Geographic Hotspot & Recurring Issue Service (Part 16).

Implements deterministic spatial intelligence via PostGIS:
1. Geographic Hotspot Detection (PostGIS ST_ClusterDBSCAN in EPSG 3857 meters)
2. Density classification (HIGH, MEDIUM, LOW)
3. Recurring Civic Issue Detection (Category-partitioned PostGIS spatial clustering)
4. Ward-Level Hotspot & Recurring Issue Summaries
5. Hotspot Cluster Details Drilldown
"""

import math
from datetime import datetime, timezone
from typing import Optional, List, Dict, Any, Tuple
from collections import Counter

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.schemas.hotspots import (
    HotspotComplaintItem,
    GeographicHotspot,
    RecurringIssueCluster,
    WardHotspotSummary,
    HotspotsSummaryResponse,
    RecurringIssuesResponse,
    WardHotspotSummariesResponse,
)

BHOPAL_WARD_NAMES: Dict[int, str] = {
    7: "Ward 7 - Old City / Royal Market",
    12: "Ward 12 - TT Nagar / New Market",
    23: "Ward 23 - Arera Colony / Habibganj",
    31: "Ward 31 - Kolar Road / Sarvdharm",
    45: "Ward 45 - MP Nagar Zone 1 & 2",
    54: "Ward 54 - Shahpura / Gulmohar",
    62: "Ward 62 - BHEL / Govindpura",
}


def get_ward_name(ward_num: Optional[int]) -> str:
    """Return user-friendly Bhopal ward label."""
    if not ward_num or ward_num <= 0:
        return "Unassigned Ward / Municipal Buffer"
    return BHOPAL_WARD_NAMES.get(ward_num, f"Ward {ward_num} - Bhopal Municipal Zone")


def haversine_distance_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculate great-circle distance between two geographic coordinates in meters."""
    R = 6371000.0  # Earth radius in meters
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    delta_phi = math.radians(lat2 - lat1)
    delta_lambda = math.radians(lon2 - lon1)
    a = (
        math.sin(delta_phi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * (math.sin(delta_lambda / 2.0) ** 2)
    )
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1.0 - a)))
    return R * c


def row_to_hotspot_item(row: Any) -> HotspotComplaintItem:
    """Map SQL row to HotspotComplaintItem."""
    created_val = row.created_at
    if created_val and getattr(created_val, "tzinfo", None) is None:
        created_val = created_val.replace(tzinfo=timezone.utc)

    return HotspotComplaintItem(
        id=int(row.id),
        complaint_id=str(row.complaint_id),
        title=str(row.title),
        category=str(row.category),
        status=str(row.status),
        location=str(row.location),
        latitude=float(row.latitude),
        longitude=float(row.longitude),
        ward_number=int(row.ward_number) if row.ward_number is not None else None,
        urgency_score=float(row.urgency_score or 25.0),
        priority=str(row.priority or "LOW"),
        duplicate_status=str(row.duplicate_status or "NONE"),
        created_at=created_val,
    )


def detect_geographic_hotspots(
    db: Session,
    eps_meters: float = 400.0,
    min_points: int = 2,
    category: Optional[str] = None,
    ward: Optional[int] = None,
    date_from: Optional[datetime] = None,
    date_to: Optional[datetime] = None,
    severity: Optional[str] = None,
) -> HotspotsSummaryResponse:
    """Detect geographic complaint clusters using PostGIS ST_ClusterDBSCAN.

    Ensures that single isolated complaints are not treated as hotspots (min_points >= 2).
    Classifies clusters into HIGH, MEDIUM, and LOW density zones.
    """
    eps = max(50.0, min(float(eps_meters), 2500.0))
    min_pts = max(2, int(min_points))

    # Base query utilizing PostGIS ST_ClusterDBSCAN in EPSG:3857 (meters)
    where_clauses = ["c.coordinates IS NOT NULL"]
    params: Dict[str, Any] = {
        "eps": eps,
        "min_points": min_pts,
    }

    if category and category.strip().upper() != "ALL":
        where_clauses.append("c.category = :cat")
        params["cat"] = category.strip()

    if ward and ward > 0:
        where_clauses.append("c.ward_number = :ward")
        params["ward"] = ward

    if date_from:
        where_clauses.append("c.created_at >= :date_from")
        params["date_from"] = date_from

    if date_to:
        where_clauses.append("c.created_at <= :date_to")
        params["date_to"] = date_to

    where_sql = " AND ".join(where_clauses)

    query_sql = text(f"""
        SELECT
            c.id,
            c.complaint_id,
            c.title,
            c.category,
            c.status,
            c.location,
            c.latitude,
            c.longitude,
            c.ward_number,
            COALESCE(c.urgency_score, 25.0) AS urgency_score,
            COALESCE(c.priority, 'LOW') AS priority,
            COALESCE(c.duplicate_status, 'NONE') AS duplicate_status,
            c.created_at,
            ST_ClusterDBSCAN(ST_Transform(c.coordinates, 3857), eps := :eps, minpoints := :min_points) OVER () AS cluster_id
        FROM complaints c
        WHERE {where_sql}
        ORDER BY cluster_id, c.created_at DESC;
    """)

    rows = db.execute(query_sql, params).fetchall()

    # Group points by non-null cluster_id (DBSCAN noise points return NULL)
    clusters_map: Dict[int, List[HotspotComplaintItem]] = {}
    for r in rows:
        cid = r.cluster_id
        if cid is not None:
            cid_int = int(cid)
            if cid_int not in clusters_map:
                clusters_map[cid_int] = []
            clusters_map[cid_int].append(row_to_hotspot_item(r))

    hotspots: List[GeographicHotspot] = []

    for cid, items in clusters_map.items():
        total_pts = len(items)
        if total_pts < min_pts:
            continue

        lats = [it.latitude for it in items]
        lons = [it.longitude for it in items]
        c_lat = round(sum(lats) / total_pts, 6)
        c_lon = round(sum(lons) / total_pts, 6)

        # Radius: max distance from centroid to any complaint in cluster
        max_dist = max(haversine_distance_meters(c_lat, c_lon, it.latitude, it.longitude) for it in items)
        radius = round(max(50.0, max_dist), 1)

        unresolved_cnt = sum(1 for it in items if it.status not in ("RESOLVED", "REJECTED"))
        resolved_cnt = sum(1 for it in items if it.status == "RESOLVED")

        # Distributions within cluster
        cat_counts = Counter(it.category for it in items)
        status_counts = Counter(it.status for it in items)
        urgency_counts = Counter(it.priority for it in items)
        avg_urgency = round(sum(it.urgency_score for it in items) / total_pts, 1)

        dominant_cat = cat_counts.most_common(1)[0][0] if cat_counts else "General"
        primary_loc = Counter(it.location for it in items).most_common(1)[0][0] if items else "Bhopal"
        wards = sorted(list({it.ward_number for it in items if it.ward_number is not None}))

        # Density Level Classification
        critical_urgency_cnt = urgency_counts.get("CRITICAL", 0)
        if total_pts >= 5 or (total_pts >= 3 and (critical_urgency_cnt >= 1 or unresolved_cnt >= 3)):
            density = "HIGH"
        elif total_pts >= 3:
            density = "MEDIUM"
        else:
            density = "LOW"

        # Apply severity filter if requested
        if severity and severity.strip().upper() != "ALL":
            if density != severity.strip().upper():
                continue

        hotspots.append(GeographicHotspot(
            cluster_id=cid,
            centroid_lat=c_lat,
            centroid_lon=c_lon,
            radius_meters=radius,
            total_complaints=total_pts,
            unresolved_count=unresolved_cnt,
            resolved_count=resolved_cnt,
            density_level=density,
            dominant_category=dominant_cat,
            category_counts=dict(cat_counts),
            status_counts=dict(status_counts),
            urgency_distribution=dict(urgency_counts),
            avg_urgency_score=avg_urgency,
            ward_numbers=wards,
            primary_location_name=primary_loc,
            complaints=items,
        ))

    # Sort hotspots by total complaints and unresolved count descending
    hotspots.sort(key=lambda h: (h.total_complaints, h.unresolved_count, h.avg_urgency_score), reverse=True)

    high_cnt = sum(1 for h in hotspots if h.density_level == "HIGH")
    med_cnt = sum(1 for h in hotspots if h.density_level == "MEDIUM")
    low_cnt = sum(1 for h in hotspots if h.density_level == "LOW")
    total_pts_in_hotspots = sum(h.total_complaints for h in hotspots)

    return HotspotsSummaryResponse(
        total_hotspots=len(hotspots),
        total_hotspot_complaints=total_pts_in_hotspots,
        high_density_count=high_cnt,
        medium_density_count=med_cnt,
        low_density_count=low_cnt,
        clustering_params={
            "eps_meters": eps,
            "min_points": min_pts,
            "category": category,
            "ward": ward,
            "severity": severity,
        },
        hotspots=hotspots,
    )


def detect_recurring_issues(
    db: Session,
    proximity_meters: float = 250.0,
    min_occurrences: int = 2,
    category: Optional[str] = None,
    ward: Optional[int] = None,
    date_from: Optional[datetime] = None,
    date_to: Optional[datetime] = None,
) -> RecurringIssuesResponse:
    """Detect locations where the same problem category repeatedly occurs.

    Uses PostGIS ST_ClusterDBSCAN partitioned by problem category.
    Evaluates recurrence chronicity, time span, and unresolved persistence.
    """
    prox = max(30.0, min(float(proximity_meters), 1500.0))
    min_occ = max(2, int(min_occurrences))

    where_clauses = ["c.coordinates IS NOT NULL"]
    params: Dict[str, Any] = {
        "prox": prox,
        "min_occ": min_occ,
    }

    if category and category.strip().upper() != "ALL":
        where_clauses.append("c.category = :cat")
        params["cat"] = category.strip()

    if ward and ward > 0:
        where_clauses.append("c.ward_number = :ward")
        params["ward"] = ward

    if date_from:
        where_clauses.append("c.created_at >= :date_from")
        params["date_from"] = date_from

    if date_to:
        where_clauses.append("c.created_at <= :date_to")
        params["date_to"] = date_to

    where_sql = " AND ".join(where_clauses)

    query_sql = text(f"""
        SELECT
            c.id,
            c.complaint_id,
            c.title,
            c.category,
            c.status,
            c.location,
            c.latitude,
            c.longitude,
            c.ward_number,
            COALESCE(c.urgency_score, 25.0) AS urgency_score,
            COALESCE(c.priority, 'LOW') AS priority,
            COALESCE(c.duplicate_status, 'NONE') AS duplicate_status,
            c.created_at,
            ST_ClusterDBSCAN(ST_Transform(c.coordinates, 3857), eps := :prox, minpoints := :min_occ)
                OVER (PARTITION BY c.category) AS cat_cluster_id
        FROM complaints c
        WHERE {where_sql}
        ORDER BY c.category, cat_cluster_id, c.created_at ASC;
    """)

    rows = db.execute(query_sql, params).fetchall()

    clusters_map: Dict[Tuple[str, int], List[HotspotComplaintItem]] = {}
    for r in rows:
        cid = r.cat_cluster_id
        if cid is not None:
            key = (str(r.category), int(cid))
            if key not in clusters_map:
                clusters_map[key] = []
            clusters_map[key].append(row_to_hotspot_item(r))

    recurring_clusters: List[RecurringIssueCluster] = []

    for (cat_name, cid), items in clusters_map.items():
        total_occ = len(items)
        if total_occ < min_occ:
            continue

        lats = [it.latitude for it in items]
        lons = [it.longitude for it in items]
        c_lat = round(sum(lats) / total_occ, 6)
        c_lon = round(sum(lons) / total_occ, 6)
        max_dist = max(haversine_distance_meters(c_lat, c_lon, it.latitude, it.longitude) for it in items)
        radius = round(max(30.0, max_dist), 1)

        unresolved_cnt = sum(1 for it in items if it.status not in ("RESOLVED", "REJECTED"))
        resolved_cnt = sum(1 for it in items if it.status == "RESOLVED")

        # Chronology & Timespan
        sorted_by_date = sorted(items, key=lambda x: x.created_at)
        first_date = sorted_by_date[0].created_at
        latest_date = sorted_by_date[-1].created_at
        timespan = max(0.0, (latest_date - first_date).total_seconds() / 86400.0)

        # Chronicity factor: true if >= 3 occurrences, or >= 2 unresolved, or persisting > 30 days
        is_chronic = (total_occ >= 3) or (unresolved_cnt >= 2) or (timespan >= 30.0)

        ward_num = Counter(it.ward_number for it in items if it.ward_number).most_common(1)
        ward_id = ward_num[0][0] if ward_num else None
        loc_name = Counter(it.location for it in items).most_common(1)[0][0]

        cluster_slug = cat_name.lower().replace(" ", "-")
        cid_str = f"rec-{cluster_slug}-{cid}"

        recurring_clusters.append(RecurringIssueCluster(
            id=cid_str,
            category=cat_name,
            centroid_lat=c_lat,
            centroid_lon=c_lon,
            radius_meters=radius,
            recurrence_count=total_occ,
            unresolved_count=unresolved_cnt,
            resolved_count=resolved_cnt,
            first_reported_at=first_date,
            latest_reported_at=latest_date,
            timespan_days=round(timespan, 1),
            ward_number=ward_id,
            location_name=loc_name,
            is_chronic=is_chronic,
            complaints=items,
        ))

    # Sort recurring clusters by recurrence count and chronicity descending
    recurring_clusters.sort(key=lambda r: (r.is_chronic, r.recurrence_count, r.unresolved_count), reverse=True)

    chronic_cnt = sum(1 for r in recurring_clusters if r.is_chronic)
    total_recurring_complaints = sum(r.recurrence_count for r in recurring_clusters)

    return RecurringIssuesResponse(
        total_recurring_clusters=len(recurring_clusters),
        total_recurring_complaints=total_recurring_complaints,
        chronic_locations_count=chronic_cnt,
        clusters=recurring_clusters,
    )


def get_ward_hotspot_summaries(
    db: Session,
    date_from: Optional[datetime] = None,
    date_to: Optional[datetime] = None,
) -> WardHotspotSummariesResponse:
    """Compile ward-level summaries of complaint hotspots and recurring problems."""
    # First, run citywide hotspot and recurring issue detection
    hotspot_res = detect_geographic_hotspots(db, date_from=date_from, date_to=date_to)
    recurring_res = detect_recurring_issues(db, date_from=date_from, date_to=date_to)

    # Query all complaints aggregated by ward
    ward_where = []
    ward_params: Dict[str, Any] = {}
    if date_from:
        ward_where.append("c.created_at >= :date_from")
        ward_params["date_from"] = date_from
    if date_to:
        ward_where.append("c.created_at <= :date_to")
        ward_params["date_to"] = date_to

    where_str = f"WHERE {' AND '.join(ward_where)}" if ward_where else ""

    ward_stats_query = text(f"""
        SELECT
            COALESCE(c.ward_number, 0) AS ward_num,
            COUNT(c.id) AS total_count,
            COUNT(c.id) FILTER (WHERE c.status NOT IN ('RESOLVED', 'REJECTED')) AS unresolved_count,
            c.category
        FROM complaints c
        {where_str}
        GROUP BY COALESCE(c.ward_number, 0), c.category
        ORDER BY ward_num, total_count DESC;
    """)

    rows = db.execute(ward_stats_query, ward_params).fetchall()

    # Aggregate by ward
    ward_data: Dict[int, Dict[str, Any]] = {}
    for r in rows:
        wn = int(r.ward_num)
        if wn not in ward_data:
            ward_data[wn] = {
                "total_complaints": 0,
                "unresolved_count": 0,
                "category_breakdown": Counter(),
            }
        cnt = int(r.total_count)
        ward_data[wn]["total_complaints"] += cnt
        ward_data[wn]["unresolved_count"] += int(r.unresolved_count)
        ward_data[wn]["category_breakdown"][str(r.category)] += cnt

    # Map hotspots to wards
    ward_hotspot_counts: Dict[int, int] = Counter()
    ward_densities: Dict[int, str] = {}
    density_rank = {"HIGH": 3, "MEDIUM": 2, "LOW": 1, "NONE": 0}

    for h in hotspot_res.hotspots:
        for w in h.ward_numbers:
            ward_hotspot_counts[w] += 1
            curr_density = ward_densities.get(w, "NONE")
            if density_rank.get(h.density_level, 0) > density_rank.get(curr_density, 0):
                ward_densities[w] = h.density_level

    # Map recurring issues to wards
    ward_recurring_counts: Dict[int, int] = Counter()
    for r in recurring_res.clusters:
        if r.ward_number:
            ward_recurring_counts[r.ward_number] += 1

    summaries: List[WardHotspotSummary] = []
    for wn, d in ward_data.items():
        if wn <= 0:
            continue
        cat_counter = d["category_breakdown"]
        dom_cat = cat_counter.most_common(1)[0][0] if cat_counter else "N/A"

        summaries.append(WardHotspotSummary(
            ward_number=wn,
            ward_name=get_ward_name(wn),
            total_complaints=d["total_complaints"],
            hotspots_count=ward_hotspot_counts.get(wn, 0),
            recurring_issues_count=ward_recurring_counts.get(wn, 0),
            unresolved_count=d["unresolved_count"],
            highest_density=ward_densities.get(wn, "NONE"),
            dominant_category=dom_cat,
            category_breakdown=dict(cat_counter),
        ))

    # Sort summaries by unresolved count, total complaints, and hotspots count
    summaries.sort(key=lambda s: (s.hotspots_count, s.unresolved_count, s.total_complaints), reverse=True)

    return WardHotspotSummariesResponse(
        total_wards_analyzed=len(summaries),
        items=summaries,
    )


def get_hotspot_details(
    db: Session,
    cluster_id: int,
    eps_meters: float = 400.0,
    min_points: int = 2,
) -> Optional[GeographicHotspot]:
    """Retrieve full details of a specific hotspot cluster."""
    summary = detect_geographic_hotspots(db, eps_meters=eps_meters, min_points=min_points)
    for h in summary.hotspots:
        if h.cluster_id == cluster_id:
            return h
    return None
