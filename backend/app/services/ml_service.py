"""CivicPulse - Machine Learning & Predictive Intelligence Service (Part 17).

Provides local Scikit-Learn models trained on PostgreSQL complaint data:
1. Complaint Volume Forecasting (Time-Series Regression & Temporal Extrapolation)
2. Category Prediction (TF-IDF Text Classification with Heuristic Fallback)
3. Resolution Time Estimation (Multi-Feature Regression with Operational Priors)
4. Ward-Level Recurring Issue Risk Scoring
"""

import math
import re
from datetime import datetime, timezone, timedelta
from typing import Optional, List, Dict, Any, Tuple
from collections import Counter

import numpy as np
import pandas as pd
from sqlalchemy import select, func, and_, or_
from sqlalchemy.orm import Session

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import Ridge, LogisticRegression
from sklearn.ensemble import RandomForestRegressor, RandomForestClassifier

from app.models.complaint import Complaint, ComplaintStatus, ComplaintCategory, PriorityLevel
from app.services.hotspot_service import BHOPAL_WARD_NAMES, get_ward_name
from app.schemas.predictions import (
    ForecastDataPoint,
    VolumeForecastResponse,
    CategoryProbability,
    CategoryPredictionRequest,
    CategoryPredictionResponse,
    ResolutionTimePredictionRequest,
    ResolutionTimePredictionResponse,
    WardRecurringRiskItem,
    RecurringRiskResponse,
    PredictiveDashboardResponse,
)

ALL_CATEGORIES = [
    ComplaintCategory.POTHOLE.value,
    ComplaintCategory.GARBAGE.value,
    ComplaintCategory.STREETLIGHT.value,
    ComplaintCategory.WATER_LEAKAGE.value,
    ComplaintCategory.DRAINAGE.value,
    ComplaintCategory.OTHER.value,
]

CATEGORY_KEYWORDS: Dict[str, List[str]] = {
    ComplaintCategory.POTHOLE.value: [
        "pothole", "potholes", "road", "roads", "asphalt", "crater", "craters",
        "bump", "bitumen", "tar", "divider", "gaddhe", "pit", "hole", "holes"
    ],
    ComplaintCategory.GARBAGE.value: [
        "garbage", "trash", "waste", "dump", "dumping", "bin", "bins", "litter",
        "debris", "plastic", "smell", "kachra", "sanitation", "filth", "rubbish"
    ],
    ComplaintCategory.STREETLIGHT.value: [
        "light", "lights", "streetlight", "streetlights", "lamp", "pole", "dark",
        "darkness", "bulb", "led", "wire", "blackout", "illumination", "night"
    ],
    ComplaintCategory.WATER_LEAKAGE.value: [
        "water", "leak", "leakage", "leaking", "pipe", "pipeline", "burst",
        "supply", "tap", "valve", "drinking", "pressure", "clean water"
    ],
    ComplaintCategory.DRAINAGE.value: [
        "drain", "drainage", "sewage", "sewer", "gutter", "manhole", "overflow",
        "stagnant", "blockage", "clogged", "nallah", "dirty water", "flooding"
    ],
    ComplaintCategory.OTHER.value: [
        "encroachment", "stray", "dog", "animal", "noise", "park", "tree", "signboard"
    ],
}

CATEGORY_BASE_HOURS: Dict[str, float] = {
    ComplaintCategory.GARBAGE.value: 24.0,
    ComplaintCategory.WATER_LEAKAGE.value: 36.0,
    ComplaintCategory.POTHOLE.value: 48.0,
    ComplaintCategory.DRAINAGE.value: 60.0,
    ComplaintCategory.STREETLIGHT.value: 72.0,
    ComplaintCategory.OTHER.value: 48.0,
}

PRIORITY_HOURS_MULTIPLIER: Dict[str, float] = {
    "CRITICAL": 0.65,
    "HIGH": 0.85,
    "MEDIUM": 1.00,
    "LOW": 1.25,
}


# ============================================================================
# 1. CATEGORY PREDICTION (NLP / TF-IDF CLASSIFIER)
# ============================================================================

