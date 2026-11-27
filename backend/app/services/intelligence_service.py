"""CivicPulse - Intelligent Duplicate Detection & Urgency Scoring Service.

Provides deterministic, transparent algorithmic intelligence for:
1. Duplicate Complaint Detection:
   - Text similarity (SequenceMatcher + Jaccard token overlap)
   - Category domain correlation
   - PostGIS geographic proximity (ST_DWithin & ST_Distance on geography)
   - Temporal proximity (submission recency)
2. Urgency Scoring Engine (0-100 scale):
   - Category baseline weight
   - Severity and public safety keyword detection
   - Spatial cluster density (unresolved issues nearby)
   - Area backlog / unresolved aging factor
   - Location infrastructure sensitivity bonus

DISCLAIMER:
The CivicPulse Urgency Score is an algorithmic prioritization aid designed to assist
municipal officers with grievance triage. It does NOT constitute a verified emergency
dispatch assessment or disaster response classification.
"""

from datetime import datetime, timezone
import math
import re
import difflib
from typing import Optional, List, Dict, Any, Tuple

from sqlalchemy import select, func, and_, or_, cast
from sqlalchemy.orm import Session
from geoalchemy2 import Geography
from geoalchemy2.elements import WKTElement

from app.models.complaint import Complaint, ComplaintStatus, ComplaintCategory


# ============================================================================
# CONFIGURABLE WEIGHTS & THRESHOLDS
# ============================================================================

DUPLICATE_CONFIG = {
    "default_radius_meters": 500.0,
    "max_search_radius_meters": 1000.0,
    "similarity_threshold_suspected": 65.0,  # Score >= 65% flags suspected duplicate
    "similarity_threshold_high": 80.0,       # Score >= 80% very high confidence
    "weight_text": 0.45,
    "weight_spatial": 0.35,
    "weight_category": 0.10,
    "weight_temporal": 0.10,
}

CATEGORY_BASE_SCORES: Dict[str, int] = {
    "Drainage": 25,           # High public health risk, contamination, flooding
    "Pothole": 24,            # Road traffic hazard, accident risk, vehicle damage
    "Water Leakage": 22,      # Clean resource loss, ground undermining
    "Broken Streetlight": 18, # Night safety, pedestrian security
    "Garbage": 16,            # Public sanitation, odor, pest vector
    "Other": 12,
}

SEVERITY_KEYWORDS: Dict[str, int] = {
    "accident": 9,
    "danger": 9,
    "dangerous": 9,
    "hazard": 9,
    "hazardous": 9,
    "injury": 10,
    "injured": 10,
    "fatal": 12,
    "fatality": 12,
    "hospital": 9,
    "school": 8,
    "emergency": 12,
    "electric": 10,
    "sparking": 11,
    "current": 10,
    "shock": 11,
    "burst": 8,
    "overflow": 6,
    "overflowing": 7,
    "cave-in": 12,
    "sinkhole": 12,
    "deep": 6,
    "severe": 8,
    "fire": 12,
    "ambulance": 10,
    "flooding": 9,
    "flood": 9,
    "elderly": 6,
    "children": 7,
    "toxic": 10,
    "sewage": 7,
    "contamination": 9,
    "collapse": 12,
    "blocked": 5,
}

SENSITIVE_LOCATION_KEYWORDS: List[str] = [
    "hospital",
    "school",
    "college",
    "bus stand",
    "railway",
    "station",
    "highway",
    "main road",
    "chowk",
    "bazaar",
    "market",
    "bridge",
    "flyover",
]

CATEGORY_CORRELATIONS: Dict[str, Dict[str, float]] = {
    "Pothole": {"Pothole": 1.0, "Drainage": 0.3},
    "Garbage": {"Garbage": 1.0, "Drainage": 0.3},
    "Broken Streetlight": {"Broken Streetlight": 1.0},
    "Water Leakage": {"Water Leakage": 1.0, "Drainage": 0.6},
    "Drainage": {"Drainage": 1.0, "Water Leakage": 0.6, "Garbage": 0.3},
    "Other": {"Other": 1.0},
}


# ============================================================================
# TEXT SIMILARITY UTILITIES
# ============================================================================

STOP_WORDS = {
    "the", "and", "for", "with", "near", "from", "road", "bhopal", "nagar",
    "ward", "area", "please", "fix", "issue", "problem", "this", "that",
    "very", "there", "here", "behind", "front", "opposite", "street"
}


def tokenize_text(text: str) -> set[str]:
    """Normalize and tokenize text into informative word tokens."""
    if not text:
        return set()
    cleaned = re.sub(r"[^a-zA-Z0-9\s]", " ", text.lower())
    tokens = cleaned.split()
    return {t for t in tokens if len(t) > 2 and t not in STOP_WORDS}


