# CivicPulse — Database Design & Spatial Schema Specification

**Project Name:** CivicPulse – India's Local Problem Intelligence Platform  
**Document Version:** 1.0.0  
**Phase:** Part 1 — Architecture & Scaffolding  

---

## 1. Overview & Spatial Architecture

CivicPulse uses **PostgreSQL (v15+)** with the **PostGIS** spatial extension. This architecture allows relational enterprise data (users, complaints, audit logs) to coexist with geospatial data (points of complaint, ward boundary polygons, spatial clusters).

### Core Spatial Specifications:
- **Spatial Reference System Identifier (SRID):** `EPSG:4326` (WGS 84 geographic coordinate reference system).
- **Point Format:** `POINT(longitude latitude)` (Notice PostGIS convention: Longitude followed by Latitude).
- **Boundary Format:** `MULTIPOLYGON(((lng lat, ...)))`.
- **Spatial Indexing:** Generalized Search Tree (`GiST`) index on all spatial columns for $O(\log n)$ spatial bounding box filtering.

---

## 2. Entity-Relationship Diagram (ERD)

```mermaid
erDiagram
    USERS ||--o{ COMPLAINTS : "files (citizen)"
    USERS ||--o{ WARDS : "manages (officer)"
    USERS ||--o{ COMPLAINT_STATUS_HISTORY : "updates"
    USERS ||--o{ COMPLAINT_UPVOTES : "upvotes"
    
    DEPARTMENTS ||--o{ CATEGORIES : "contains"
    
    WARDS ||--o{ COMPLAINTS : "geographically contains"
    WARDS ||--o{ HOTSPOT_CLUSTERS : "contains"
    
    CATEGORIES ||--o{ COMPLAINTS : "classifies"
    
    COMPLAINTS ||--o{ COMPLAINT_ATTACHMENTS : "has"
    COMPLAINTS ||--o{ COMPLAINT_STATUS_HISTORY : "tracks"
    COMPLAINTS ||--o{ COMPLAINT_UPVOTES : "receives"
    
    USERS {
        uuid id PK
        string full_name
        string email UK
        string phone UK
        string password_hash
        string role "CITIZEN | OFFICER | ADMIN"
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }

    DEPARTMENTS {
        uuid id PK
        string name UK
        string code UK
        string description
        timestamp created_at
    }

    CATEGORIES {
        uuid id PK
        uuid department_id FK
        string name UK
        string slug UK
        string description
        int default_sla_hours
        boolean is_active
        timestamp created_at
    }

    WARDS {
        uuid id PK
        int ward_number UK
        string name
        string zone_name
        geometry boundary "MultiPolygon, SRID 4326"
        uuid officer_in_charge_id FK
        timestamp created_at
        timestamp updated_at
    }

    COMPLAINTS {
        uuid id PK
        string ticket_number UK
        uuid citizen_id FK
        uuid category_id FK
        uuid ward_id FK
        string title
        text description
        geometry location "Point, SRID 4326"
        string address_text
        string landmark
        string status "SUBMITTED | ASSIGNED | IN_PROGRESS | RESOLVED | CLOSED | REOPENED"
        string priority "LOW | MEDIUM | HIGH | URGENT"
        timestamp sla_deadline
        timestamp resolved_at
        timestamp created_at
        timestamp updated_at
    }

    COMPLAINT_ATTACHMENTS {
        uuid id PK
        uuid complaint_id FK
        string file_url
        string file_type
        string attachment_type "INITIAL_PROOF | RESOLUTION_PROOF"
        uuid uploaded_by_id FK
        timestamp created_at
    }

    COMPLAINT_STATUS_HISTORY {
        uuid id PK
        uuid complaint_id FK
        uuid changed_by_id FK
        string from_status
        string to_status
        text remarks
        timestamp created_at
    }

    COMPLAINT_UPVOTES {
        uuid id PK
        uuid complaint_id FK
        uuid citizen_id FK
        timestamp created_at
    }

    HOTSPOT_CLUSTERS {
        uuid id PK
        uuid ward_id FK
        string issue_category
        geometry center_point "Point, SRID 4326"
        float radius_meters
        int complaint_count
        float risk_score
        timestamp detected_at
    }
```

---

## 3. Data Dictionary & Detailed Table Specifications