def predict_complaint_category(
    db: Session,
    title: str,
    description: str,
) -> CategoryPredictionResponse:
    """Predict likely complaint category using TF-IDF classification with keyword boost."""
    clean_text = f"{title.strip().lower()} {description.strip().lower()}"
    tokens = set(re.findall(r"\b[a-z]{3,}\b", clean_text))

    # 1. Fetch historical complaint training corpus from database
    complaints = db.execute(
        select(Complaint.title, Complaint.description, Complaint.category)
    ).all()

    ml_probs: Dict[str, float] = {cat: 0.0 for cat in ALL_CATEGORIES}
    ml_active = False

    # Check if we have sufficient records and at least 2 distinct classes to train
    if len(complaints) >= 4:
        corpus = [f"{c[0]} {c[1]}".lower() for c in complaints]
        labels = [c[2] for c in complaints]
        unique_labels = sorted(list(set(labels)))

        if len(unique_labels) >= 2:
            try:
                vectorizer = TfidfVectorizer(max_features=1200, ngram_range=(1, 2), stop_words="english")
                X_train = vectorizer.fit_transform(corpus)
                classifier = LogisticRegression(C=1.0, max_iter=300, random_state=42)
                classifier.fit(X_train, labels)

                X_test = vectorizer.transform([clean_text])
                probs = classifier.predict_proba(X_test)[0]
                for cat_label, p in zip(classifier.classes_, probs):
                    if cat_label in ml_probs:
                        ml_probs[cat_label] = float(p)
                ml_active = True
            except Exception as e:
                ml_active = False

    # 2. Heuristic Keyword Matching (Rule-Based Prior)
    keyword_scores: Dict[str, float] = {}
    matched_keywords: List[str] = []

    for cat, kw_list in CATEGORY_KEYWORDS.items():
        score = 0
        for kw in kw_list:
            if kw in clean_text or kw in tokens:
                score += 1
                matched_keywords.append(kw)
        keyword_scores[cat] = float(score)

    total_kw = sum(keyword_scores.values())
    kw_probs: Dict[str, float] = {}
    if total_kw > 0:
        for cat in ALL_CATEGORIES:
            kw_probs[cat] = keyword_scores[cat] / total_kw
    else:
        # Uniform baseline prior if no keywords match
        for cat in ALL_CATEGORIES:
            kw_probs[cat] = 1.0 / len(ALL_CATEGORIES)

    # 3. Ensemble Blending
    # If keywords matched, give strong weight to keyword priors to avoid training set class-imbalance bias.
    final_probs: Dict[str, float] = {}
    for cat in ALL_CATEGORIES:
        kw_p = kw_probs.get(cat, 0.0)
        ml_p = ml_probs.get(cat, 0.0)
        if total_kw > 0:
            combined = 0.65 * kw_p + 0.35 * ml_p
        elif ml_active:
            combined = ml_p
        else:
            combined = kw_p
        final_probs[cat] = combined

    total_prob = sum(final_probs.values()) or 1.0
    normalized_probs = {cat: round(p / total_prob, 3) for cat, p in final_probs.items()}

    # Select top category
    sorted_cats = sorted(normalized_probs.items(), key=lambda x: x[1], reverse=True)
    best_cat, best_conf = sorted_cats[0]

    prob_items = [
        CategoryProbability(category=cat, probability=p)
        for cat, p in sorted_cats
    ]

    algorithm_name = "TF-IDF + LogisticRegression Ensemble" if ml_active else "Domain Keyword Classifier (Baseline Prior)"

    return CategoryPredictionResponse(
        predicted_category=best_cat,
        confidence=round(best_conf, 2),
        all_probabilities=prob_items,
        model_algorithm=algorithm_name,
        top_keywords=list(set(matched_keywords))[:5],
    )


# ============================================================================
# 2. COMPLAINT VOLUME FORECASTING (TIME-SERIES ML)
# ============================================================================

