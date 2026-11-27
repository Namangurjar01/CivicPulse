/**
 * CivicPulse - Geographic Hotspot & Recurring Issue Intelligence Section (Part 16).
 *
 * Provides municipal administrators with interactive spatial triage:
 * 1. PostGIS ST_ClusterDBSCAN density hotspots (HIGH, MEDIUM, LOW).
 * 2. Category-partitioned recurring civic issue clusters and chronicity detection.
 * 3. Ward-level hotspot summaries and unresolved backlogs.
 * 4. Cluster drilldown modal displaying participant complaints and timelines.
 */

import React, { useState, useEffect, useCallback } from 'react';
import { hotspotService } from '../../services/hotspotService';
import HotspotMap from '../maps/HotspotMap';
import {
  Card,
  Button,
  Badge,
  Select,
  Alert,
  Icon,
  Spinner,
  Modal,
} from '../common';

const DENSITY_BADGES = {
  HIGH: 'danger',
  MEDIUM: 'warning',
  LOW: 'teal',
  NONE: 'neutral',
};

const CATEGORY_ICONS = {
  Pothole: '🛣️',
  Garbage: '🗑️',
  'Broken Streetlight': '💡',
  'Water Leakage': '💧',
  Drainage: '🚰',
  Other: '📌',
};