### 3.1 `users`
Stores credentials, roles, and profile information for all system actors.

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | Primary Key, default `gen_random_uuid()` | Unique user identifier |
| `full_name` | `VARCHAR(150)` | NOT NULL | User's full name |
| `email` | `VARCHAR(255)` | UNIQUE, NOT NULL | Primary email address for login |
| `phone` | `VARCHAR(20)` | UNIQUE, NULLABLE | Mobile phone number (Indian format) |
| `password_hash` | `VARCHAR(255)` | NOT NULL | Secure salted password hash |
| `role` | `VARCHAR(20)` | NOT NULL, CHECK in (`CITIZEN`, `OFFICER`, `ADMIN`) | Access control role |
| `is_active` | `BOOLEAN` | NOT NULL, default `TRUE` | Account status flag |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, default `NOW()` | Record creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, default `NOW()` | Last modification timestamp |

### 3.2 `departments`
Municipal administrative departments responsible for civic domains.

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | Primary Key | Unique department ID |
| `name` | `VARCHAR(100)` | UNIQUE, NOT NULL | Department name (e.g., Road Works, Solid Waste) |
| `code` | `VARCHAR(20)` | UNIQUE, NOT NULL | Short code (e.g., `ROADS`, `SANITATION`, `WATER`) |
| `description` | `TEXT` | NULLABLE | Department scope and duties |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, default `NOW()` | Record creation timestamp |

### 3.3 `categories`
Standard problem categories belonging to departments with SLA definitions.

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | Primary Key | Category identifier |
| `department_id` | `UUID` | Foreign Key (`departments.id`), NOT NULL | Associated department |
| `name` | `VARCHAR(100)` | NOT NULL | Category name (e.g., Pothole, Overflowing Garbage) |
| `slug` | `VARCHAR(100)` | UNIQUE, NOT NULL | URL-friendly identifier |
| `default_sla_hours`| `INTEGER` | NOT NULL, default 48 | Standard resolution SLA turnaround in hours |
| `is_active` | `BOOLEAN` | NOT NULL, default `TRUE` | Whether citizens can file under this category |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, default `NOW()` | Record creation timestamp |

### 3.4 `wards`
Municipal administrative wards with geospatial boundaries.

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | Primary Key | Unique ward ID |
| `ward_number` | `INTEGER` | UNIQUE, NOT NULL | Official ward number |
| `name` | `VARCHAR(100)` | NOT NULL | Ward name / locality |
| `zone_name` | `VARCHAR(100)` | NOT NULL | Administrative zone (e.g., South Zone) |
| `boundary` | `GEOMETRY(MultiPolygon, 4326)` | NOT NULL | PostGIS polygon boundary geometry |
| `officer_in_charge_id` | `UUID` | Foreign Key (`users.id`), NULLABLE | Primary assigned ward officer |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, default `NOW()` | Timestamp created |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, default `NOW()` | Timestamp updated |

### 3.5 `complaints`
Central grievance records with PostGIS coordinates and lifecycle states.

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | Primary Key | Complaint ID |
| `ticket_number` | `VARCHAR(30)` | UNIQUE, NOT NULL | Human-readable tracking code (e.g., `CP-2026-00412`) |
| `citizen_id` | `UUID` | Foreign Key (`users.id`), NOT NULL | Complainant citizen ID |
| `category_id` | `UUID` | Foreign Key (`categories.id`), NOT NULL | Problem category |
| `ward_id` | `UUID` | Foreign Key (`wards.id`), NOT NULL | Assigned municipal ward (auto-routed by PostGIS) |
| `title` | `VARCHAR(200)` | NOT NULL | Summary title of the issue |
| `description` | `TEXT` | NOT NULL | Full detailed description |
| `location` | `GEOMETRY(Point, 4326)` | NOT NULL | Exact GPS point coordinates |
| `address_text` | `VARCHAR(255)` | NULLABLE | Approximate street address |
| `landmark` | `VARCHAR(150)` | NULLABLE | Notable nearby landmark |
| `status` | `VARCHAR(20)` | NOT NULL, default `SUBMITTED` | Status: `SUBMITTED`, `ASSIGNED`, `IN_PROGRESS`, `RESOLVED`, `CLOSED`, `REOPENED` |
| `priority` | `VARCHAR(15)` | NOT NULL, default `MEDIUM` | Priority: `LOW`, `MEDIUM`, `HIGH`, `URGENT` |
| `sla_deadline` | `TIMESTAMPTZ` | NOT NULL | Computed SLA breach target time |
| `resolved_at` | `TIMESTAMPTZ` | NULLABLE | Actual timestamp of resolution |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, default `NOW()` | Submission timestamp |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, default `NOW()` | Modification timestamp |