def forecast_complaint_volume(
    db: Session,
    horizon_days: int = 14,
) -> VolumeForecastResponse:
    """Forecast complaint volumes for the next 7 to 30 days using linear/Ridge extrapolation."""
    horizon = max(7, min(int(horizon_days), 30))

    # 1. Fetch complaints historical timeline
    rows = db.execute(
        select(Complaint.created_at).order_by(Complaint.created_at.asc())
    ).scalars().all()

    # Fallback default if completely empty
    if not rows:
        today = datetime.now(timezone.utc).date()
        hist_points = [
            ForecastDataPoint(
                date=(today - timedelta(days=i)).isoformat(),
                volume=0.0,
                lower_bound=0.0,
                upper_bound=0.0,
                is_projected=False,
            )
            for i in range(7, 0, -1)
        ]
        proj_points = [
            ForecastDataPoint(
                date=(today + timedelta(days=i)).isoformat(),
                volume=0.0,
                lower_bound=0.0,
                upper_bound=0.0,
                is_projected=True,
            )
            for i in range(1, horizon + 1)
        ]
        return VolumeForecastResponse(
            horizon_days=horizon,
            total_projected_volume=0.0,
            average_daily_projected=0.0,
            historical_points=hist_points,
            forecast_points=proj_points,
            model_algorithm="Zero-Data Fallback",
            trend_direction="STABLE",
        )

    # 2. Convert to daily time-series DataFrame
    dates_list = [r.date() if hasattr(r, "date") else r for r in rows]
    date_counts = Counter(dates_list)

    min_date = min(dates_list)
    max_date = max(dates_list)
    all_dates = pd.date_range(start=min_date, end=max_date, freq="D")

    df = pd.DataFrame({"date": all_dates})
    df["volume"] = df["date"].dt.date.map(date_counts).fillna(0).astype(float)
    df["step"] = np.arange(len(df))
    df["day_of_week"] = df["date"].dt.day_of_week
    df["is_weekend"] = df["day_of_week"].isin([5, 6]).astype(float)

    # 3. Fit Ridge Regression Time-Series Model
    X_train = df[["step", "day_of_week", "is_weekend"]].values
    y_train = df["volume"].values

    model = Ridge(alpha=1.0)
    model.fit(X_train, y_train)

    residuals = y_train - model.predict(X_train)
    std_resid = float(np.std(residuals)) if len(residuals) > 1 else 1.0
    std_resid = max(0.5, std_resid)

    # Historical points
    historical_points: List[ForecastDataPoint] = []
    for _, row in df.tail(21).iterrows():
        d_str = row["date"].strftime("%Y-%m-%d")
        v = float(row["volume"])
        historical_points.append(ForecastDataPoint(
            date=d_str,
            volume=v,
            lower_bound=max(0.0, round(v - 0.5, 1)),
            upper_bound=round(v + 0.5, 1),
            is_projected=False,
        ))

    # 4. Generate Future Forecast
    last_step = df["step"].iloc[-1]
    last_date = df["date"].iloc[-1]
    forecast_points: List[ForecastDataPoint] = []

    future_dates = [last_date + timedelta(days=i) for i in range(1, horizon + 1)]
    future_steps = [last_step + i for i in range(1, horizon + 1)]
    future_dows = [d.day_of_week for d in future_dates]
    future_weekends = [1.0 if dow in [5, 6] else 0.0 for dow in future_dows]

    X_future = np.column_stack([future_steps, future_dows, future_weekends])
    y_future_pred = model.predict(X_future)

    # Ensure baseline non-negativity and sensible minimum
    total_proj = 0.0
    for d, pred_val in zip(future_dates, y_future_pred):
        # Clip to positive, apply slight weekend dampening if applicable
        val = max(0.2, float(pred_val))
        val = round(val, 1)
        lower = max(0.0, round(val - 1.645 * std_resid, 1))
        upper = round(val + 1.645 * std_resid, 1)
        total_proj += val

        forecast_points.append(ForecastDataPoint(
            date=d.strftime("%Y-%m-%d"),
            volume=val,
            lower_bound=lower,
            upper_bound=upper,
            is_projected=True,
        ))

    avg_daily = round(total_proj / horizon, 1)

    # Evaluate slope trend
    slope = float(model.coef_[0])
    if slope > 0.04:
        trend = "INCREASING"
    elif slope < -0.04:
        trend = "DECREASING"
    else:
        trend = "STABLE"

    return VolumeForecastResponse(
        horizon_days=horizon,
        total_projected_volume=round(total_proj, 1),
        average_daily_projected=avg_daily,
        historical_points=historical_points,
        forecast_points=forecast_points,
        model_algorithm="Ridge Regression (Temporal & Day-of-Week Trends)",
        trend_direction=trend,
    )


# ============================================================================
# 3. RESOLUTION TIME PREDICTION (REGRESSION MODEL)
# ============================================================================