export function GeographicIntelligenceSection({
  token,
  dateFrom = null,
  dateTo = null,
  category = 'ALL',
  ward = 'ALL',
}) {
  // Spatial Clustering Tuning
  const [epsMeters, setEpsMeters] = useState(400);
  const [minPoints, setMinPoints] = useState(2);
  const [severity, setSeverity] = useState('ALL');
  const [activeLayer, setActiveLayer] = useState('both'); // 'hotspots' | 'recurring' | 'both'
  const [activeSubTab, setActiveSubTab] = useState('map'); // 'map' | 'recurring' | 'wards'

  // Data States
  const [hotspotsData, setHotspotsData] = useState(null);
  const [recurringData, setRecurringData] = useState(null);
  const [wardSummaries, setWardSummaries] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Drilldown Modal
  const [inspectedHotspot, setInspectedHotspot] = useState(null);
  const [inspectedRecurring, setInspectedRecurring] = useState(null);

  // Fetch Spatial Intelligence
  const fetchSpatialData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const [hotspotsRes, recurringRes, wardsRes] = await Promise.all([
        hotspotService.getHotspots(
          {
            epsMeters,
            minPoints,
            category: category !== 'ALL' ? category : undefined,
            ward: ward !== 'ALL' ? ward : undefined,
            dateFrom: dateFrom || undefined,
            dateTo: dateTo || undefined,
            severity: severity !== 'ALL' ? severity : undefined,
          },
          token
        ),
        hotspotService.getRecurringIssues(
          {
            proximityMeters: 300,
            minOccurrences: 2,
            category: category !== 'ALL' ? category : undefined,
            ward: ward !== 'ALL' ? ward : undefined,
            dateFrom: dateFrom || undefined,
            dateTo: dateTo || undefined,
          },
          token
        ),
        hotspotService.getWardSummaries(
          {
            dateFrom: dateFrom || undefined,
            dateTo: dateTo || undefined,
          },
          token
        ),
      ]);

      setHotspotsData(hotspotsRes);
      setRecurringData(recurringRes);
      setWardSummaries(wardsRes);
    } catch (err) {
      console.error('Failed to load spatial intelligence:', err);
      setError(err.message || 'Error executing PostGIS hotspot clustering queries.');
    } finally {
      setLoading(false);
    }
  }, [token, epsMeters, minPoints, category, ward, dateFrom, dateTo, severity]);

  useEffect(() => {
    fetchSpatialData();
  }, [fetchSpatialData]);

  const hotspots = hotspotsData?.hotspots || [];
  const recurringClusters = recurringData?.clusters || [];
  const wardsList = wardSummaries?.items || [];

  return (
    <div style={{ marginTop: '2.5rem' }}>
      {/* -------------------------------------------------------------
          1. SECTION HEADER & SPATIAL CONTROLS
          ------------------------------------------------------------- */}
      <div style={{ marginBottom: '1.25rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem' }}>
          <span
            style={{
              backgroundColor: 'rgba(239, 68, 68, 0.12)',
              color: '#dc2626',
              fontSize: '0.75rem',
              fontWeight: 800,
              padding: '0.2rem 0.6rem',
              borderRadius: '4px',
            }}
          >
            POSTGIS ST_CLUSTERDBSCAN & SPATIAL DENSITY
          </span>
          <span style={{ color: 'var(--color-slate-400)', fontSize: '0.85rem' }}>
            Part 16 Geographic Intelligence Engine
          </span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--color-slate-900)', margin: 0 }}>
              Geographic Hotspots & Recurring Issues Analysis
            </h2>
            <p style={{ color: 'var(--color-slate-600)', fontSize: '0.9rem', margin: '0.25rem 0 0 0' }}>
              Detect spatial complaint density clusters, chronic recurring problems at identical coordinates, and ward-level backlogs across Bhopal.
            </p>
          </div>

          {/* Spatial Tuning Controls */}
          <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.82rem', color: 'var(--color-slate-600)' }}>
              <span>Search Radius:</span>
              <select
                value={epsMeters}
                onChange={(e) => setEpsMeters(Number(e.target.value))}
                style={{
                  padding: '0.3rem 0.5rem',
                  borderRadius: '4px',
                  border: '1px solid var(--color-slate-300)',
                  fontSize: '0.8rem',
                  backgroundColor: '#ffffff',
                }}
              >
                <option value={250}>250m (Compact)</option>
                <option value={400}>400m (Standard)</option>
                <option value={600}>600m (Neighborhood)</option>
                <option value={1000}>1000m (Ward Zone)</option>
              </select>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.82rem', color: 'var(--color-slate-600)' }}>
              <span>Min Cluster Size:</span>
              <select
                value={minPoints}
                onChange={(e) => setMinPoints(Number(e.target.value))}
                style={{
                  padding: '0.3rem 0.5rem',
                  borderRadius: '4px',
                  border: '1px solid var(--color-slate-300)',
                  fontSize: '0.8rem',
                  backgroundColor: '#ffffff',
                }}
              >
                <option value={2}>&ge; 2 Reports (Standard)</option>
                <option value={3}>&ge; 3 Reports (Concentrated)</option>
                <option value={5}>&ge; 5 Reports (Dense Hotspots)</option>
              </select>
            </div>

            <Button size="sm" variant="outline" onClick={fetchSpatialData}>
              <Icon name="refresh" size={14} />
              <span>Refresh Spatial</span>
            </Button>
          </div>
        </div>
      </div>

      {error && (
        <Alert variant="danger" title="Spatial Error" style={{ marginBottom: '1.25rem' }}>
          {error}
        </Alert>
      )}

      {/* -------------------------------------------------------------
          2. SPATIAL KPI INDICATOR CARDS
          ------------------------------------------------------------- */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
          gap: '1rem',
          marginBottom: '1.5rem',
        }}
      >
        {/* Total Hotspots */}
        <Card variant="bordered" style={{ padding: '1.25rem', backgroundColor: '#ffffff' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--color-slate-500)' }}>
              Total Hotspots Detected
            </span>
            <span style={{ fontSize: '1.2rem' }}>📍</span>
          </div>
          <div style={{ fontSize: '1.85rem', fontWeight: 800, color: 'var(--color-slate-900)', marginTop: '0.35rem' }}>
            {hotspotsData?.total_hotspots ?? 0}
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--color-slate-500)', marginTop: '0.25rem' }}>
            Covering {hotspotsData?.total_hotspot_complaints ?? 0} aggregated reports
          </div>
        </Card>

        {/* High Density Zones */}
        <Card variant="bordered" style={{ padding: '1.25rem', backgroundColor: '#ffffff', borderLeft: '4px solid #ef4444' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#dc2626' }}>
              High Density Hotspots
            </span>
            <span style={{ fontSize: '1.2rem' }}>🔥</span>
          </div>
          <div style={{ fontSize: '1.85rem', fontWeight: 800, color: '#dc2626', marginTop: '0.35rem' }}>
            {hotspotsData?.high_density_count ?? 0}
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--color-slate-500)', marginTop: '0.25rem' }}>
            Urgent municipal intervention zones
          </div>
        </Card>

        {/* Recurring Issues */}
        <Card variant="bordered" style={{ padding: '1.25rem', backgroundColor: '#ffffff', borderLeft: '4px solid #f97316' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#ea580c' }}>
              Recurring Problem Spots
            </span>
            <span style={{ fontSize: '1.2rem' }}>🔁</span>
          </div>
          <div style={{ fontSize: '1.85rem', fontWeight: 800, color: '#ea580c', marginTop: '0.35rem' }}>
            {recurringData?.total_recurring_clusters ?? 0}
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--color-slate-500)', marginTop: '0.25rem' }}>
            <strong>{recurringData?.chronic_locations_count ?? 0}</strong> flagged as chronic persistence
          </div>
        </Card>

        {/* Top Affected Ward */}
        <Card variant="bordered" style={{ padding: '1.25rem', backgroundColor: '#ffffff' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--color-slate-500)' }}>
              Top Affected Ward
            </span>
            <span style={{ fontSize: '1.2rem' }}>🏙️</span>
          </div>
          <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--color-slate-900)', marginTop: '0.35rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {wardsList.length > 0 ? `Ward ${wardsList[0].ward_number}` : 'N/A'}
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--color-slate-500)', marginTop: '0.25rem' }}>
            {wardsList.length > 0 ? `${wardsList[0].unresolved_count} unresolved backlog` : 'No data'}
          </div>
        </Card>
      </div>

      {/* -------------------------------------------------------------
          3. SUB-TAB NAVIGATION & CONTROLS
          ------------------------------------------------------------- */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '1rem',
          borderBottom: '2px solid var(--color-slate-200)',
          paddingBottom: '0.5rem',
          flexWrap: 'wrap',
          gap: '0.5rem',
        }}
      >
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <Button
            size="sm"
            variant={activeSubTab === 'map' ? 'primary' : 'outline'}
            onClick={() => setActiveSubTab('map')}
          >
            <Icon name="map-pin" size={14} />
            <span>Interactive Hotspots Map ({hotspots.length})</span>
          </Button>

          <Button
            size="sm"
            variant={activeSubTab === 'recurring' ? 'primary' : 'outline'}
            onClick={() => setActiveSubTab('recurring')}
          >
            <span>🔁 Chronic Recurring Problems ({recurringClusters.length})</span>
          </Button>

          <Button
            size="sm"
            variant={activeSubTab === 'wards' ? 'primary' : 'outline'}
            onClick={() => setActiveSubTab('wards')}
          >
            <span>🏙️ Ward Spatial Summaries ({wardsList.length})</span>
          </Button>
        </div>

        {activeSubTab === 'map' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--color-slate-600)' }}>Display Layers:</span>
            {['both', 'hotspots', 'recurring'].map((layerKey) => (
              <Button
                key={layerKey}
                size="sm"
                variant={activeLayer === layerKey ? 'primary' : 'ghost'}
                onClick={() => setActiveLayer(layerKey)}
                style={{ fontSize: '0.75rem', textTransform: 'capitalize', padding: '0.2rem 0.5rem' }}
              >
                {layerKey === 'both' ? 'Both Layers' : layerKey}
              </Button>
            ))}
          </div>
        )}
      </div>

      {/* -------------------------------------------------------------
          4. SUB-TAB 1: INTERACTIVE HOTSPOT MAP
          ------------------------------------------------------------- */}
      {activeSubTab === 'map' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 340px', gap: '1.25rem', alignItems: 'start' }}>
          {/* Leaflet Map */}
          <Card variant="bordered" style={{ padding: '0.75rem', backgroundColor: '#ffffff' }}>
            <HotspotMap
              hotspots={hotspots}
              recurringIssues={recurringClusters}
              activeView={activeLayer}
              onSelectHotspot={(h) => setInspectedHotspot(h)}
              onSelectRecurring={(rec) => setInspectedRecurring(rec)}
              height="540px"
            />
          </Card>

          {/* Side List: Detected Hotspots */}
          <Card variant="bordered" style={{ padding: '1rem', backgroundColor: '#ffffff', maxHeight: '560px', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <h3 style={{ fontSize: '0.95rem', fontWeight: 700, margin: 0, color: 'var(--color-slate-900)' }}>
                Detected Hotspots ({hotspots.length})
              </h3>
              <Badge variant="teal" size="sm">
                eps: {epsMeters}m
              </Badge>
            </div>

            {loading ? (
              <div style={{ display: 'flex', justifyContent: 'center', padding: '2rem' }}>
                <Spinner size="md" />
              </div>
            ) : hotspots.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '2rem 1rem', color: 'var(--color-slate-500)', fontSize: '0.85rem' }}>
                No geographic complaint clusters identified within current radius filters.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {hotspots.map((h) => (
                  <div
                    key={h.cluster_id}
                    style={{
                      border: '1px solid var(--color-slate-200)',
                      borderRadius: '6px',
                      padding: '0.75rem',
                      backgroundColor: '#f8fafc',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                      <span style={{ fontWeight: 700, fontSize: '0.85rem', color: 'var(--color-slate-900)' }}>
                        Cluster #{h.cluster_id}
                      </span>
                      <Badge variant={DENSITY_BADGES[h.density_level] || 'neutral'} size="sm">
                        {h.density_level}
                      </Badge>
                    </div>

                    <div style={{ fontSize: '0.78rem', color: 'var(--color-slate-600)', marginBottom: '6px' }}>
                      <strong>{h.primary_location_name}</strong>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--color-slate-500)', marginBottom: '8px' }}>
                      <span>Reports: <strong>{h.total_complaints}</strong></span>
                      <span style={{ color: '#b91c1c' }}>Unresolved: <strong>{h.unresolved_count}</strong></span>
                      <span>Avg Score: <strong>{h.avg_urgency_score}</strong></span>
                    </div>

                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setInspectedHotspot(h)}
                      style={{ width: '100%', fontSize: '0.75rem', padding: '0.3rem' }}
                    >
                      Inspect Cluster Details
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* -------------------------------------------------------------
          5. SUB-TAB 2: RECURRING CIVIC PROBLEMS
          ------------------------------------------------------------- */}
      {activeSubTab === 'recurring' && (
        <Card variant="bordered" style={{ padding: '1.25rem', backgroundColor: '#ffffff' }}>
          <div style={{ marginBottom: '1rem' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--color-slate-900)', margin: 0 }}>
              Chronic & Recurring Problem Locations
            </h3>
            <p style={{ color: 'var(--color-slate-500)', fontSize: '0.85rem', margin: '0.2rem 0 0 0' }}>
              Identifies locations where the same problem category repeatedly surfaces within 300 meters, indicating persistent infrastructure failure.
            </p>
          </div>

          {loading ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}>
              <Spinner size="lg" />
            </div>
          ) : recurringClusters.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--color-slate-500)' }}>
              No recurring complaint patterns detected under current parameters.
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1rem' }}>
              {recurringClusters.map((rec) => (
                <div
                  key={rec.id}
                  style={{
                    border: rec.is_chronic ? '2px solid #ef4444' : '1px solid var(--color-slate-200)',
                    borderRadius: '8px',
                    padding: '1rem',
                    backgroundColor: rec.is_chronic ? 'rgba(254, 242, 242, 0.5)' : '#ffffff',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ fontSize: '1.2rem' }}>{CATEGORY_ICONS[rec.category] || '📌'}</span>
                      <span style={{ fontWeight: 800, fontSize: '0.95rem', color: 'var(--color-slate-900)' }}>
                        {rec.category}
                      </span>
                    </div>
                    {rec.is_chronic && (
                      <Badge variant="danger" size="sm">
                        CHRONIC PERSISTENCE
                      </Badge>
                    )}
                  </div>

                  <div style={{ fontSize: '0.82rem', color: 'var(--color-slate-700)', marginBottom: '8px' }}>
                    <strong>Location:</strong> {rec.location_name}<br/>
                    <strong>Ward:</strong> {rec.ward_number ? `Ward ${rec.ward_number}` : 'Citywide'}
                  </div>

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: '0.5rem',
                      backgroundColor: '#ffffff',
                      border: '1px solid var(--color-slate-200)',
                      borderRadius: '6px',
                      padding: '0.5rem 0.75rem',
                      fontSize: '0.78rem',
                      marginBottom: '10px',
                    }}
                  >
                    <div>
                      <span style={{ color: 'var(--color-slate-500)' }}>Repetitions:</span><br/>
                      <strong style={{ fontSize: '0.95rem' }}>🔁 {rec.recurrence_count} times</strong>
                    </div>
                    <div>
                      <span style={{ color: 'var(--color-slate-500)' }}>Unresolved:</span><br/>
                      <strong style={{ fontSize: '0.95rem', color: '#b91c1c' }}>{rec.unresolved_count} active</strong>
                    </div>
                    <div>
                      <span style={{ color: 'var(--color-slate-500)' }}>First Reported:</span><br/>
                      <span>{new Date(rec.first_reported_at).toLocaleDateString()}</span>
                    </div>
                    <div>
                      <span style={{ color: 'var(--color-slate-500)' }}>Span:</span><br/>
                      <span>{rec.timespan_days} days</span>
                    </div>
                  </div>

                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setInspectedRecurring(rec)}
                    style={{ width: '100%', fontSize: '0.8rem' }}
                  >
                    View Recurrence Breakdown
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* -------------------------------------------------------------
          6. SUB-TAB 3: WARD-LEVEL HOTSPOT SUMMARIES
          ------------------------------------------------------------- */}
      {activeSubTab === 'wards' && (
        <Card variant="bordered" style={{ padding: '1.25rem', backgroundColor: '#ffffff' }}>
          <div style={{ marginBottom: '1rem' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--color-slate-900)', margin: 0 }}>
              Bhopal Ward-Level Spatial Intelligence Summaries
            </h3>
            <p style={{ color: 'var(--color-slate-500)', fontSize: '0.85rem', margin: '0.2rem 0 0 0' }}>
              Comparative breakdown of complaints, active hotspot clusters, and recurring problems across municipal wards.
            </p>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table className="cp-table" style={{ width: '100%', fontSize: '0.85rem' }}>
              <thead>
                <tr>
                  <th>Ward</th>
                  <th>Total Reports</th>
                  <th>Active Hotspots</th>
                  <th>Recurring Issues</th>
                  <th>Unresolved Backlog</th>
                  <th>Density Severity</th>
                  <th>Dominant Domain</th>
                </tr>
              </thead>
              <tbody>
                {wardsList.map((w) => (
                  <tr key={w.ward_number}>
                    <td style={{ fontWeight: 700, color: 'var(--color-slate-900)' }}>
                      {w.ward_name}
                    </td>
                    <td>{w.total_complaints}</td>
                    <td>
                      {w.hotspots_count > 0 ? (
                        <Badge variant="teal" size="sm">
                          📍 {w.hotspots_count} clusters
                        </Badge>
                      ) : (
                        <span style={{ color: 'var(--color-slate-400)' }}>0</span>
                      )}
                    </td>
                    <td>
                      {w.recurring_issues_count > 0 ? (
                        <Badge variant="warning" size="sm">
                          🔁 {w.recurring_issues_count} recurring
                        </Badge>
                      ) : (
                        <span style={{ color: 'var(--color-slate-400)' }}>0</span>
                      )}
                    </td>
                    <td style={{ color: w.unresolved_count > 0 ? '#b91c1c' : '#047857', fontWeight: 700 }}>
                      {w.unresolved_count}
                    </td>
                    <td>
                      <Badge variant={DENSITY_BADGES[w.highest_density] || 'neutral'} size="sm">
                        {w.highest_density}
                      </Badge>
                    </td>
                    <td style={{ fontWeight: 600 }}>
                      {CATEGORY_ICONS[w.dominant_category] || ''} {w.dominant_category}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* -------------------------------------------------------------
          7. DRILLDOWN MODAL: HOTSPOT CLUSTER DETAILS
          ------------------------------------------------------------- */}
      {inspectedHotspot && (
        <Modal
          isOpen={Boolean(inspectedHotspot)}
          onClose={() => setInspectedHotspot(null)}
          title={`Hotspot Cluster #${inspectedHotspot.cluster_id} Details`}
        >
          <div style={{ padding: '0.5rem 0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <div>
                <span style={{ fontSize: '0.85rem', color: 'var(--color-slate-500)' }}>Primary Location:</span>
                <div style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--color-slate-900)' }}>
                  {inspectedHotspot.primary_location_name}
                </div>
              </div>
              <Badge variant={DENSITY_BADGES[inspectedHotspot.density_level] || 'neutral'}>
                {inspectedHotspot.density_level} DENSITY
              </Badge>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
                gap: '0.75rem',
                backgroundColor: 'var(--color-slate-50)',
                border: '1px solid var(--color-slate-200)',
                borderRadius: '6px',
                padding: '0.75rem',
                fontSize: '0.8rem',
                marginBottom: '1.25rem',
              }}
            >
              <div>
                <span style={{ color: 'var(--color-slate-500)' }}>Total Reports</span><br/>
                <strong style={{ fontSize: '1.1rem' }}>{inspectedHotspot.total_complaints}</strong>
              </div>
              <div>
                <span style={{ color: 'var(--color-slate-500)' }}>Unresolved</span><br/>
                <strong style={{ fontSize: '1.1rem', color: '#b91c1c' }}>{inspectedHotspot.unresolved_count}</strong>
              </div>
              <div>
                <span style={{ color: 'var(--color-slate-500)' }}>Cluster Radius</span><br/>
                <strong style={{ fontSize: '1.1rem' }}>{inspectedHotspot.radius_meters}m</strong>
              </div>
              <div>
                <span style={{ color: 'var(--color-slate-500)' }}>Avg Urgency Score</span><br/>
                <strong style={{ fontSize: '1.1rem' }}>{inspectedHotspot.avg_urgency_score} / 100</strong>
              </div>
            </div>

            <h4 style={{ fontSize: '0.9rem', fontWeight: 700, marginBottom: '0.5rem' }}>
              Complaints in this Spatial Cluster ({inspectedHotspot.complaints.length})
            </h4>

            <div style={{ maxHeight: '280px', overflowY: 'auto', border: '1px solid var(--color-slate-200)', borderRadius: '6px' }}>
              <table className="cp-table" style={{ width: '100%', fontSize: '0.78rem' }}>
                <thead>
                  <tr>
                    <th>Ref ID</th>
                    <th>Category</th>
                    <th>Title</th>
                    <th>Status</th>
                    <th>Priority</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {inspectedHotspot.complaints.map((c) => (
                    <tr key={c.id}>
                      <td style={{ fontWeight: 700 }}>{c.complaint_id}</td>
                      <td>{c.category}</td>
                      <td style={{ maxWidth: '180px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {c.title}
                      </td>
                      <td>
                        <Badge
                          variant={
                            c.status === 'RESOLVED'
                              ? 'success'
                              : c.status === 'IN_PROGRESS'
                              ? 'teal'
                              : 'warning'
                          }
                          size="sm"
                        >
                          {c.status}
                        </Badge>
                      </td>
                      <td>
                        <Badge
                          variant={
                            c.priority === 'CRITICAL'
                              ? 'danger'
                              : c.priority === 'HIGH'
                              ? 'warning'
                              : 'neutral'
                          }
                          size="sm"
                        >
                          {c.priority}
                        </Badge>
                      </td>
                      <td>{new Date(c.created_at).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={{ marginTop: '1rem', display: 'flex', justifyContent: 'flex-end' }}>
              <Button size="sm" variant="primary" onClick={() => setInspectedHotspot(null)}>
                Close
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* -------------------------------------------------------------
          8. DRILLDOWN MODAL: RECURRING ISSUE HISTORY
          ------------------------------------------------------------- */}
      {inspectedRecurring && (
        <Modal
          isOpen={Boolean(inspectedRecurring)}
          onClose={() => setInspectedRecurring(null)}
          title={`Recurring Issue: ${inspectedRecurring.category}`}
        >
          <div style={{ padding: '0.5rem 0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <div>
                <span style={{ fontSize: '0.85rem', color: 'var(--color-slate-500)' }}>Location:</span>
                <div style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--color-slate-900)' }}>
                  {inspectedRecurring.location_name}
                </div>
              </div>
              {inspectedRecurring.is_chronic && (
                <Badge variant="danger">CHRONIC PROBLEM</Badge>
              )}
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
                gap: '0.75rem',
                backgroundColor: 'var(--color-slate-50)',
                border: '1px solid var(--color-slate-200)',
                borderRadius: '6px',
                padding: '0.75rem',
                fontSize: '0.8rem',
                marginBottom: '1.25rem',
              }}
            >
              <div>
                <span style={{ color: 'var(--color-slate-500)' }}>Recurrences</span><br/>
                <strong style={{ fontSize: '1.1rem' }}>{inspectedRecurring.recurrence_count} times</strong>
              </div>
              <div>
                <span style={{ color: 'var(--color-slate-500)' }}>Unresolved</span><br/>
                <strong style={{ fontSize: '1.1rem', color: '#b91c1c' }}>{inspectedRecurring.unresolved_count}</strong>
              </div>
              <div>
                <span style={{ color: 'var(--color-slate-500)' }}>Timespan</span><br/>
                <strong style={{ fontSize: '1.1rem' }}>{inspectedRecurring.timespan_days} days</strong>
              </div>
              <div>
                <span style={{ color: 'var(--color-slate-500)' }}>Ward</span><br/>
                <strong style={{ fontSize: '1.1rem' }}>{inspectedRecurring.ward_number ? `Ward ${inspectedRecurring.ward_number}` : 'N/A'}</strong>
              </div>
            </div>

            <h4 style={{ fontSize: '0.9rem', fontWeight: 700, marginBottom: '0.5rem' }}>
              Historical Submissions at this Spot ({inspectedRecurring.complaints.length})
            </h4>

            <div style={{ maxHeight: '280px', overflowY: 'auto', border: '1px solid var(--color-slate-200)', borderRadius: '6px' }}>
              <table className="cp-table" style={{ width: '100%', fontSize: '0.78rem' }}>
                <thead>
                  <tr>
                    <th>Ref ID</th>
                    <th>Title</th>
                    <th>Status</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {inspectedRecurring.complaints.map((c) => (
                    <tr key={c.id}>
                      <td style={{ fontWeight: 700 }}>{c.complaint_id}</td>
                      <td>{c.title}</td>
                      <td>
                        <Badge
                          variant={c.status === 'RESOLVED' ? 'success' : 'warning'}
                          size="sm"
                        >
                          {c.status}
                        </Badge>
                      </td>
                      <td>{new Date(c.created_at).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={{ marginTop: '1rem', display: 'flex', justifyContent: 'flex-end' }}>
              <Button size="sm" variant="primary" onClick={() => setInspectedRecurring(null)}>
                Close
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

export default GeographicIntelligenceSection;
