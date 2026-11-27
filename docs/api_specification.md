# CivicPulse – REST API Specification & Endpoint Directory

**Base URL (Local):** `http://127.0.0.1:8000/api/v1`  
**Base URL (Production):** `https://civicpulse-backend.onrender.com/api/v1`  
**Interactive Swagger UI:** `/docs`  
**Interactive ReDoc:** `/redoc`

---

## 1. Authentication & Access Control (`/auth`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/auth/register` | Public | Citizen self-registration (`CITIZEN` only). Issues JWT token. |
| `POST` | `/auth/login` | Public | Authenticates credentials and returns JWT bearer access token. |
| `GET` | `/auth/me` | Authenticated | Returns current authenticated user profile (password hash omitted). |
| `POST` | `/auth/logout` | Authenticated | Clears user session. |

---

## 2. Citizen Grievance Portal (`/citizen`, `/complaints`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/citizen/overview` | Citizen Only | Dynamic dashboard KPIs (total, pending, in-progress, resolved) and recent reports. |
| `GET` | `/citizen/profile` | Citizen Only | Returns citizen contact details and assigned ward. |
| `PUT` | `/citizen/profile` | Citizen Only | Updates full name, mobile number, and ward number. |
| `POST` | `/citizen/change-password` | Citizen Only | Verifies existing password and updates to new password hash. |
| `POST` | `/complaints/` | Citizen Only | Files new grievance with multipart form data (title, category, location, coordinates, photo evidence). |
| `POST` | `/complaints/check-duplicates` | Authenticated | Pre-submission scanner identifying nearby duplicates within configurable radius. |
| `GET` | `/complaints/{ref}` | Citizen (Owner) / Officer / Admin | Returns complaint details. Citizens can only inspect their own reports. |
| `GET` | `/complaints/{ref}/timeline` | Citizen (Owner) / Officer / Admin | Returns chronological status transitions, officer remarks, and timestamps. |
| `GET` | `/complaints/{ref}/urgency` | Citizen (Owner) / Officer / Admin | Transparent breakdown of urgency scoring factors (0-100). |

---

## 3. In-App Notifications (`/notifications`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/notifications` | Authenticated | Retrieves paginated in-app notifications for the logged-in user. |
| `GET` | `/notifications/unread-count`| Authenticated | Returns unread badge counter for navigation header. |
| `PATCH`| `/notifications/{id}/read` | Authenticated | Marks a specific notification as read. |
| `PATCH`| `/notifications/read-all` | Authenticated | Marks all notifications for the user as read. |

---

## 4. Field Officer Operations (`/officer`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/officer/overview` | Officer Only | Assigned complaint counts (assigned, under review, in-progress, resolved) and recent queue. |
| `GET` | `/officer/complaints` | Officer Only | Search, filter, and paginate grievances assigned to the logged-in officer. |
| `PATCH`| `/officer/complaints/{ref}/status` | Officer Only | Transitions status (`UNDER_REVIEW` -> `IN_PROGRESS` -> `RESOLVED`), logs remarks, and notifies citizen. |

---

## 5. Administrator Governance & Monitoring (`/admin`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/admin/overview` | Admin Only | Citywide aggregates from PostgreSQL, resolution rates, and recent grievances. |
| `GET` | `/admin/performance` | Admin Only | Citywide performance telemetry, category distributions, and officer workloads. |
| `GET` | `/admin/complaints` | Admin Only | Citywide complaint queue with search, category, status, ward filters, and pagination. |
| `POST` | `/admin/complaints/{ref}/assign`| Admin Only | Allocates grievance to a field officer and transitions status to `UNDER_REVIEW`. |
| `GET` | `/admin/users` | Admin Only | Lists registered citizens and field officers with role and status filtering. |
| `POST` | `/admin/officers` | Admin Only | Provisions new municipal field officer account. |
| `PATCH`| `/admin/officers/{id}` | Admin Only | Updates officer ward assignment, department, and contact info. |
| `PATCH`| `/admin/users/{id}/status` | Admin Only | Activates or deactivates field officer accounts. |

---

## 6. PostGIS Spatial & Geographic Hotspots (`/spatial`, `/hotspots`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/spatial/complaints` | Authenticated | PostGIS spatial queries with bounding box filtering, category filters, and ward bounds. |
| `GET` | `/hotspots` | Admin Only | PostGIS `ST_ClusterDBSCAN` clustering identifying geographic density clusters. |
| `GET` | `/hotspots/recurring` | Admin Only | Detects chronic problem spots where same category repeatedly recurs in proximity. |
| `GET` | `/hotspots/wards` | Admin Only | Aggregates hotspot density and unresolved backlog by municipal ward. |
| `GET` | `/hotspots/{cluster_id}` | Admin Only | Granular drilldown into a specific geographic hotspot cluster. |

---

## 7. Municipal Analytics & Machine Learning (`/analytics`, `/predictions`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/analytics/dashboard` | Admin Only | Pandas-computed executive KPIs, time-series daily/weekly/monthly trends, and distributions. |
| `GET` | `/predictions/dashboard` | Admin Only | Unified predictive dashboard with 14-day volume forecast and ward failure risk scores. |
| `GET` | `/predictions/forecast` | Admin Only | Scikit-learn Ridge regression projecting complaint inflow with 90% confidence bands. |
| `POST` | `/predictions/predict-category`| Authenticated | TF-IDF NLP text classifier predicting category from free text. |
| `POST` | `/predictions/predict-resolution-time`| Authenticated | Random Forest regressor estimating expected turnaround duration in hours and days. |
| `GET` | `/predictions/recurring-risk` | Admin Only | Multi-dimensional spatial risk ranking for municipal wards. |
