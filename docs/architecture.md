# CivicPulse — System Architecture & Technical Design

**Project Name:** CivicPulse – India's Local Problem Intelligence Platform  
**Document Version:** 1.0.0  
**Phase:** Part 1 — Architecture & Scaffolding  

---

## 1. System Overview

CivicPulse is designed as a modular, decoupled full-stack architecture optimized for high-performance geospatial data processing, real-time civic grievance tracking, and machine-learning-assisted urban intelligence.

The architecture emphasizes:
- **Clean separation of concerns** between presentation, business services, spatial persistence, and analytics.
- **Stateless API design** enabling independent scaling and frictionless containerization.
- **Native geospatial persistence** using PostGIS to provide sub-second spatial querying for boundary detection and proximity searches.
- **Extensible ML pipelines** that process historical complaint patterns without degrading transactional API performance.

---

## 2. High-Level Architecture (C4 Container Diagram)

```mermaid
flowchart TD
    subgraph Clients["Presentation Layer (Client Devices)"]
        CitizenClient["Citizen Web Application\n(React + Vite + Leaflet)"]
        OfficerClient["Officer Field Portal\n(React + Vite + Mobile Responsive)"]
        AdminClient["Admin Analytics Dashboard\n(React + Vite + Plotly)"]
    end

    subgraph Gateway["API Gateway / Routing"]
        FastAPIApp["FastAPI Application Server\n(Python, Uvicorn, Async REST)"]
    end

    subgraph BackendServices["Backend Application Layers"]
        APIRouter["API Routers (v1)\n/auth, /complaints, /wards, /analytics"]
        ServiceLayer["Business Services\nComplaintService, WardService, MLService"]
        SecurityLayer["Core Security & Config\nJWT Authentication, RBAC, Settings"]
        ORMLayer["SQLAlchemy 2.0 ORM\nGeoAlchemy2 Spatial Mappings"]
    end

    subgraph Storage["Data & Spatial Persistence"]
        PostgresDB[("PostgreSQL 15+ with PostGIS\nRelational Tables & Spatial Geometries\n(SRID 4326)")]
        FileStore[("Object / Media Storage\nComplaint Proof Images")]
    end

    subgraph MLPipeline["Intelligence & ML Pipeline"]
        DataExtractor["Data Processing\n(Pandas Pipeline)"]
        MLClassifier["NLP Issue Classifier\n(Scikit-learn)"]
        HotspotDetector["Spatial Hotspot Clustering\n(DBSCAN / Spatial Density)"]
        ModelStorage[("Model Registry / Storage\n(.joblib / .pkl)")]
    end

    Clients -->|HTTPS / REST / JSON| FastAPIApp
    FastAPIApp --> APIRouter
    APIRouter --> SecurityLayer
    APIRouter --> ServiceLayer
    ServiceLayer --> ORMLayer
    ORMLayer -->|SQL + PostGIS Queries| PostgresDB
    ServiceLayer -->|Store / Retrieve Photos| FileStore

    PostgresDB -.->|Historical Complaint Extracts| DataExtractor
    DataExtractor --> MLClassifier
    DataExtractor --> HotspotDetector
    MLClassifier --> ModelStorage
    HotspotDetector --> ModelStorage
    ModelStorage -.->|Load Models for Inference| ServiceLayer
```

---

## 3. Monorepo Organization & Component Boundaries

The project adopts an isolated monorepo structure where each primary concern lives in its dedicated top-level directory:

```
CivicPulse/
├── docs/       -> Authoritative architectural, data, and functional blueprints
├── frontend/   -> Client Single-Page Application (SPA) built with React + Vite
├── backend/    -> Asynchronous REST API service built with FastAPI & SQLAlchemy
└── ml/         -> Offline training, preprocessing, and inference scripts
```

### Module Boundaries & Responsibilities:

| Directory | Primary Responsibility | Dependencies Allowed |
| :--- | :--- | :--- |
| `frontend` | User interface, maps, forms, charts, and API consumption | Consumes Backend REST API via HTTP/JSON. Independent build. |
| `backend` | Business logic, authentication, PostGIS spatial queries, and API delivery | Interacts with PostgreSQL/PostGIS. Loads serialized ML artifacts. |
| `ml` | Data extraction, feature engineering, model training, evaluation | Extracts data from database/exports; outputs serialized models to `ml/models`. |
| `docs` | Living documentation and engineering reference | None. |

---

## 4. Architectural Deep Dive by Layer

### 4.1 Presentation Layer (`frontend/`)
- **Core Technology:** React 18+ with Vite as build tool and dev server.
- **Key Modules:**
  - `components/maps/`: Leaflet map wrappers for GPS picking, spatial complaint pins, heatmaps, and municipal ward polygon overlays (GeoJSON).
  - `components/dashboard/`: Interactive analytics charts using Plotly.js for grievance volume, SLA turnaround, and ward rankings.
  - `pages/`: Role-specific views (`CitizenHome`, `SubmitComplaint`, `ComplaintDetail`, `OfficerQueue`, `AdminAnalytics`).
  - `services/`: Axios/Fetch API client abstractions with interceptors for JWT token attachment and error handling.
  - `context/`: Application state management for user authentication session and active filters.

### 4.2 Application & Business Layer (`backend/`)
- **Core Technology:** Python 3.10+ with FastAPI.
- **Architectural Pattern:** Layered Service-Repository Pattern.
  - **`api/v1/`**: Routing and HTTP request handling. Translates HTTP requests into service calls and returns typed responses.
  - **`core/`**: Central application settings (Pydantic `BaseSettings`), cryptographic utilities (password hashing, JWT encode/decode), and global exception handlers.
  - **`database/`**: Database engine setup, declarative Base, and scoped session dependency injection (`get_db`).
  - **`models/`**: SQLAlchemy declarative models with GeoAlchemy2 `Geometry` columns for spatial coordinates and polygons.
  - **`schemas/`**: Pydantic schemas enforcing strict data validation on ingress and egress.
  - **`services/`**: Pure business domain logic (e.g., complaint assignment rules, SLA breach calculations, status transition guards).

### 4.3 Spatial Persistence Layer (`PostgreSQL + PostGIS`)
- **Core Technology:** PostgreSQL with the PostGIS spatial extension enabled.
- **Spatial Features Used:**
  - `GEOMETRY(Point, 4326)` for precise complaint locations (Latitude, Longitude).
  - `GEOMETRY(MultiPolygon, 4326)` for ward boundaries and administrative zones.
  - `ST_Contains(ward.boundary, complaint.location)`: Automatic spatial ward assignment on complaint submission.
  - `ST_DWithin(geography, geography, distance_meters)`: Spatial radius search for nearby duplicate detection.
  - `GiST (Generalized Search Tree) Indexes`: Applied on all spatial columns to ensure sub-millisecond bounding box searches.

### 4.4 Intelligence & Machine Learning Layer (`ml/`)
- **Core Technology:** Python, Pandas, Scikit-learn.
- **Key Components:**
  1. **Issue Category Classifier:**
     - Uses NLP vectorization (TF-IDF) + linear or ensemble classification (Logistic Regression / Random Forest).
     - Predicts correct department and category from citizen description text, reducing wrong routing.
  2. **Spatial Hotspot Clustering (DBSCAN):**
     - Density-Based Spatial Clustering of Applications with Noise (DBSCAN) using Haversine metric or planar projection.
     - Detects localized complaint spikes (e.g., cluster of 8 road damage complaints within 300 meters within 14 days) representing acute infrastructure failure.
  3. **Vulnerability Indexing:**
     - Tabular feature aggregation (ward area, historical frequency, seasonal rain correlation, average resolution time) to score ward vulnerability.

---

## 5. End-to-End Data Flows

