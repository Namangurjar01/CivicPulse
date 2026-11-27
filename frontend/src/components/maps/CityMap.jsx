/**
 * CivicPulse - Interactive Citywide Grievance Map.
 *
 * Professional Leaflet + OpenStreetMap spatial visualization for Bhopal:
 * 1. Plots complaints from PostgreSQL using exact latitude & longitude coordinates.
 * 2. Status-coded custom SVG markers (Pending=Amber, Under Review=Blue, In Progress=Teal, Resolved=Green, Rejected=Red).
 * 3. Marker clustering for high-density areas with spiderfy expansion.
 * 4. Interactive popups displaying reference ID, category, location, ward, status, and action button.
 * 5. Dynamic filtering by problem category, lifecycle status, and municipal ward.
 * 6. Responsive controls, status legend with real-time counts, and loading states.
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';

import { spatialService } from '../../services/spatialService';
import { Button, Badge, Select, Spinner, Icon } from '../common';
import { escapeHtml } from '../../utils/sanitize';

const BHOPAL_CENTER = [23.2599, 77.4126];
const BACKEND_HOST = import.meta.env.VITE_BACKEND_HOST || (import.meta.env.VITE_API_URL ? import.meta.env.VITE_API_URL.replace(/\/api\/v1\/?$/, '') : 'http://localhost:8000');

const STATUS_COLORS = {
  PENDING: '#f59e0b',       // Amber
  UNDER_REVIEW: '#3b82f6',  // Blue
  IN_PROGRESS: '#0d9488',   // Teal
  RESOLVED: '#10b981',      // Green
  REJECTED: '#ef4444',      // Red
};

const CATEGORY_ICONS = {
  Pothole: '🛣️',
  Garbage: '🗑️',
  'Broken Streetlight': '💡',
  'Water Leakage': '💧',
  Drainage: '🚰',
  Other: '📌',
};

// Create SVG DivIcon based on complaint status
const createStatusMarkerIcon = (status, category) => {
  const color = STATUS_COLORS[status] || '#64748b';
  const emoji = CATEGORY_ICONS[category] || '📍';

  return L.divIcon({
    className: 'cp-map-status-pin',
    html: `
      <div style="
        position: relative;
        width: 32px;
        height: 32px;
        transform: translate(-50%, -100%);
        cursor: pointer;
      ">
        <svg viewBox="0 0 24 24" width="32" height="32" fill="${color}" stroke="#ffffff" stroke-width="1.5" style="filter: drop-shadow(0 2px 4px rgba(0,0,0,0.35));">
          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
          <circle cx="12" cy="10" r="4" fill="#ffffff" />
        </svg>
        <span style="
          position: absolute;
          top: 4px;
          left: 50%;
          transform: translateX(-50%);
          font-size: 11px;
          line-height: 1;
        ">${emoji}</span>
      </div>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
    popupAnchor: [0, -32],
  });
};

export function CityMap({
  token,
  assignedOnly = false,
  onSelectComplaint = null,
  height = '580px',
  showFilters = true,
  initialCategory = 'ALL',
  initialStatus = 'ALL',
  initialWard = 'ALL',
}) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const clusterGroupRef = useRef(null);

  // Filter State
  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [categoryFilter, setCategoryFilter] = useState(initialCategory);
  const [wardFilter, setWardFilter] = useState(initialWard);

  // Data & Loading State
  const [complaints, setComplaints] = useState([]);
  const [statusCounts, setStatusCounts] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  // Fetch Spatial Complaints from PostGIS backend
  const fetchSpatialData = useCallback(async () => {
    if (!token) return;
    setIsLoading(true);
    setLoadError(null);
    try {
      const data = await spatialService.getSpatialComplaints(
        {
          category: categoryFilter,
          status: statusFilter,
          ward: wardFilter !== 'ALL' ? parseInt(wardFilter, 10) : undefined,
          assignedOnly,
        },
        token
      );
      setComplaints(data.items || []);
      setStatusCounts(data.status_counts || {});
    } catch (err) {
      console.error('Failed to load spatial complaints:', err);
      setLoadError(err.message || 'Failed to load map data.');
    } finally {
      setIsLoading(false);
    }
  }, [token, categoryFilter, statusFilter, wardFilter, assignedOnly]);

  // 1. Initialize Leaflet Map
  useEffect(() => {
    if (!mapContainerRef.current) return;
    if (mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: BHOPAL_CENTER,
      zoom: 12,
      scrollWheelZoom: true,
    });

    // OpenStreetMap Tile Layer
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
    }).addTo(map);

    // Marker Cluster Group
    const clusterGroup = L.markerClusterGroup({
      showCoverageOnHover: false,
      maxClusterRadius: 40,
      spiderfyOnMaxZoom: true,
      zoomToBoundsOnClick: true,
    });
    map.addLayer(clusterGroup);

    mapInstanceRef.current = map;
    clusterGroupRef.current = clusterGroup;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      clusterGroupRef.current = null;
    };
  }, []);

  // 2. Fetch data whenever filters change
  useEffect(() => {
    fetchSpatialData();
  }, [fetchSpatialData]);

  // 3. Render markers onto the Cluster Group
  useEffect(() => {
    if (!mapInstanceRef.current || !clusterGroupRef.current) return;

    const clusterGroup = clusterGroupRef.current;
    clusterGroup.clearLayers();

    if (complaints.length === 0) return;

    const markers = [];

    complaints.forEach((c) => {
      if (typeof c.latitude !== 'number' || typeof c.longitude !== 'number') return;

      const marker = L.marker([c.latitude, c.longitude], {
        icon: createStatusMarkerIcon(c.status, c.category),
      });

      // Interactive Popup HTML
      const popupContent = document.createElement('div');
      popupContent.style.minWidth = '220px';
      popupContent.style.fontFamily = 'inherit';
      popupContent.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
          <strong style="color: #0f172a; font-size: 13px;">${escapeHtml(c.complaint_id)}</strong>
          <span style="
            background-color: ${STATUS_COLORS[c.status] || '#64748b'}20;
            color: ${STATUS_COLORS[c.status] || '#64748b'};
            border: 1px solid ${STATUS_COLORS[c.status] || '#64748b'};
            padding: 2px 6px;
            border-radius: 4px;
            font-size: 10px;
            font-weight: 700;
          ">${escapeHtml(c.status)}</span>
        </div>
        <div style="font-weight: 600; font-size: 13px; color: #1e293b; margin-bottom: 4px;">
          ${escapeHtml(c.title)}
        </div>
        <div style="font-size: 11px; color: #64748b; margin-bottom: 2px;">
          <strong>Category:</strong> ${escapeHtml(c.category)}
        </div>
        <div style="font-size: 11px; color: #64748b; margin-bottom: 2px;">
          <strong>Location:</strong> ${escapeHtml(c.location)} (Ward ${escapeHtml(c.ward_number || 'N/A')})
        </div>
        <div style="font-size: 11px; color: #0d9488; margin-bottom: 8px;">
          📍 GPS: ${Number(c.latitude).toFixed(4)}, ${Number(c.longitude).toFixed(4)}
        </div>
        ${c.image_url ? `
          <div style="margin-bottom: 8px; border-radius: 4px; overflow: hidden; max-height: 80px;">
            <img src="${c.image_url.startsWith('http') ? c.image_url : BACKEND_HOST + c.image_url}" alt="evidence" style="width: 100%; height: 80px; object-fit: cover;" onerror="this.style.display='none'" />
          </div>
        ` : ''}
        <button id="btn-inspect-${c.complaint_id}" style="
          width: 100%;
          background-color: #0f172a;
          color: #ffffff;
          border: none;
          padding: 6px 10px;
          border-radius: 6px;
          font-size: 11px;
          font-weight: 600;
          cursor: pointer;
        ">
          Inspect Details &rarr;
        </button>
      `;

      marker.bindPopup(popupContent);

      // Attach click event for button inside popup
      marker.on('popupopen', () => {
        const btn = document.getElementById(`btn-inspect-${c.complaint_id}`);
        if (btn) {
          btn.onclick = () => {
            if (onSelectComplaint) {
              onSelectComplaint(c.complaint_id);
            }
          };
        }
      });

      markers.push(marker);
    });

    clusterGroup.addLayers(markers);
  }, [complaints, onSelectComplaint]);

  // Center on Bhopal
  const handleRecenter = () => {
    if (mapInstanceRef.current) {
      mapInstanceRef.current.setView(BHOPAL_CENTER, 12);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', width: '100%' }}>
      {/* 1. Optional Map Filter Toolbar */}
      {showFilters && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.75rem',
            backgroundColor: 'white',
            padding: '0.85rem 1.25rem',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--color-slate-200)',
            boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
          }}
        >
          {/* Status Pills */}
          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
            {['ALL', 'PENDING', 'UNDER_REVIEW', 'IN_PROGRESS', 'RESOLVED', 'REJECTED'].map((st) => (
              <Button
                key={st}
                size="sm"
                variant={statusFilter === st ? 'primary' : 'outline'}
                onClick={() => setStatusFilter(st)}
                style={{ fontSize: '0.78rem', padding: '0.25rem 0.6rem' }}
              >
                {st.replace('_', ' ')}
                {st !== 'ALL' && statusCounts[st] !== undefined && ` (${statusCounts[st]})`}
              </Button>
            ))}
          </div>

          {/* Category & Ward Dropdowns */}
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <div style={{ width: '160px' }}>
              <Select
                options={[
                  { value: 'ALL', label: 'All Categories' },
                  { value: 'Pothole', label: 'Pothole' },
                  { value: 'Garbage', label: 'Garbage' },
                  { value: 'Broken Streetlight', label: 'Streetlight' },
                  { value: 'Water Leakage', label: 'Water Leakage' },
                  { value: 'Drainage', label: 'Drainage' },
                  { value: 'Other', label: 'Other' },
                ]}
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                size="sm"
                fullWidth
              />
            </div>

            <Button
              size="sm"
              variant="outline"
              onClick={handleRecenter}
              title="Reset center to Bhopal"
            >
              Center Bhopal
            </Button>

            <Button
              size="sm"
              variant="ghost"
              onClick={fetchSpatialData}
              title="Refresh spatial data"
              disabled={isLoading}
            >
              🔄
            </Button>
          </div>
        </div>
      )}

      {/* 2. Map Canvas Container */}
      <div
        style={{
          position: 'relative',
          width: '100%',
          height,
          borderRadius: 'var(--radius-lg)',
          overflow: 'hidden',
          border: '1px solid var(--color-slate-300)',
          boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
        }}
      >
        {/* Loading Spinner Overlay */}
        {isLoading && (
          <div
            style={{
              position: 'absolute',
              top: '12px',
              right: '12px',
              zIndex: 1000,
              backgroundColor: 'rgba(255, 255, 255, 0.9)',
              padding: '0.4rem 0.8rem',
              borderRadius: '20px',
              boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              fontSize: '0.8rem',
              color: 'var(--color-slate-700)',
            }}
          >
            <Spinner size="sm" />
            <span>Syncing PostGIS records...</span>
          </div>
        )}

        {/* Error Alert */}
        {loadError && (
          <div
            style={{
              position: 'absolute',
              top: '12px',
              left: '50px',
              zIndex: 1000,
              backgroundColor: 'var(--color-danger-50)',
              color: 'var(--color-danger-700)',
              border: '1px solid var(--color-danger-200)',
              padding: '0.4rem 0.8rem',
              borderRadius: '6px',
              fontSize: '0.8rem',
            }}
          >
            {loadError}
          </div>
        )}

        {/* Status Legend Floating Bar */}
        <div
          style={{
            position: 'absolute',
            bottom: '12px',
            left: '12px',
            zIndex: 1000,
            backgroundColor: 'rgba(15, 23, 42, 0.9)',
            color: 'white',
            padding: '0.5rem 0.85rem',
            borderRadius: '8px',
            fontSize: '0.75rem',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            gap: '1rem',
            flexWrap: 'wrap',
            boxShadow: '0 2px 8px rgba(0,0,0,0.3)',
          }}
        >
          <span style={{ fontWeight: 700, color: 'var(--color-teal-300)' }}>
            STATUS LEGEND ({complaints.length} active pins):
          </span>
          {Object.entries(STATUS_COLORS).map(([st, color]) => (
            <div key={st} style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <span
                style={{
                  width: '10px',
                  height: '10px',
                  borderRadius: '50%',
                  backgroundColor: color,
                  display: 'inline-block',
                }}
              />
              <span style={{ fontSize: '0.72rem' }}>
                {st.replace('_', ' ')}
                {statusCounts[st] ? ` (${statusCounts[st]})` : ''}
              </span>
            </div>
          ))}
        </div>

        {/* DOM Node for Leaflet */}
        <div ref={mapContainerRef} style={{ width: '100%', height: '100%' }} />
      </div>
    </div>
  );
}

export default CityMap;