def compute_text_similarity(title1: str, desc1: str, title2: str, desc2: str) -> float:
    """Compute combined text similarity between two complaints (0.0 to 1.0).

    Uses a weighted combination of title SequenceMatcher ratio (55%)
    and combined token Jaccard similarity (45%).
    """
    # 1. Title SequenceMatcher
    t1_clean = " ".join(title1.strip().lower().split())
    t2_clean = " ".join(title2.strip().lower().split())
    title_ratio = difflib.SequenceMatcher(None, t1_clean, t2_clean).ratio()

    # 2. Token Jaccard on combined title + description
    tokens1 = tokenize_text(f"{title1} {desc1}")
    tokens2 = tokenize_text(f"{title2} {desc2}")

    if not tokens1 or not tokens2:
        jaccard = 0.0
    else:
        inter = len(tokens1 & tokens2)
        union = len(tokens1 | tokens2)
        jaccard = inter / union if union > 0 else 0.0

    return round(0.55 * title_ratio + 0.45 * jaccard, 3)


def get_category_similarity(cat1: str, cat2: str) -> float:
    """Return category correlation factor (0.0 to 1.0)."""
    if cat1 == cat2:
        return 1.0
    relations = CATEGORY_CORRELATIONS.get(cat1, {})
    return relations.get(cat2, 0.0)


# ============================================================================
# DUPLICATE COMPLAINT DETECTION ENGINE
# ============================================================================

def find_duplicate_candidates(
    db: Session,
    title: str,
    description: str,
    category: str,
    latitude: float,
    longitude: float,
    radius_meters: float = DUPLICATE_CONFIG["default_radius_meters"],
    exclude_complaint_id: Optional[int] = None,
) -> List[Dict[str, Any]]:
    """Scan database for potential duplicate complaints within geographic radius.

    Uses PostGIS ST_DWithin and ST_Distance on geography for spatial indexing,
    then evaluates text, category, and temporal factors.
    Returns sorted list of duplicate candidates with composite similarity score (0-100).
    """
    radius = min(radius_meters, DUPLICATE_CONFIG["max_search_radius_meters"])

    # Target spatial point as 4326 Geography
    point_geom = func.ST_SetSRID(func.ST_MakePoint(longitude, latitude), 4326)
    target_geog = cast(point_geom, Geography)

    # Calculate distance in meters using PostGIS
    dist_expr = func.ST_Distance(cast(Complaint.coordinates, Geography), target_geog).label("distance_meters")

    # Spatial query: within radius and active/relevant status (exclude REJECTED)
    stmt = (
        select(Complaint, dist_expr)
        .where(
            func.ST_DWithin(cast(Complaint.coordinates, Geography), target_geog, radius),
            Complaint.status != ComplaintStatus.REJECTED.value,
        )
    )

    if exclude_complaint_id is not None:
        stmt = stmt.where(Complaint.id != exclude_complaint_id)

    results = db.execute(stmt).all()

    candidates: List[Dict[str, Any]] = []
    now = datetime.now(timezone.utc)

    for comp, dist_m in results:
        # 1. Category factor
        cat_sim = get_category_similarity(category, comp.category)
        if cat_sim == 0.0:
            # Completely unrelated category (e.g. Broken Streetlight vs Garbage)
            continue

        # 2. Text similarity
        text_sim = compute_text_similarity(title, description, comp.title, comp.description)

        # 3. Spatial proximity factor (1.0 at 0m, drops to 0.0 at radius)
        spatial_factor = max(0.0, 1.0 - (dist_m / radius))

        # 4. Temporal factor based on age of existing complaint
        comp_date = comp.created_at
        if comp_date.tzinfo is None:
            comp_date = comp_date.replace(tzinfo=timezone.utc)
        days_old = max(0, (now - comp_date).total_seconds() / 86400.0)

        if days_old <= 7:
            temporal_factor = 1.0
        elif days_old <= 30:
            temporal_factor = 0.85
        elif days_old <= 90:
            temporal_factor = 0.65
        else:
            temporal_factor = 0.40

        # 5. Composite score calculation (0 to 100)
        composite = (
            DUPLICATE_CONFIG["weight_text"] * text_sim
            + DUPLICATE_CONFIG["weight_spatial"] * spatial_factor
            + DUPLICATE_CONFIG["weight_category"] * cat_sim
            + DUPLICATE_CONFIG["weight_temporal"] * temporal_factor
        ) * 100.0

        composite = round(min(100.0, max(0.0, composite)), 1)

        # Only consider as candidate if it shows notable similarity (>= 35%)
        if composite >= 35.0:
            candidates.append({
                "id": comp.id,
                "complaint_id": comp.complaint_id,
                "title": comp.title,
                "category": comp.category,
                "status": comp.status,
                "location": comp.location,
                "latitude": comp.latitude,
                "longitude": comp.longitude,
                "distance_meters": round(dist_m, 1),
                "similarity_score": composite,
                "text_similarity": round(text_sim * 100, 1),
                "created_at": comp.created_at,
                "image_url": comp.image_url,
                "ward_number": comp.ward_number,
                "is_suspected": composite >= DUPLICATE_CONFIG["similarity_threshold_suspected"],
            })

    # Sort candidates by similarity score descending
    candidates.sort(key=lambda x: x["similarity_score"], reverse=True)
    return candidates


