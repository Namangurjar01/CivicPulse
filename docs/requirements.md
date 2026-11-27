# CivicPulse — Requirements Specification Document

**Project Name:** CivicPulse – India's Local Problem Intelligence Platform  
**Document Version:** 1.0.0  
**Phase:** Part 1 — Architecture & Scaffolding  

---

## 1. Executive Summary & Vision

In Indian urban governance, civic complaint resolution is often hampered by fragmented communication channels, lack of spatial awareness, delayed response times, and an absence of predictive insight.

**CivicPulse** is designed as a unified, data-driven civic intelligence platform that connects citizens directly with urban local bodies (Municipal Corporations, Municipalities, Ward Committees). By leveraging geospatial analytics (PostGIS + Leaflet) and machine learning (Scikit-learn), the system shifts civic management from reactive firefighting to proactive, data-informed urban maintenance.

---

## 2. Target Personas & Stakeholder Profiles

### 2.1 Citizen
- **Profile:** Residents of urban neighborhoods across Indian municipalities.
- **Goals:**
  - Quickly report local civic issues (potholes, garbage, unlit streets, sewage leaks) with minimal effort.
  - Pinpoint exact issue locations using an interactive map or device GPS.
  - Track complaint progress transparently through every stage of resolution.
  - View existing complaints nearby to avoid duplicate submissions.
- **Pain Points:** Lack of acknowledgement from municipal bodies, opaque timelines, no proof of work completed.

### 2.2 Ward Officer / Field Engineer
- **Profile:** Ward-level engineers and municipal field supervisors assigned to specific administrative zones.
- **Goals:**
  - Access a clear queue of pending grievances categorized by priority and ward boundaries.
  - Triage, assign, and update complaints directly from the field.
  - Submit mandatory photographic proof of resolution before closing tickets.
  - Meet municipal Service Level Agreements (SLAs).
- **Pain Points:** Lack of exact geospatial coordinates, manual paper registers, inability to filter genuine complaints from duplicates.

### 2.3 Municipal Administrator / City Commissioner
- **Profile:** High-ranking municipal commissioners, urban planners, and district magistrates.
- **Goals:**
  - View real-time citywide health metrics, complaint density, and resolution turnaround times.
  - Compare performance across different wards and departments (Roads, Sanitation, Electrical, Water & Sewerage).
  - Identify recurring civic problem hotspots and allocate municipal budgets proactively.
- **Pain Points:** Lack of centralized real-time analytics, delayed reporting, inability to detect systemic infrastructure failures.

---

## 3. Functional Requirements (FR)

### FR-1: Authentication & Role-Based Access Control (RBAC)
- **FR-1.1:** Support user registration and authentication for three distinct roles:
  - `CITIZEN`
  - `OFFICER`
  - `ADMIN`
- **FR-1.2:** Implement JSON Web Token (JWT) based stateless session authentication.
- **FR-1.3:** Enforce strict role-level endpoint authorization to prevent privilege escalation.

### FR-2: Grievance Submission & Geospatial Capture
- **FR-2.1:** Citizens can report issues across standardized civic categories:
  - Potholes & Damaged Roads
  - Garbage & Sanitation Failures
  - Broken Streetlights & Electrical Hazards
  - Water Leakage & Supply Disruptions
  - Drainage Blockages & Sewage Overflow
- **FR-2.2:** Each complaint must record:
  - Title and detailed description.
  - Category and subcategory.
  - Geolocation coordinates (Latitude, Longitude in WGS84 / SRID 4326).
  - Human-readable address and nearby landmark.
  - At least one photographic attachment as initial evidence.
- **FR-2.3:** Map picker allows users to drag a pin to adjust coordinates if GPS accuracy is low.

### FR-3: Spatial Ward Assignment & Routing
- **FR-3.1:** Automatically detect the municipal ward corresponding to the complaint's coordinates using PostGIS spatial intersection (`ST_Contains(ward.boundary, complaint.location)`).
- **FR-3.2:** Route complaints directly to the assigned ward officer's queue.

