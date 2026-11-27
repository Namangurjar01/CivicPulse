"""CivicPulse - Machine Learning & Predictive Intelligence Endpoints (Part 17).

Provides REST APIs for:
- Complaint volume forecasting (Ridge Regression time-series)
- NLP category prediction from text (TF-IDF + Classifier Ensemble)
- Resolution turnaround time estimation (Multi-feature Regression)
- Ward-level recurring issue risk analysis
- Comprehensive predictive intelligence dashboard
"""

from typing import Optional
from fastapi import APIRouter, Depends, Query, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_db, require_admin, get_current_active_user
from app.models.user import User
from app.schemas.predictions import (
    VolumeForecastResponse,
    CategoryPredictionRequest,
    CategoryPredictionResponse,
    ResolutionTimePredictionRequest,
    ResolutionTimePredictionResponse,
    RecurringRiskResponse,
    PredictiveDashboardResponse,
)
from app.services.ml_service import (
    forecast_complaint_volume,
    predict_complaint_category,
    predict_resolution_time,
    estimate_ward_recurring_risk,
    get_predictive_dashboard,
)

router = APIRouter()


@router.get(
    "/dashboard",
    response_model=PredictiveDashboardResponse,
    summary="Get Predictive Intelligence Dashboard Overview",
    description="Returns complaint volume projections, ward-level recurring failure risks, and model telemetry. ADMIN only.",
)
def get_predictions_dashboard(
    horizon_days: int = Query(14, ge=7, le=30, description="Forecast horizon in days (7 to 30)"),
    current_admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Retrieve unified predictive intelligence overview."""
    return get_predictive_dashboard(db=db, horizon_days=horizon_days)


@router.get(
    "/forecast",
    response_model=VolumeForecastResponse,
    summary="Forecast Complaint Volume (Time-Series ML)",
    description="Predicts complaint volume for the next 7 to 30 days with confidence bounds using Ridge regression. ADMIN only.",
)
def get_volume_forecast(
    horizon_days: int = Query(14, ge=7, le=30, description="Forecast horizon in days"),
    current_admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Generate time-series complaint volume forecast."""
    return forecast_complaint_volume(db=db, horizon_days=horizon_days)


@router.post(
    "/predict-category",
    response_model=CategoryPredictionResponse,
    summary="Predict Complaint Category from Title & Description (NLP)",
    description="Classifies free-text problem descriptions into civic categories using TF-IDF and Logistic Regression. Accessible to all authenticated users.",
)
def predict_category_endpoint(
    req: CategoryPredictionRequest,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """Predict likely complaint category using NLP."""
    return predict_complaint_category(db=db, title=req.title, description=req.description)


@router.post(
    "/predict-resolution-time",
    response_model=ResolutionTimePredictionResponse,
    summary="Estimate Expected Complaint Resolution Duration",
    description="Estimates resolution turnaround time (hours and days) based on category, ward, and urgency features. Accessible to all authenticated users.",
)
def predict_resolution_time_endpoint(
    req: ResolutionTimePredictionRequest,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """Estimate expected resolution time using regression."""
    return predict_resolution_time(db=db, req=req)


@router.get(
    "/recurring-risk",
    response_model=RecurringRiskResponse,
    summary="Estimate Ward-Level Recurring Issue Risks",
    description="Calculates multi-dimensional recurrence risk scores for Bhopal wards based on spatial density and backlog. ADMIN only.",
)
def get_recurring_risk_endpoint(
    current_admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Retrieve recurring issue risk ranking by ward."""
    return estimate_ward_recurring_risk(db=db)