def predict_resolution_time(
    db: Session,
    req: ResolutionTimePredictionRequest,
) -> ResolutionTimePredictionResponse:
    """Estimate expected resolution turnaround time using regression and municipal priors."""
    cat = req.category if req.category in ALL_CATEGORIES else "Other"
    urgency = float(req.urgency_score or 25.0)
    prio = req.priority or "LOW"
    ward_num = req.ward_number or 45

    base_hours = CATEGORY_BASE_HOURS.get(cat, 48.0)
    prio_mult = PRIORITY_HOURS_MULTIPLIER.get(prio, 1.0)

    # 1. Fetch resolved complaints for empirical training
    resolved_rows = db.execute(
        select(Complaint.category, Complaint.ward_number, Complaint.urgency_score, Complaint.priority, Complaint.created_at, Complaint.updated_at)
        .where(Complaint.status == ComplaintStatus.RESOLVED.value)
    ).all()

    ml_hours: Optional[float] = None
    ml_active = False

    # If we have >= 3 resolved samples, fit a Random Forest Regressor
    if len(resolved_rows) >= 3:
        try:
            train_X = []
            train_y = []
            for r in resolved_rows:
                duration_h = max(1.0, (r.updated_at - r.created_at).total_seconds() / 3600.0)
                cat_idx = ALL_CATEGORIES.index(r.category) if r.category in ALL_CATEGORIES else 5
                w = float(r.ward_number or 45)
                u = float(r.urgency_score or 25.0)
                p_val = 4.0 if r.priority == "CRITICAL" else (3.0 if r.priority == "HIGH" else (2.0 if r.priority == "MEDIUM" else 1.0))
                train_X.append([cat_idx, w, u, p_val])
                train_y.append(duration_h)

            rf = RandomForestRegressor(n_estimators=30, random_state=42)
            rf.fit(train_X, train_y)

            cat_input_idx = ALL_CATEGORIES.index(cat) if cat in ALL_CATEGORIES else 5
            prio_input_val = 4.0 if prio == "CRITICAL" else (3.0 if prio == "HIGH" else (2.0 if prio == "MEDIUM" else 1.0))
            pred = rf.predict([[cat_input_idx, float(ward_num), urgency, prio_input_val]])[0]
            ml_hours = float(pred)
            ml_active = True
        except Exception:
            ml_active = False

    # 2. Baseline Prior Calculation
    # Urgency impact: high urgency score reduces expected turnaround due to priority dispatch
    urgency_factor = max(0.70, 1.0 - (urgency - 25.0) / 250.0)
    prior_estimated_hours = base_hours * prio_mult * urgency_factor

    # 3. Blending
    if ml_active and ml_hours is not None:
        estimated_hours = 0.60 * ml_hours + 0.40 * prior_estimated_hours
        algo = "RandomForestRegressor + Municipal Prior Ensemble"
    else:
        estimated_hours = prior_estimated_hours
        algo = "Empirical Operational Turnaround Model"

    estimated_hours = round(max(3.0, estimated_hours), 1)
    estimated_days = round(estimated_hours / 24.0, 1)

    conf_min = round(max(2.0, estimated_hours * 0.75), 1)
    conf_max = round(estimated_hours * 1.35, 1)

    factors = [
        f"Category baseline benchmark for '{cat}' is ~{base_hours:.0f} hours",
        f"Priority tier '{prio}' applies {prio_mult:.2f}x speed factor",
        f"Urgency score ({urgency:.0f}/100) impacts triage queue position",
    ]
    if ward_num:
        factors.append(f"Municipal dispatch mapped to Ward {ward_num}")

    return ResolutionTimePredictionResponse(
        predicted_hours=estimated_hours,
        predicted_days=estimated_days,
        confidence_min_hours=conf_min,
        confidence_max_hours=conf_max,
        priority_level=prio,
        influencing_factors=factors,
        model_algorithm=algo,
    )


# ============================================================================
# 4. WARD-LEVEL RECURRING ISSUE RISK ESTIMATION
# ============================================================================

