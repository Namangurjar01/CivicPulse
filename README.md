# CivicPulse – India's Local Problem Intelligence Platform

[![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![React](https://img.shields.io/badge/React-18.3+-61DAFB?logo=react&logoColor=black)](https://react.dev)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16+-336791?logo=postgresql&logoColor=white)](https://www.postgresql.org)
[![PostGIS](https://img.shields.io/badge/PostGIS-3.4+-green?logo=postgis&logoColor=white)](https://postgis.net)
[![Scikit-Learn](https://img.shields.io/badge/Scikit--Learn-1.9+-F7931E?logo=scikit-learn&logoColor=white)](https://scikit-learn.org)
[![Plotly](https://img.shields.io/badge/Plotly-7.1+-3F4F75?logo=plotly&logoColor=white)](https://plotly.com)
[![Leaflet](https://img.shields.io/badge/Leaflet-1.9+-199900?logo=leaflet&logoColor=white)](https://leafletjs.com)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

CivicPulse is an enterprise-grade, geospatial civic intelligence platform engineered to modernize urban grievance redressal across Indian municipalities, with full geographic modeling for **Bhopal, Madhya Pradesh (85 Municipal Wards)**.

By combining **PostGIS spatial indexing**, **machine-learning predictive intelligence**, **pre-submission duplicate detection**, and **transparent citizen tracking**, CivicPulse replaces slow municipal bureaucracy with real-time operational data intelligence.

---

## 🏛️ System Architecture

```mermaid
flowchart TD
    subgraph Client["Client Presentation Layer (React 18 + Vite)"]
        A[Citizen Portal]
        B[Field Officer Console]
        C[Admin Governance Hub]
    end

    subgraph CDN["Edge & Routing Layer (Vercel CDN)"]
        D["Vercel Anycast Edge Network\n(SPA Rewrite to /index.html)"]
    end

    subgraph Backend["Application Server Layer (FastAPI + Python 3.11)"]
        E["FastAPI ASGI Core\n(Uvicorn Engine)"]
        F["Security & RBAC\n(JWT, Bcrypt, Role Barriers)"]
        G["Spatial Engine\n(GeoAlchemy2, Shapely)"]
        H["ML Inference Engine\n(Scikit-Learn, Pandas, NumPy)"]
    end

    subgraph Storage["Data & Storage Layer (PostgreSQL 16 + PostGIS 3.4)"]
        I[("PostgreSQL Relational DB\n(Users, Complaints, History, Notifications)")]
        J[("PostGIS Spatial Database\n(GIST Indexes, ST_ClusterDBSCAN)")]
        K["Media Storage\n(Safe File Uploads / Static Mounts)"]
    end

    Client -->|HTTPS / WSS| CDN
    CDN -->|REST API Requests| Backend
    Backend -->|SQLAlchemy 2.0 ORM| Storage
    G -->|ST_Within / ST_DWithin| J
    H -->|Feature Engineering| I
```

---

## 🗄️ Database Entity-Relationship (ER) Diagram

```mermaid
erDiagram
    USERS ||--o{ COMPLAINTS : "files (citizen)"
    USERS ||--o{ COMPLAINTS : "assigned_to (officer)"
    USERS ||--o{ NOTIFICATIONS : "receives"
    USERS ||--o{ COMPLAINT_STATUS_HISTORY : "changed_by"
    COMPLAINTS ||--o{ COMPLAINT_STATUS_HISTORY : "tracks"
    COMPLAINTS ||--o{ NOTIFICATIONS : "triggers"
    COMPLAINTS ||--o| COMPLAINTS : "duplicate_of"

    USERS {
        int id PK
        string email UK
        string password_hash
        string full_name
        string phone_number
        enum role "CITIZEN | OFFICER | ADMIN"
        int ward_number
        string department
        boolean is_active
        datetime created_at
    }

    COMPLAINTS {
        int id PK
        string complaint_id UK "CP-YYYY-XXXXX"
        int citizen_id FK
        int assigned_officer_id FK
        string title
        text description
        enum category "Pothole | Garbage | Streetlight | Water | Drainage | Other"
        string location
        float latitude
        float longitude
        geometry coordinates "SRID 4326 Point"
        int ward_number "1-85"
        string image_url
        enum status "PENDING | UNDER_REVIEW | IN_PROGRESS | RESOLVED | REJECTED"
        float urgency_score "0.0 - 100.0"
        enum priority "CRITICAL | HIGH | MEDIUM | LOW"
        enum duplicate_status "NONE | SUSPECTED | CONFIRMED"
        int duplicate_of_id FK
        float duplicate_score
        text resolution_notes
        datetime created_at
        datetime updated_at
    }

    COMPLAINT_STATUS_HISTORY {
        int id PK
        int complaint_id FK
        int changed_by_id FK
        string from_status
        string to_status
        text remarks
        datetime created_at
    }

    NOTIFICATIONS {
        int id PK
        int user_id FK
        int complaint_id FK
        string title
        text message
        string notification_type
        boolean is_read
        datetime created_at
    }
```

---

## 🌟 Core Modules & Features

### 1. Citizen Portal
- **Interactive Geospatial Grievance Submission:** Submit localized complaints with automatic GPS geolocation or manual Leaflet map pin adjustment.
- **Pre-Submission Duplicate Warning:** Algorithmic duplicate scanner notifies citizens of similar grievances within proximity before submission.
- **Transparent Lifecycle Timeline:** Visual 4-stage tracking (`PENDING` -> `UNDER_REVIEW` -> `IN_PROGRESS` -> `RESOLVED`) with officer remarks and audit timestamps.
- **Real-Time Notification Popover:** In-app badge alerts for status transitions and assignments.

![Citizen Dashboard](docs/screenshots/02_citizen_dashboard.png)
*Figure 1: Citizen dashboard with live complaint status counters and active notification center.*

![Complaint Reporting](docs/screenshots/03_complaint_report.png)
*Figure 2: Grievance submission with interactive Leaflet location picker and photo evidence attachment.*

---

### 2. Field Officer Operations
- **Assigned Queue Management:** Role-isolated view displaying only grievances assigned to the logged-in engineer.
- **Lifecycle Status Transitions:** Dedicated workflow to update complaint states (`UNDER_REVIEW` -> `IN_PROGRESS` -> `RESOLVED` / `REJECTED`) with mandatory remarks.
- **Field Evidence Inspection:** Direct viewing of citizen photo attachments, GPS coordinates, and municipal ward routing.

![Officer Dashboard](docs/screenshots/05_officer_dashboard.png)
*Figure 3: Field officer dashboard with status counters, assigned queue, and filter pills.*

---

### 3. Administrator Governance & Monitoring
- **Citywide Intelligence Command:** Real-time PostgreSQL aggregates across all 85 Bhopal municipal wards.
- **Officer Allocation Engine:** Dynamic assignment and reassignment of pending grievances to available ward engineers with custom dispatch instructions.
- **User Governance:** Provisioning new field officer accounts, updating ward assignments, and instant account activation/deactivation toggles.

![Admin Dashboard](docs/screenshots/06_admin_dashboard.png)
*Figure 4: Admin dashboard showing citywide performance metrics, officer allocation controls, and user administration.*

---

### 4. Interactive City Maps & PostGIS Spatial Radar
- **Status-Coded SVG Markers:** Color-coded markers (Pending: Amber, Under Review: Blue, In Progress: Teal, Resolved: Green, Rejected: Red).
- **Marker Clustering:** Leaflet MarkerCluster group with spiderfy expansion for high-density municipal corridors.
- **Spatial Bounds Filtering:** PostGIS `ST_Within` bounding-box queries for responsive map viewport exploration.

![City Map](docs/screenshots/07_interactive_city_map.png)
*Figure 5: Interactive citywide grievance map of Bhopal with status clustering and interactive detail popups.*

---

### 5. Municipal Analytics & Data Intelligence (Pandas + Plotly)
- **Executive KPI Dashboard:** Real-time resolution rates, average resolution duration (hours), and critical safety alert tallies.
- **Time-Series Trends:** Interactive Plotly charts showing volume trends over daily, weekly, and monthly intervals.
- **Categorical & Ward Distributions:** Visual breakdown by problem domain, lifecycle status, and geographic ward concentration.

![Analytics Charts](docs/screenshots/08_analytics_charts.png)
*Figure 6: Interactive Plotly operational analytics showing grievance volume trends, domain distributions, and triage stages.*

---

### 6. Geographic Hotspots & PostGIS DBSCAN Clustering
- **Density Zone Detection:** PostGIS `ST_ClusterDBSCAN` (in metric projection `EPSG:3857`) groups nearby grievances into HIGH, MEDIUM, and LOW density clusters.
- **Recurring Problem Spots:** Pinpoints repeated failures (same category in close proximity) and identifies chronic infrastructure failure spots.

![Geographic Hotspots](docs/screenshots/09_geographic_hotspots.png)
*Figure 7: PostGIS spatial density hotspot clusters and recurring civic issue zones across Bhopal.*

---

### 7. Machine Learning & Predictive Intelligence (Scikit-Learn)
- **Complaint Volume Inflow Forecasting:** Ridge regression time-series model predicting daily complaint volume for upcoming 7 to 30 days with 90% confidence bands ($1.645 \times \sigma_{\text{resid}}$).
- **NLP Category Classifier:** TF-IDF text vectorizer blended with Logistic Regression and domain keyword priors for automatic categorization.
- **Turnaround Duration Estimation:** Random Forest Regressor predicting expected resolution hours based on category, ward, urgency score, and priority level.
- **Ward Failure Risk Ranking:** Multi-factor spatial risk engine scoring wards from 0 to 100 based on unresolved backlog, recurrence history, and hotspot density.

![Predictive ML](docs/screenshots/10_predictive_ml.png)
*Figure 8: Scikit-learn predictive intelligence dashboard with 14-day workload inflow forecasting and ward recurring failure risk ranking.*

---

## 🚀 Quickstart & Local Installation

### Prerequisites
- Python 3.11+
- Node.js 18+ & npm
- PostgreSQL 16+ with PostGIS 3.4+ extension installed locally OR Docker

---

### Option A: Running with Docker Compose (Recommended)

```bash
# Clone the repository
git clone https://github.com/your-username/CivicPulse.git
cd CivicPulse

# Launch complete stack (Postgres + PostGIS, Backend, Frontend)
docker-compose up --build
```
- Frontend Application: [http://localhost:5173](http://localhost:5173)
- Backend Swagger UI: [http://localhost:8000/docs](http://localhost:8000/docs)
- PostGIS Database: `localhost:5432`

---

### Option B: Native Local Development

#### 1. Database Setup
Ensure PostgreSQL is running on port 5432 and execute:
```sql
CREATE DATABASE civicpulse_db;
\c civicpulse_db
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
```

#### 2. Backend Setup
```bash
cd backend

# Create virtual environment
python -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Configure environment variables
cp .env.example .env
# Edit .env with your PostgreSQL credentials

# Execute database migrations
alembic upgrade head

# Start development server
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

#### 3. Frontend Setup
```bash
cd frontend

# Install Node dependencies
npm install

# Start Vite development server
npm run dev
```
Navigate to [http://localhost:5173](http://localhost:5173).

---

## 🧪 Testing & Verification

CivicPulse includes an automated master test suite covering unit, integration, RBAC, spatial, and security audit verifications:

```bash
cd backend
python run_all_tests.py
```

### Test Suite Execution Summary
```
================================================================================
  CIVICPULSE - MASTER TEST EXECUTION SUITE
================================================================================
  [✓] test_auth_suite.py                         PASS   (Authentication & RBAC)
  [✓] test_citizen_suite.py                      PASS   (Citizen Dashboard & Profile)
  [✓] test_complaints_suite.py                   PASS   (Reporting & Upload Validation)
  [✓] test_tracking_and_notifications_suite.py   PASS   (Lifecycle Timelines & Notifications)
  [✓] test_officer_management_suite.py           PASS   (Officer Queue & Status Transitions)
  [✓] test_admin_suite.py                        PASS   (Admin Governance & Allocations)
  [✓] test_spatial_suite.py                      PASS   (PostGIS Geometry & Boundaries)
  [✓] test_intelligence_suite.py                 PASS   (Duplicate Scanner & Urgency Engine)
  [✓] test_analytics_suite.py                    PASS   (Pandas Analytics & Distributions)
  [✓] test_hotspots_suite.py                     PASS   (PostGIS DBSCAN Clustering)
  [✓] test_predictions_suite.py                  PASS   (Scikit-Learn ML Models)
  [✓] test_security_integration_audit.py         PASS   (End-to-End Security Audit)
--------------------------------------------------------------------------------
Total Suites: 12 | Passed: 12 | Failed: 0 | Execution Time: ~89s (100% PASS)
================================================================================
```

---

## 🔒 Security & Performance Engineering

1. **Role-Based Access Control (RBAC):** Strict isolation between Citizen, Field Officer, and Administrator roles. Public registration strictly permits `CITIZEN` accounts only.
2. **Citizen Multi-Tenancy:** Strict database checks ensure citizens can only read and inspect their own filed complaints and timelines (403 Forbidden on cross-user queries).
3. **SQL Injection Immunity:** All raw queries use SQLAlchemy parameterized statements with bound parameters (`params={"cat": ...}`). Zero raw string formatting.
4. **XSS Prevention in Maps:** All dynamic popup strings are entity-encoded via a dedicated `escapeHtml` utility before Leaflet innerHTML injection.
5. **N+1 Query Elimination:** All complaint lists utilize `joinedload(Complaint.citizen)` and `joinedload(Complaint.assigned_officer)`, reducing query count from $O(N)$ to $O(1)$.
6. **Unified Metrics:** Citizen statistics calculation collapsed from 4 sequential queries into a single SQL statement using `func.count(case(...))`.
7. **Secure File Uploads:** Whitelisted extensions (`.jpg, .jpeg, .png, .webp`), 5MB size ceiling, and randomized UUID filenames (`cp_<uuid>.ext`).

---

## 🌐 Production Deployment Guide

For detailed step-by-step instructions on deploying CivicPulse to **Vercel** (Frontend), **Render** (FastAPI Backend), and **Neon / Supabase** (PostgreSQL + PostGIS), refer to:
👉 **[docs/deployment_guide.md](docs/deployment_guide.md)**

### Production Environment Variables Reference
| Variable | Environment | Description | Example |
| :--- | :--- | :--- | :--- |
| `DATABASE_URL` | Backend | Connection string to cloud Postgres + PostGIS | `postgresql+psycopg://user:pass@host.neon.tech/db?sslmode=require` |
| `SECRET_KEY` | Backend | 32+ character cryptographic secret for JWT signing | `d8a2...3f1c` |
| `APP_ENV` | Backend | Environment flag (`development` / `production`) | `production` |
| `DEBUG` | Backend | Disable verbose debugging traces | `false` |
| `BACKEND_CORS_ORIGINS` | Backend | Allowed frontend origin domains | `https://civicpulse.vercel.app` |
| `VITE_API_URL` | Frontend | Base URL to backend REST API | `https://civicpulse-backend.onrender.com/api/v1` |
| `VITE_BACKEND_HOST` | Frontend | Origin URL for backend static media | `https://civicpulse-backend.onrender.com` |

---

## 🔑 Safe Demonstration Accounts

The database includes pre-seeded demonstration accounts for evaluating each workflow role:

| Persona | Email | Password | Primary Permissions |
| :--- | :--- | :--- | :--- |
| **Citizen** | `citizen@civicpulse.in` | `CitizenPassword@123` | File grievances, track status, view notifications |
| **Field Officer** | `officer@civicpulse.in` | `OfficerPassword@123` | Assigned queue, status transitions, resolution notes |
| **Administrator** | `admin@civicpulse.in` | `AdminPassword@123` | Citywide governance, officer assignment, ML analytics |

---

## 📄 Documentation Directory

- 📐 **[System Architecture](docs/architecture.md)**
- 🗄️ **[Database Design & Spatial Schemas](docs/database-design.md)**
- 🔌 **[REST API Specification](docs/api_specification.md)**
- 🚀 **[Production Deployment Architecture](docs/deployment_guide.md)**
- 💾 **[Database Backup & Disaster Recovery Guide](docs/database_backup_restore.md)**
- 🛡️ **[Part 18 Security Audit Report](file:///C:/Users/Hp/.gemini/antigravity/brain/aaae437a-2988-4e12-913a-029116b29865/part_18_security_integration_audit_report.md)**
- ⚡ **[Part 19 Performance & Stabilization Report](file:///C:/Users/Hp/.gemini/antigravity/brain/aaae437a-2988-4e12-913a-029116b29865/part_19_testing_debugging_performance_report.md)**

---

## 📜 License & Acknowledgments

Built with pride for Indian Smart Cities and Urban Local Bodies (ULBs).  
Licensed under the [MIT License](LICENSE).
