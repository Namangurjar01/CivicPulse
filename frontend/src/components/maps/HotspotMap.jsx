/**
 * CivicPulse - Interactive Geographic Hotspots & Density Map (Part 16).
 *
 * Visualizes PostGIS ST_ClusterDBSCAN density zones and recurring civic issues:
 * 1. Density circles with severity color-coding (HIGH=Red, MEDIUM=Amber, LOW=Teal).
 * 2. Interactive cluster badges indicating complaint volume and dominant category.
 * 3. Recurring issue markers highlighting chronic municipal problem spots.
 * 4. Popup summaries with complaint counts, resolution progress, and urgency scores.
 * 5. Interactive click handlers for drilldown modals.
 */

import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Badge, Button, Icon } from '../common';
import { escapeHtml } from '../../utils/sanitize';

const BHOPAL_CENTER = [23.2599, 77.4126];

const DENSITY_CONFIG = {
  HIGH: {
    color: '#ef4444',
    fillColor: '#ef4444',
    badgeVariant: 'danger',
    label: 'High Density Hotspot',
    icon: '🔥',
  },
  MEDIUM: {
    color: '#f59e0b',
    fillColor: '#f59e0b',
    badgeVariant: 'warning',
    label: 'Medium Density Zone',
    icon: '⚠️',
  },
  LOW: {
    color: '#0d9488',
    fillColor: '#0d9488',
    badgeVariant: 'teal',
    label: 'Low Density Cluster',
    icon: '📍',
  },
};

const CATEGORY_ICONS = {
  Pothole: '🛣️',
  Garbage: '🗑️',
  'Broken Streetlight': '💡',
  'Water Leakage': '💧',
  Drainage: '🚰',
  Other: '📌',
};