def estimate_ward_recurring_risk(db: Session) -> RecurringRiskResponse:
    """Calculate multi-dimensional risk scores for recurring civic problems by ward."""
    from app.services.hotspot_service import detect_recurring_issues, detect_geographic_hotspots

    hotspots_res = detect_geographic_hotspots(db)
    recurring_res = detect_recurring_issues(db)

    # Ward complaint counts
    ward_counts_res = db.execute(
        select(
            Complaint.ward_number,
            func.count(Complaint.id).label("total_cnt"),
            func.count(Complaint.id).filter(Complaint.status.not_in([ComplaintStatus.RESOLVED.value, ComplaintStatus.REJECTED.value])).label("unresolved_cnt"),
        )
        .where(Complaint.ward_number.isnot(None), Complaint.ward_number > 0)
        .group_by(Complaint.ward_number)
    ).all()

    ward_hotspot_counts: Dict[int, int] = Counter()
    for h in hotspots_res.hotspots:
        for w in h.ward_numbers:
            ward_hotspot_counts[w] += 1

    ward_recurring_counts: Dict[int, int] = Counter()
    ward_recurring_cats: Dict[int, str] = {}
    for r in recurring_res.clusters:
        if r.ward_number:
            ward_recurring_counts[r.ward_number] += r.recurrence_count
            ward_recurring_cats[r.ward_number] = r.category

    items: List[WardRecurringRiskItem] = []

    for w_num, total_c, unres_c in ward_counts_res:
        wn = int(w_num)
        tc = int(total_c)
        uc = int(unres_c)
        hc = ward_hotspot_counts.get(wn, 0)
        rc = ward_recurring_counts.get(wn, 0)
        primary_cat = ward_recurring_cats.get(wn, "Pothole")

        # Risk scoring algorithm (0 to 100):
        # 1. Unresolved backlog weight (up to 40 pts)
        backlog_pts = min(40.0, uc * 10.0)
        # 2. Historical recurrence weight (up to 30 pts)
        recurrence_pts = min(30.0, rc * 6.0)
        # 3. Hotspot cluster count weight (up to 20 pts)
        hotspot_pts = min(20.0, hc * 10.0)
        # 4. Total density factor (up to 10 pts)
        density_pts = min(10.0, tc * 2.0)

        risk_score = round(backlog_pts + recurrence_pts + hotspot_pts + density_pts, 1)
        risk_score = min(98.5, max(12.0, risk_score))

        if risk_score >= 65.0:
            risk_level = "HIGH"
        elif risk_score >= 35.0:
            risk_level = "MODERATE"
        else:
            risk_level = "LOW"

        # Probability of recurring breakdown in next 30 days
        rec_prob = round(min(0.96, max(0.15, risk_score / 100.0 * 0.95)), 2)

        factors = []
        if uc > 0:
            factors.append(f"{uc} active unresolved complaints awaiting field resolution")
        if rc > 0:
            factors.append(f"{rc} repeated issues detected in this zone")
        if hc > 0:
            factors.append(f"{hc} active geographic complaint cluster(s)")
        if not factors:
            factors.append("Low municipal failure velocity detected in recent monitoring")

        items.append(WardRecurringRiskItem(
            ward_number=wn,
            ward_name=get_ward_name(wn),
            risk_score=risk_score,
            risk_level=risk_level,
            primary_risk_category=primary_cat,
            unresolved_backlog=uc,
            historical_recurrences=rc,
            recurrence_probability=rec_prob,
            risk_factors=factors,
        ))

    # Sort items by risk score descending
    items.sort(key=lambda x: x.risk_score, reverse=True)

    high_cnt = sum(1 for it in items if it.risk_level == "HIGH")
    mod_cnt = sum(1 for it in items if it.risk_level == "MODERATE")
    low_cnt = sum(1 for it in items if it.risk_level == "LOW")

    return RecurringRiskResponse(
        total_wards_analyzed=len(items),
        high_risk_wards_count=high_cnt,
        moderate_risk_wards_count=mod_cnt,
        low_risk_wards_count=low_cnt,
        items=items,
    )


# ============================================================================
# 5. PREDICTIVE INTELLIGENCE DASHBOARD OVERVIEW
# ============================================================================

def get_predictive_dashboard(db: Session, horizon_days: int = 14) -> PredictiveDashboardResponse:
    """Aggregate predictive models overview for the admin data intelligence hub."""
    forecast = forecast_complaint_volume(db, horizon_days=horizon_days)
    recurring_risks = estimate_ward_recurring_risk(db)

    active_models = {
        "volume_forecasting": "Ridge Regression Time-Series Extrapolator",
        "category_classification": "TF-IDF + Logistic Regression Ensemble",
        "resolution_time_estimation": "RandomForestRegressor + Operational Priors",
        "recurring_issue_risk": "Multi-Factor Spatial Risk Engine",
    }

    return PredictiveDashboardResponse(
        forecast=forecast,
        recurring_risks=recurring_risks,
        active_models=active_models,
    )
