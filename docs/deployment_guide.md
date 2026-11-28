# CivicPulse – Production Deployment Architecture & Hosting Guide

This technical guide specifies the multi-cloud free-tier production hosting strategy for **CivicPulse** (India's Local Problem Intelligence Platform).

---

## 1. Deployed Multi-Tier Architecture

```
                    ┌───────────────────────────────────────────────┐
                    │               CLIENT DEVICES                  │
                    │   Citizens (Mobile/Desktop) • Officers • Admin │
                    └───────────────────────┬───────────────────────┘
                                            │ HTTPS / WSS
                                            ▼
                    ┌───────────────────────────────────────────────┐
                    │            FRONTEND HOSTING (Vercel)          │
                    │  • Global Anycast Edge CDN                    │
                    │  • React 18 + Vite SPA                        │
                    │  • Client-side routing with /index.html rewrite│
                    │  • Leaflet Maps + OpenStreetMap Tiles         │
                    │  • Interactive Plotly Analytics Visualizations │
                    └───────────────────────┬───────────────────────┘
                                            │ REST API / CORS
                                            ▼
                    ┌───────────────────────────────────────────────┐
                    │            BACKEND HOSTING (Render)           │
                    │  • FastAPI Python 3.11 Runtime (Docker)       │
                    │  • Uvicorn ASGI Server                        │
                    │  • JWT Bearer Authentication & Strict RBAC    │
                    │  • PostGIS Spatial & DBSCAN Engine            │
                    │  • Scikit-Learn Predictive Intelligence Models│
                    │  • Zero-exposure CORS policy                  │
                    └───────────────┬───────────────────────────────┘
                                    │ SQL (psycopg3, SSL required)
                                    ▼
┌────────────────────────────────────────────────────────────────────────────────┐
│                        DATABASE HOSTING (Neon / Supabase)                      │
│  • PostgreSQL 16+ Engine with native PostGIS 3.4+ extension                    │
│  • GIST spatial indexing on (coordinates) in EPSG:4326                         │
│  • Alembic schema versioning (b21e847c9201 head)                               │
│  • Relational constraints, cascading notifications, status history audit       │
│  • High-availability serverless storage with automated branching               │
└────────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Hosting Strategy Evaluation

| Layer | Provider | Free-Tier Specifications | Compatibility & Decision Factors |
| :--- | :--- | :--- | :--- |
| **Frontend** | **Vercel** / **Render Static** | Unlimited bandwidth, global CDN, automated Git continuous deployment. | **Selected:** Instant global CDN distribution, seamless client-side SPA routing (`vercel.json`), zero cold starts. |
| **Backend** | **Render Web Service** | Free 512 MB RAM instance, Docker container support, auto-deploy on `git push`. | **Selected:** Supports custom Dockerfile with GEOS/GDAL system libraries required by PostGIS/GeoAlchemy2. *Free-tier limitation:* Instance spins down after 15 min of inactivity; first subsequent request takes ~30s. |
| **Database** | **Neon** or **Supabase** | 0.5 GB storage, serverless PostgreSQL with native PostGIS. | **Selected:** Unlike Render Postgres (which expires after 30 days on free tier), Neon and Supabase free tiers *do not expire* and provide native `postgis` extension support. |
| **Image Storage** | **Local Ephemeral / Container Volume** (or Cloudinary / Supabase Storage) | Zero-cost persistent container directory with fallback placeholder handlers. | **Selected:** Production backend uses `uploads/complaints/` with non-blocking fallback handling. Previews gracefully display placeholders if files expire. |

---

## 3. Step-by-Step Deployment Instructions

### Step 1: Provision Cloud PostgreSQL with PostGIS (Neon)
1. Navigate to [https://neon.tech](https://neon.tech) and create a free account.
2. Create a new project: `civicpulse-db` (Region: Asia/Mumbai or nearest region).
3. In the SQL Editor on Neon Console, execute:
   ```sql
   CREATE EXTENSION IF NOT EXISTS postgis;
   ```
4. Copy the connection string. It will look like:
   `postgresql://username:password@ep-xyz.ap-southeast-1.aws.neon.tech/civicpulse_db?sslmode=require`

### Step 2: Deploy Backend on Render
1. Navigate to [https://render.com](https://render.com) and create a free account.
2. Click **New +** -> **Web Service**.
3. Connect your GitHub repository: `https://github.com/Namangurjar01/CivicPulse`.
4. Configure service settings:
   - **Name:** `civicpulse-backend`
   - **Environment:** `Python 3`
   - **Root Directory:** `backend`
   - **Build Command:** `pip install -r requirements.txt`
   - **Start Command:** `alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port $PORT`
     > [!WARNING]
     > Do **NOT** leave Render's default placeholder `gunicorn your_application.wsgi`. Replace it with the Uvicorn command above, or your build will exit with status 127 (`gunicorn: command not found`).
   - **Instance Type:** `Free`
5. Configure Environment Variables:
   - `APP_ENV`: `production`
   - `DEBUG`: `false`
   - `SECRET_KEY`: `<Generate a random 32-character string>`
   - `DATABASE_URL`: `<Paste your Neon PostgreSQL connection string>`
   - `BACKEND_CORS_ORIGINS`: `http://localhost:5173,https://civicpulse.vercel.app`
6. Click **Create Web Service**.
7. Render will build the container, execute `alembic upgrade head`, seed initial demonstration accounts, and expose `https://civicpulse-backend.onrender.com`.
8. Verify health endpoint: `https://civicpulse-backend.onrender.com/health` returns `{"status":"healthy"}`.

### Step 3: Deploy Frontend on Vercel
1. Navigate to [https://vercel.com](https://vercel.com) and sign in with GitHub.
2. Click **Add New...** -> **Project**.
3. Import `CivicPulse`.
4. Configure project settings:
   - **Framework Preset:** `Vite`
   - **Root Directory:** `frontend`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
5. Add Environment Variables:
   - `VITE_API_URL`: `https://civicpulse-backend.onrender.com/api/v1`
   - `VITE_BACKEND_HOST`: `https://civicpulse-backend.onrender.com`
6. Click **Deploy**.
7. Once deployment completes, Vercel provides a live URL: `https://civicpulse.vercel.app`.
8. In Render, update `BACKEND_CORS_ORIGINS` to include your Vercel URL.

---

## 4. Local Production Simulation (Docker Compose)

To run the complete production stack locally with containerized PostgreSQL + PostGIS:

```bash
# From repository root:
docker-compose up --build
```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:8000/docs`
- PostGIS Database: `localhost:5432`
