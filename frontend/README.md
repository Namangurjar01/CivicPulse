# CivicPulse Frontend Architecture

This directory houses the frontend Single Page Application (SPA) for **CivicPulse – India's Local Problem Intelligence Platform**.

> **Note on Phase 1:** Vite and dependencies have not been initialized yet in accordance with Part 1 project architecture guidelines. The structure below defines the blueprint for subsequent frontend initialization.

---

## 🛠️ Technology Stack (Planned)

- **Framework:** React 18+ (JavaScript)
- **Build Tool & Dev Server:** Vite
- **Mapping & GIS:** Leaflet + React-Leaflet + OpenStreetMap
- **Data Visualizations:** Plotly.js / react-plotly.js
- **HTTP Client:** Axios / Native Fetch
- **Styling:** Modular CSS / Tailwind CSS (to be configured during frontend scaffolding)
- **Icons:** Lucide React

---

## 📂 Directory Layout & Responsibilities

```text
frontend/
├── public/                 # Static assets (favicons, manifest, municipal logos)
└── src/
    ├── assets/             # Images, SVGs, static icons, and brand graphics
    ├── components/         # Reusable UI component library
    │   ├── common/         # Buttons, modals, badges, loaders, form inputs
    │   ├── layout/         # Navbar, sidebar, footer, responsive page containers
    │   ├── maps/           # Leaflet map picker, complaint markers, ward polygons
    │   ├── complaints/     # Complaint cards, submission forms, status timeline
    │   └── dashboard/      # Plotly chart wrappers, KPI metric cards, filters
    ├── context/            # Global React contexts (AuthContext, MapFilterContext)
    ├── hooks/              # Custom React hooks (useGeolocation, useComplaints, useAuth)
    ├── pages/              # Primary view components
    │   ├── CitizenHome     # Citizen landing page and nearby issues map
    │   ├── SubmitComplaint # Multi-step complaint submission with photo & GPS
    │   ├── ComplaintDetail # Detailed timeline and resolution inspection
    │   ├── OfficerPortal   # Ward queue management for municipal field engineers
    │   └── AdminDashboard  # Citywide analytics, heatmaps, and hotspot predictions
    ├── services/           # Backend API interaction services (authService, complaintService)
    └── utils/              # Geospatial formatters, date utilities, and constants
```

---

## 🗺️ Key Frontend Capabilities

1. **Geospatial Pin Picker & Reverse Geocoding:**
   - Interactive Leaflet map allowing citizens to drop a pin at the exact location of a civic issue.
   - Mobile GPS integration (`navigator.geolocation`) with manual adjustment.
2. **Community Issue Explorer:**
   - Real-time map displaying community complaints color-coded by category and status.
   - Upvote button to aggregate community concern without filing duplicate tickets.
3. **Officer Resolution Interface:**
   - Mobile-optimized interface enabling field officers to capture photo proof directly on site.
4. **Administrative Visual Analytics:**
   - Dynamic Plotly charts for department SLA compliance, weekly inflow, and ward risk index.