# ============================================================================
# URGENCY SCORING ENGINE
# ============================================================================

def determine_priority_level(score: float) -> str:
    """Map urgency score (0-100) to standard priority tier.

    CRITICAL: 80-100
    HIGH:     60-79
    MEDIUM:   30-59
    LOW:       0-29
    """
    if score >= 80.0:
        return "CRITICAL"
    if score >= 60.0:
        return "HIGH"
    if score >= 30.0:
        return "MEDIUM"
    return "LOW"


def calculate_urgency_score(
    db: Session,
    title: str,
    description: str,
    category: str,
    latitude: float,
    longitude: float,
    location: str = "",
    created_at: Optional[datetime] = None,
    current_status: str = ComplaintStatus.PENDING.value,
) -> Tuple[float, str, Dict[str, Any]]:
    """Calculate transparent urgency score (0-100) and priority level.

    Scoring formula:
    1. Category Baseline: 12 to 25 pts (Drainage=25, Pothole=22, Water=20, etc.)
    2. Severity Keywords: up to 25 pts based on safety hazard tokens in title/description
    3. Geographic Cluster Density: up to 20 pts based on unresolved issues within 300m
    4. Location Infrastructure Bonus: up to 10 pts if near hospital, school, highway, etc.
    5. Aging / Backlog Factor: up to 15 pts for older unresolved complaints

    Returns:
        (urgency_score, priority_level, score_breakdown)
    """
    # 1. Category baseline
    cat_score = CATEGORY_BASE_SCORES.get(category, 15)

    # 2. Keyword severity analysis
    combined_text = f"{title} {description}".lower()
    keyword_score = 0
    matched_keywords: List[str] = []

    for kw, pts in SEVERITY_KEYWORDS.items():
        # Match whole word or token substring
        if re.search(rf"\b{re.escape(kw)}\b", combined_text):
            keyword_score += pts
            matched_keywords.append(kw)

    keyword_score = min(35, keyword_score)

    # 3. Geographic proximity to other unresolved complaints (within 300m)
    point_geom = func.ST_SetSRID(func.ST_MakePoint(longitude, latitude), 4326)
    target_geog = cast(point_geom, Geography)

    unresolved_statuses = [
        ComplaintStatus.PENDING.value,
        ComplaintStatus.UNDER_REVIEW.value,
        ComplaintStatus.IN_PROGRESS.value,
    ]

    density_stmt = select(func.count(Complaint.id)).where(
        func.ST_DWithin(cast(Complaint.coordinates, Geography), target_geog, 300.0),
        Complaint.status.in_(unresolved_statuses),
    )
    nearby_unresolved_count = db.execute(density_stmt).scalar() or 0

    # Cluster scoring:
    # 0 neighbors: 0 pts
    # 1 neighbor:  7 pts
    # 2 neighbors: 14 pts
    # 3+ neighbors: 20 pts
    if nearby_unresolved_count >= 3:
        cluster_score = 20
    elif nearby_unresolved_count == 2:
        cluster_score = 14
    elif nearby_unresolved_count == 1:
        cluster_score = 7
    else:
        cluster_score = 0

    # 4. Sensitive location / critical infrastructure bonus
    loc_text = f"{location} {title} {description}".lower()
    has_sensitive_infra = any(kw in loc_text for kw in SENSITIVE_LOCATION_KEYWORDS)
    infra_score = 15 if has_sensitive_infra else 0

    # 5. Aging / Backlog factor (for unresolved complaints)
    aging_score = 0
    if created_at is not None and current_status in unresolved_statuses:
        now = datetime.now(timezone.utc)
        c_date = created_at if created_at.tzinfo is not None else created_at.replace(tzinfo=timezone.utc)
        days_open = max(0, (now - c_date).total_seconds() / 86400.0)
        # 1 pt per 2 days unresolved, capped at 15
        aging_score = min(15, int(days_open * 0.75))
    else:
        # If new submission, check if nearby area has persistent backlog
        if nearby_unresolved_count >= 2:
            aging_score = 5
        elif keyword_score >= 30 and has_sensitive_infra:
            aging_score = 5

    # Sum total and clamp to [0, 100]
    raw_total = cat_score + keyword_score + cluster_score + infra_score + aging_score
    final_score = round(min(100.0, max(0.0, float(raw_total))), 1)
    priority = determine_priority_level(final_score)

    breakdown = {
        "category_baseline": cat_score,
        "keyword_score": keyword_score,
        "matched_keywords": matched_keywords,
        "cluster_score": cluster_score,
        "nearby_unresolved_count": nearby_unresolved_count,
        "infra_score": infra_score,
        "aging_score": aging_score,
        "total_score": final_score,
        "priority": priority,
        "disclaimer": (
            "CivicPulse Urgency Score is an algorithmic prioritization aid based on municipal "
            "category, reported severity keywords, and geographic cluster density. It does NOT "
            "constitute an emergency medical or disaster dispatch assessment."
        ),
    }

    return final_score, priority, breakdown