export function HotspotMap({
  hotspots = [],
  recurringIssues = [],
  activeView = 'hotspots', // 'hotspots' | 'recurring' | 'both'
  selectedClusterId = null,
  onSelectHotspot = null,
  onSelectRecurring = null,
  height = '520px',
}) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const layersGroupRef = useRef(null);

  // Initialize Leaflet Map
  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        center: BHOPAL_CENTER,
        zoom: 12,
        minZoom: 10,
        maxZoom: 18,
        zoomControl: true,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors | CivicPulse PostGIS',
        maxZoom: 19,
      }).addTo(map);

      layersGroupRef.current = L.featureGroup().addTo(map);
      mapInstanceRef.current = map;
    }

    // Resize map when container dimensions stabilize
    const timer = setTimeout(() => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.invalidateSize();
      }
    }, 200);

    return () => clearTimeout(timer);
  }, []);

  // Render Hotspots & Recurring Issues layers
  useEffect(() => {
    const map = mapInstanceRef.current;
    const layerGroup = layersGroupRef.current;
    if (!map || !layerGroup) return;

    layerGroup.clearLayers();
    const bounds = L.latLngBounds([]);

    // 1. Render Geographic Hotspots
    if (activeView === 'hotspots' || activeView === 'both') {
      hotspots.forEach((h) => {
        const conf = DENSITY_CONFIG[h.density_level] || DENSITY_CONFIG.LOW;
        const isSelected = selectedClusterId === h.cluster_id;
        const radius = Math.max(120, h.radius_meters || 150);

        // Density buffer circle
        const circle = L.circle([h.centroid_lat, h.centroid_lon], {
          radius: radius,
          color: isSelected ? '#1e293b' : conf.color,
          weight: isSelected ? 3 : 2,
          fillColor: conf.fillColor,
          fillOpacity: isSelected ? 0.45 : 0.28,
          dashArray: isSelected ? '4, 4' : null,
        });

        // Center badge marker
        const markerIcon = L.divIcon({
          className: 'cp-hotspot-badge-marker',
          html: `
            <div style="
              background-color: ${conf.color};
              color: white;
              font-size: 11px;
              font-weight: 800;
              padding: 3px 8px;
              border-radius: 12px;
              border: 2px solid white;
              box-shadow: 0 2px 6px rgba(0,0,0,0.35);
              display: inline-flex;
              align-items: center;
              gap: 4px;
              white-space: nowrap;
              transform: translate(-50%, -50%);
              cursor: pointer;
            ">
              <span>${conf.icon}</span>
              <span>${h.total_complaints} issues</span>
            </div>
          `,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
          popupAnchor: [0, -14],
        });

        const marker = L.marker([h.centroid_lat, h.centroid_lon], { icon: markerIcon });

        // Popup content
        const popupContent = `
          <div style="font-family: inherit; font-size: 12px; min-width: 220px; line-height: 1.4;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
              <span style="font-weight: 800; font-size: 13px; color: #0f172a;">
                Hotspot Cluster #${escapeHtml(h.cluster_id)}
              </span>
              <span style="background-color: ${conf.color}; color: white; padding: 2px 6px; border-radius: 4px; font-size: 10px; font-weight: 700;">
                ${escapeHtml(h.density_level)}
              </span>
            </div>
            <div style="color: #475569; margin-bottom: 6px;">
              <strong>Location:</strong> ${escapeHtml(h.primary_location_name)}<br/>
              <strong>Wards:</strong> ${h.ward_numbers.length > 0 ? h.ward_numbers.map(w => 'Ward ' + escapeHtml(w)).join(', ') : 'Citywide'}<br/>
              <strong>Dominant Issue:</strong> ${escapeHtml(h.dominant_category)}
            </div>
            <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 6px; margin-bottom: 8px;">
              <div style="display: flex; justify-content: space-between;">
                <span>Total Reports:</span> <strong>${Number(h.total_complaints)}</strong>
              </div>
              <div style="display: flex; justify-content: space-between; color: #b91c1c;">
                <span>Active Unresolved:</span> <strong>${Number(h.unresolved_count)}</strong>
              </div>
              <div style="display: flex; justify-content: space-between; color: #047857;">
                <span>Resolved & Closed:</span> <strong>${Number(h.resolved_count)}</strong>
              </div>
              <div style="display: flex; justify-content: space-between; margin-top: 4px; padding-top: 4px; border-top: 1px dashed #cbd5e1;">
                <span>Avg Urgency Score:</span> <strong>${Number(h.avg_urgency_score)} / 100</strong>
              </div>
            </div>
            <button id="btn-hotspot-${h.cluster_id}" style="
              width: 100%;
              background-color: #0f172a;
              color: white;
              border: none;
              border-radius: 4px;
              padding: 5px 8px;
              font-weight: 700;
              font-size: 11px;
              cursor: pointer;
            ">
              🔍 Inspect Cluster Breakdown
            </button>
          </div>
        `;

        circle.bindPopup(popupContent);
        marker.bindPopup(popupContent);

        circle.on('popupopen', () => {
          const btn = document.getElementById(`btn-hotspot-${h.cluster_id}`);
          if (btn && onSelectHotspot) {
            btn.onclick = () => onSelectHotspot(h);
          }
        });
        marker.on('popupopen', () => {
          const btn = document.getElementById(`btn-hotspot-${h.cluster_id}`);
          if (btn && onSelectHotspot) {
            btn.onclick = () => onSelectHotspot(h);
          }
        });

        circle.addTo(layerGroup);
        marker.addTo(layerGroup);

        bounds.extend([h.centroid_lat, h.centroid_lon]);
      });
    }

    // 2. Render Recurring Civic Issues
    if (activeView === 'recurring' || activeView === 'both') {
      recurringIssues.forEach((rec) => {
        const catEmoji = CATEGORY_ICONS[rec.category] || '🔁';
        const chronicColor = rec.is_chronic ? '#dc2626' : '#ea580c';

        // Glowing boundary for recurring location
        const circle = L.circle([rec.centroid_lat, rec.centroid_lon], {
          radius: Math.max(80, rec.radius_meters || 100),
          color: chronicColor,
          weight: 2,
          fillColor: chronicColor,
          fillOpacity: 0.20,
          dashArray: '3, 5',
        });

        const iconHtml = `
          <div style="
            background: ${rec.is_chronic ? '#7f1d1d' : '#9a3412'};
            color: white;
            font-size: 11px;
            font-weight: 700;
            padding: 3px 6px;
            border-radius: 8px;
            border: 2px solid #ffffff;
            box-shadow: 0 2px 6px rgba(0,0,0,0.4);
            display: inline-flex;
            align-items: center;
            gap: 4px;
            transform: translate(-50%, -50%);
            cursor: pointer;
          ">
            <span>${catEmoji}</span>
            <span>🔁 ${rec.recurrence_count}x</span>
          </div>
        `;

        const marker = L.marker([rec.centroid_lat, rec.centroid_lon], {
          icon: L.divIcon({
            className: 'cp-recurring-pin',
            html: iconHtml,
            iconSize: [0, 0],
            iconAnchor: [0, 0],
            popupAnchor: [0, -12],
          }),
        });

        const popupContent = `
          <div style="font-family: inherit; font-size: 12px; min-width: 220px; line-height: 1.4;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
              <span style="font-weight: 800; font-size: 13px; color: #0f172a;">
                Recurring: ${escapeHtml(rec.category)}
              </span>
              ${rec.is_chronic ? '<span style="background-color: #dc2626; color: white; padding: 2px 6px; border-radius: 4px; font-size: 10px; font-weight: 700;">CHRONIC</span>' : ''}
            </div>
            <div style="color: #475569; margin-bottom: 6px;">
              <strong>Location:</strong> ${escapeHtml(rec.location_name)}<br/>
              <strong>Ward:</strong> ${rec.ward_number ? 'Ward ' + escapeHtml(rec.ward_number) : 'General'}<br/>
              <strong>Occurrences:</strong> ${Number(rec.recurrence_count)} times (${Number(rec.unresolved_count)} unresolved)<br/>
              <strong>Timespan:</strong> Over ${Number(rec.timespan_days)} days
            </div>
            <button id="btn-rec-${rec.id}" style="
              width: 100%;
              background-color: #0f172a;
              color: white;
              border: none;
              border-radius: 4px;
              padding: 5px 8px;
              font-weight: 700;
              font-size: 11px;
              cursor: pointer;
            ">
              🔍 View Recurrence History
            </button>
          </div>
        `;

        circle.bindPopup(popupContent);
        marker.bindPopup(popupContent);

        circle.on('popupopen', () => {
          const btn = document.getElementById(`btn-rec-${rec.id}`);
          if (btn && onSelectRecurring) {
            btn.onclick = () => onSelectRecurring(rec);
          }
        });
        marker.on('popupopen', () => {
          const btn = document.getElementById(`btn-rec-${rec.id}`);
          if (btn && onSelectRecurring) {
            btn.onclick = () => onSelectRecurring(rec);
          }
        });

        circle.addTo(layerGroup);
        marker.addTo(layerGroup);

        bounds.extend([rec.centroid_lat, rec.centroid_lon]);
      });
    }

    // Fit map bounds if points exist
    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [50, 50], maxZoom: 15 });
    }
  }, [hotspots, recurringIssues, activeView, selectedClusterId, onSelectHotspot, onSelectRecurring]);

  const handleResetView = () => {
    if (mapInstanceRef.current) {
      mapInstanceRef.current.setView(BHOPAL_CENTER, 12);
    }
  };

  return (
    <div style={{ position: 'relative', width: '100%', height, borderRadius: '8px', overflow: 'hidden', border: '1px solid var(--color-slate-200)' }}>
      {/* Map Container */}
      <div ref={mapContainerRef} style={{ width: '100%', height: '100%' }} />

      {/* Floating Legend & Controls */}
      <div
        style={{
          position: 'absolute',
          bottom: '16px',
          left: '16px',
          zIndex: 999,
          backgroundColor: 'rgba(255, 255, 255, 0.94)',
          backdropFilter: 'blur(4px)',
          borderRadius: '8px',
          padding: '10px 14px',
          boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
          border: '1px solid #e2e8f0',
          fontSize: '11px',
        }}
      >
        <div style={{ fontWeight: 800, color: '#0f172a', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span>PostGIS Spatial Intelligence Legend</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#ef4444', display: 'inline-block' }} />
            <span>High Density Hotspot (&ge; 5 complaints or critical backlog)</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#f59e0b', display: 'inline-block' }} />
            <span>Medium Density Zone (3 - 4 complaints)</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#0d9488', display: 'inline-block' }} />
            <span>Low Density Cluster (2 complaints)</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '2px', paddingTop: '2px', borderTop: '1px solid #e2e8f0' }}>
            <span style={{ fontSize: '12px' }}>🔁</span>
            <span>Recurring Problem Spot (Same Category Repeated)</span>
          </div>
        </div>
      </div>

      {/* Reset Map View Button */}
      <div style={{ position: 'absolute', top: '16px', right: '16px', zIndex: 999 }}>
        <Button size="sm" variant="outline" onClick={handleResetView} style={{ backgroundColor: '#ffffff', boxShadow: '0 2px 6px rgba(0,0,0,0.15)' }}>
          <Icon name="map-pin" size={14} />
          <span>Center Bhopal</span>
        </Button>
      </div>
    </div>
  );
}

export default HotspotMap;