### 5.1 Complaint Submission Flow
```mermaid
sequenceDiagram
    autonumber
    actor Citizen as Citizen (Browser)
    participant FE as Frontend (React + Leaflet)
    participant API as FastAPI Backend
    participant DB as PostgreSQL + PostGIS

    Citizen->>FE: Select location on Leaflet map + fill form + upload photo
    FE->>API: POST /api/v1/complaints (Payload + Lat/Lng + Photo)
    API->>API: Validate input (Pydantic) & Authenticate JWT
    API->>DB: Query ST_Contains(ward_boundary, Point(Lng, Lat))
    DB-->>API: Return matched Ward ID & Assigned Officer ID
    API->>DB: INSERT into complaints (status='SUBMITTED', ward_id, location, ...)
    API->>DB: INSERT into complaint_status_history
    DB-->>API: Complaint record created (ID, tracking number)
    API-->>FE: HTTP 201 Created (Complaint Summary & Ticket Number)
    FE-->>Citizen: Display confirmation & Live Tracking Timeline
```

### 5.2 Officer Resolution Flow
```mermaid
sequenceDiagram
    autonumber
    actor Officer as Ward Officer
    participant FE as Officer Portal (React)
    participant API as FastAPI Backend
    participant DB as PostgreSQL + PostGIS

    Officer->>FE: Open assigned complaints list
    FE->>API: GET /api/v1/complaints?ward_id=X&status=ASSIGNED
    API->>DB: SELECT complaints WHERE ward_id = X
    DB-->>API: Records
    API-->>FE: Return complaints list
    Officer->>FE: Update status to RESOLVED + Upload proof photo + remarks
    FE->>API: PATCH /api/v1/complaints/{id}/status (status='RESOLVED', photo, remarks)
    API->>API: Verify mandatory resolution photo & officer permissions
    API->>DB: UPDATE complaints SET status='RESOLVED', resolved_at=NOW()
    API->>DB: INSERT into complaint_attachments (type='resolution_proof')
    API->>DB: INSERT into complaint_status_history (from='IN_PROGRESS', to='RESOLVED')
    DB-->>API: Success
    API-->>FE: HTTP 200 OK
    FE-->>Officer: Update ticket visual status
```

---

## 6. Technology Stack Justification Matrix

| Component | Selected Technology | Alternative Considered | Rationale for Selection |
| :--- | :--- | :--- | :--- |
| **Backend Framework** | FastAPI | Flask / Django | Asynchronous native performance, built-in OpenAPI schema generation, modern Pydantic v2 validation. |
| **Spatial Database** | PostgreSQL + PostGIS | MongoDB / MySQL Spatial | PostGIS is the gold standard for spatial indexing, polygon intersections (`ST_Contains`), and spatial joins. |
| **ORM** | SQLAlchemy 2.0 | Tortoise ORM / Peewee | Industry standard Python ORM with first-class GeoAlchemy2 integration and mature Alembic migrations. |
| **Frontend Framework** | React + Vite | Next.js / CRA | Vite provides instant Hot Module Replacement (HMR); pure SPA avoids server-side complexity for internal portals. |
| **Mapping Engine** | Leaflet + OpenStreetMap | Google Maps JavaScript API | 100% open source, free from restrictive API billing tiers, lightweight, and native GeoJSON support. |
| **Data Analytics** | Plotly | Chart.js / D3.js | Highly declarative, supports complex interactive statistical and spatial plots with minimal boilerplate. |
| **Machine Learning** | Scikit-learn + Pandas | PyTorch / TensorFlow | Lightweight, interpretable algorithms (DBSCAN, TF-IDF, Random Forest) are ideal for tabular/spatial civic data without requiring GPU infrastructure. |

---

## 7. Security & Governance Architecture

1. **Authentication:** Stateless JSON Web Tokens (HMAC-SHA256) with short expiry and refresh mechanism.
2. **Authorization:** Role-Based Access Control (`CITIZEN`, `OFFICER`, `ADMIN`) evaluated at route dependency injection level.
3. **Spatial Privacy:** Public feeds mask exact user street addresses and citizen contact numbers; coordinates are snapped to landmark centroids for public community views when necessary.
4. **Data Sanitization:** Strict validation of coordinates within municipal geographical bounding boxes to prevent coordinate injection or corrupted data.
5. **CORS Policy:** Strict origin whitelisting configured in `core/config.py`.