### FR-4: Complaint Lifecycle & Status Transition
- **FR-4.1:** Complaints follow a deterministic state machine:
  1. `SUBMITTED`: Registered in system; awaiting ward officer review.
  2. `ASSIGNED`: Allocated to an internal ward field engineer or contractor.
  3. `IN_PROGRESS`: Remediation work has begun on-site.
  4. `RESOLVED`: Field officer marked work as complete and uploaded resolution proof.
  5. `CLOSED`: Citizen or system verified resolution and closed ticket.
  6. `REOPENED`: Citizen disputed resolution within 72 hours with valid reason.
- **FR-4.2:** Every state transition must log:
  - Previous status and new status.
  - User ID of the changer.
  - Timestamp.
  - Optional or mandatory remarks (mandatory for rejection/reopening).

### FR-5: Citizen Community Interaction & Tracking
- **FR-5.1:** Citizens can search and view their historical submissions on a personal tracking dashboard.
- **FR-5.2:** Citizens can view public, non-sensitive complaint pins on a community map.
- **FR-5.3:** Allow citizens to upvote existing complaints in their vicinity to avoid duplicates and elevate community priority.

### FR-6: Officer Field Management & Resolution Verification
- **FR-6.1:** Ward officers can view filtered queues (Pending, SLA Breached, In Progress).
- **FR-6.2:** Marking a complaint as `RESOLVED` strictly requires uploading a photographic proof of resolution.
- **FR-6.3:** Visual before-and-after photo comparison for auditability.

### FR-7: Administrator Analytics & Command Dashboard
- **FR-7.1:** Interactive visual dashboards with Plotly charts:
  - Complaints by category (pie / bar).
  - Ward-wise resolution rates and SLA compliance (horizontal bar).
  - Time-series volume trends (weekly, monthly).
- **FR-7.2:** Geospatial heatmap and cluster map showing complaint distribution across the city.
- **FR-7.3:** Export reports in standard tabular formats (CSV, PDF summary).

### FR-8: Machine Learning & Civic Hotspot Intelligence
- **FR-8.1 (Issue Categorization):** NLP pipeline to classify unstructured citizen descriptions into accurate categories to prevent misfiling.
- **FR-8.2 (Spatial Hotspot Clustering):** Use spatial clustering algorithms (DBSCAN) over rolling time windows to identify dense geographical clusters of recurring complaints.
- **FR-8.3 (Predictive Hotspot Scoring):** Generate a civic infrastructure vulnerability index for wards based on historical complaint recurrence, monsoon seasonality, and SLA performance.

---

## 4. Non-Functional Requirements (NFR)

### NFR-1: Performance & Responsiveness
- REST API response times for standard queries must remain under 200ms at p95.
- Spatial queries with PostGIS (ward lookup and radius search) must complete in under 100ms through GiST spatial indexing.
- Frontend initial page load under 2 seconds on 4G connections.

### NFR-2: Security & Privacy
- Zero plaintext storage of passwords; utilize secure hashing algorithms (bcrypt/argon2).
- Mask or restrict personal identifying information (PII) of citizens on public community feeds.
- Prevent Cross-Site Scripting (XSS), Cross-Origin Request Forgery (CSRF), and SQL/Spatial Injection.

### NFR-3: Data Integrity & Spatial Accuracy
- Geospatial coordinates must be validated to fall within the municipal boundary boundaries.
- All spatial geometries must be stored in standardized WGS84 coordinate reference system (`EPSG:4326`).

### NFR-4: Auditability & Traceability
- Complete immutability of status transition logs and officer actions for municipal accountability.
- File uploads must be strictly checked for MIME types and sanitized against malicious payloads.

### NFR-5: Modularity & Scalability
- Clean decoupling between Frontend (SPA), Backend (FastAPI services), and ML components.
- Monorepo design allows independent deployment and scaling of individual modules in production.