### 3.6 `complaint_attachments`
Photographic evidence uploaded during submission and resolution.

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | Primary Key | Attachment ID |
| `complaint_id` | `UUID` | Foreign Key (`complaints.id`), NOT NULL | Associated complaint |
| `file_url` | `VARCHAR(500)` | NOT NULL | Storage URL or relative file path |
| `file_type` | `VARCHAR(50)` | NOT NULL | MIME type (e.g., `image/jpeg`, `image/png`) |
| `attachment_type` | `VARCHAR(25)` | NOT NULL | `INITIAL_PROOF` or `RESOLUTION_PROOF` |
| `uploaded_by_id` | `UUID` | Foreign Key (`users.id`), NOT NULL | User who uploaded the attachment |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, default `NOW()` | Upload timestamp |

### 3.7 `complaint_status_history`
Immutable audit log tracking every lifecycle change.

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | Primary Key | History log ID |
| `complaint_id` | `UUID` | Foreign Key (`complaints.id`), NOT NULL | Associated complaint |
| `changed_by_id` | `UUID` | Foreign Key (`users.id`), NOT NULL | Officer or citizen making transition |
| `from_status` | `VARCHAR(20)` | NOT NULL | Prior status |
| `to_status` | `VARCHAR(20)` | NOT NULL | New updated status |
| `remarks` | `TEXT` | NULLABLE | Transition comments or rejection reason |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, default `NOW()` | Transition timestamp |

### 3.8 `complaint_upvotes`
Citizen upvoting mechanism to eliminate duplicates and highlight urgency.

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | Primary Key | Upvote ID |
| `complaint_id` | `UUID` | Foreign Key (`complaints.id`), NOT NULL | Target complaint |
| `citizen_id` | `UUID` | Foreign Key (`users.id`), NOT NULL | Upvoting citizen |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, default `NOW()` | Timestamp |
| *Constraint* | `UNIQUE(complaint_id, citizen_id)` | — | Prevents multiple votes by same citizen |

### 3.9 `hotspot_clusters`
Aggregated spatial clusters identified by ML pipeline (DBSCAN) for proactive municipal intervention.

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | Primary Key | Cluster ID |
| `ward_id` | `UUID` | Foreign Key (`wards.id`), NOT NULL | Municipal ward containing cluster |
| `issue_category`| `VARCHAR(100)` | NOT NULL | Dominant civic problem in cluster |
| `center_point` | `GEOMETRY(Point, 4326)` | NOT NULL | Geospatial centroid of the problem cluster |
| `radius_meters` | `FLOAT` | NOT NULL | Cluster dispersion radius in meters |
| `complaint_count`| `INTEGER` | NOT NULL | Total complaints contributing to cluster |
| `risk_score` | `FLOAT` | NOT NULL | Normalized severity score [0.0 - 1.0] |
| `detected_at` | `TIMESTAMPTZ` | NOT NULL, default `NOW()` | Detection timestamp |

---

## 4. Indexing & Spatial Optimization Strategy

### 4.1 Spatial Indexes (GiST)
```sql
-- Spatial index on complaint point locations
CREATE INDEX idx_complaints_location ON complaints USING GIST (location);

-- Spatial index on ward boundary polygons
CREATE INDEX idx_wards_boundary ON wards USING GIST (boundary);

-- Spatial index on hotspot centroids
CREATE INDEX idx_hotspot_center_point ON hotspot_clusters USING GIST (center_point);
```

### 4.2 Relational B-Tree Indexes
```sql
-- Fast lookup by status and ward for officer queues
CREATE INDEX idx_complaints_ward_status ON complaints (ward_id, status);

-- Fast lookup by citizen for citizen portal
CREATE INDEX idx_complaints_citizen ON complaints (citizen_id);

-- SLA monitoring index
CREATE INDEX idx_complaints_sla_deadline ON complaints (sla_deadline) WHERE status NOT IN ('RESOLVED', 'CLOSED');

-- Ticket search index
CREATE INDEX idx_complaints_ticket_number ON complaints (ticket_number);
```

---

## 5. Typical Spatial Query Examples

### Ward Auto-Assignment:
```sql
SELECT id FROM wards
WHERE ST_Contains(boundary, ST_SetSRID(ST_MakePoint(:longitude, :latitude), 4326))
LIMIT 1;
```

### Nearby Complaints within 500 Meters:
```sql
SELECT id, title, status, ST_Distance(location::geography, ST_MakePoint(:lng, :lat)::geography) AS distance_meters
FROM complaints
WHERE ST_DWithin(location::geography, ST_MakePoint(:lng, :lat)::geography, 500)
ORDER BY distance_meters ASC;
```
