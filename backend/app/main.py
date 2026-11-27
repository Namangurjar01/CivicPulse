"""CivicPulse - FastAPI Application Entry Point.

India's Local Problem Intelligence Platform Backend Service.
Provides citizen grievance submission, spatial ward routing, officer management,
and predictive civic issue analytics.
"""

import os
from contextlib import asynccontextmanager

# Configure Psycopg pure-Python implementation and PostgreSQL bin PATH on Windows
if "PSYCOPG_IMPL" not in os.environ:
    os.environ["PSYCOPG_IMPL"] = "python"

_pg_bin = r"C:\Program Files\PostgreSQL\19\bin"
if os.path.exists(_pg_bin) and _pg_bin not in os.environ.get("PATH", ""):
    os.environ["PATH"] = _pg_bin + os.pathsep + os.environ.get("PATH", "")

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.core.config import settings
from app.api.v1.router import api_router
from app.database.session import SessionLocal
from app.services.user_service import seed_default_accounts


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan context for startup and shutdown hooks."""
    # Seed default RBAC demo accounts on startup
    try:
        db = SessionLocal()
        seed_default_accounts(db)
        db.close()
    except Exception as e:
        print(f"Warning: Could not auto-seed demo accounts during startup: {e}")
    yield


app = FastAPI(
    title="CivicPulse API",
    description=(
        "India's Local Problem Intelligence Platform – Backend Service for "
        "citizen grievance redressal, geospatial problem tracking, municipal "
        "ward routing, and predictive civic problem analytics."
    ),
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# CORS Configuration: dynamically controlled by settings for production & local dev
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.BACKEND_CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register API v1 routes
app.include_router(api_router, prefix=settings.API_V1_STR)

# Mount local uploads directory for development image serving
os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
os.makedirs(os.path.join(settings.UPLOAD_DIR, "complaints"), exist_ok=True)
app.mount("/uploads", StaticFiles(directory=settings.UPLOAD_DIR), name="uploads")


@app.get("/", tags=["General"])
def read_root():
    """Root endpoint welcoming consumers to the CivicPulse API."""
    return {
        "message": "Welcome to CivicPulse API – India's Local Problem Intelligence Platform",
        "version": "1.0.0",
        "docs_url": "/docs",
        "health_check": "/health",
        "api_v1": settings.API_V1_STR,
    }


@app.get("/health", tags=["Monitoring"])
def health_check():
    """Health check endpoint to verify backend operational readiness."""
    return {
        "status": "healthy",
        "application": "CivicPulse API",
    }
