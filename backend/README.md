# CivicPulse Backend Architecture

This directory houses the backend REST API application for **CivicPulse – India's Local Problem Intelligence Platform**, implemented with **Python** and **FastAPI**.

> **Note on Phase 1:** In accordance with Part 1 project guidelines, no packages have been installed, no database connections have been initiated, and no mock data or fake business logic has been created. The files below establish the modular, enterprise-grade architecture for future implementation.

---

## 🛠️ Technology Stack (Planned)

- **Framework:** FastAPI (Python 3.10+)
- **Server:** Uvicorn (ASGI)
- **Database:** PostgreSQL 15+ with PostGIS
- **ORM:** SQLAlchemy 2.0 (Declarative Mapping)
- **Spatial Extension:** GeoAlchemy2
- **Data Validation & Settings:** Pydantic v2 & Pydantic-Settings
- **Database Migrations:** Alembic
- **Authentication:** OAuth2 with Password Flow & Stateless JWT (jose / PyJWT) + Passlib (bcrypt)
- **Data Processing:** Pandas (for aggregations and analytics)

---

## 📂 Directory Layout & Responsibilities

```text
backend/
├── README.md                 # Backend documentation and architecture guide
├── main.py                   # FastAPI application factory and lifecycle entry point
│
├── core/                     # Application-wide configurations and security
│   ├── __init__.py
│   ├── config.py             # Settings management (Pydantic BaseSettings reading .env)
│   └── security.py           # Password hashing, JWT token creation/verification
│
├── database/                 # Database engine and session lifecycle
│   ├── __init__.py
│   ├── base.py               # Declarative Base for SQLAlchemy ORM models
│   └── session.py            # Engine configuration, SessionLocal, get_db dependency
│
├── models/                   # SQLAlchemy ORM database models
│   └── __init__.py           # User, Ward, Department, Category, Complaint, etc.
│
├── schemas/                  # Pydantic schemas (Data Transfer Objects)
│   └── __init__.py           # Request and response validation contracts
│
├── services/                 # Pure domain business logic layer
│   └── __init__.py           # ComplaintService, WardService, RoutingService
│
└── api/                      # HTTP layer and route controllers
    ├── __init__.py
    └── v1/
        ├── __init__.py
        ├── router.py         # Aggregates modular routers under /api/v1 prefix
        └── endpoints/        # Route controllers
            └── __init__.py   # Auth, Complaints, Wards, Analytics, Officers
```

---

## 🏛️ Layered Architecture Principles

1. **Separation of Concerns:**
   - **`api/`** handles HTTP concerns only (request decoding, status codes, query params).
   - **`services/`** encapsulates all business rules, validation workflows, and SLA calculations.
   - **`models/`** and **`database/`** manage database persistence and PostGIS spatial operations.
   - **`schemas/`** strictly governs input validation and output data serialization.
2. **Spatial Operations:**
   - All spatial queries (e.g., ward point-in-polygon matching via `ST_Contains`) are encapsulated within database models and repository functions using GeoAlchemy2.
3. **Environment Security:**
   - All configuration parameters (DB credentials, secret keys, allowed origins) are dynamically read from `.env` via `core/config.py`.
