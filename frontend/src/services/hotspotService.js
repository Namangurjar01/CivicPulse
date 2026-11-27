/**
 * CivicPulse - Geographic Hotspots & Recurring Issues API Client (Part 16).
 *
 * Communicates with /api/v1/hotspots endpoints for PostGIS spatial clustering,
 * density heatmap analysis, recurring issue detection, and ward summaries.
 */

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1';

export const hotspotService = {
  /**
   * Fetch geographic complaint clusters detected via PostGIS ST_ClusterDBSCAN.
   */
  async getHotspots(params = {}, token) {
    const query = new URLSearchParams();
    if (params.epsMeters) query.append('eps_meters', params.epsMeters);
    if (params.minPoints) query.append('min_points', params.minPoints);
    if (params.category && params.category !== 'ALL') query.append('category', params.category);
    if (params.ward && params.ward !== 'ALL') query.append('ward', params.ward);
    if (params.dateFrom) query.append('date_from', params.dateFrom);
    if (params.dateTo) query.append('date_to', params.dateTo);
    if (params.severity && params.severity !== 'ALL') query.append('severity', params.severity);

    const url = `${API_BASE_URL}/hotspots${query.toString() ? `?${query.toString()}` : ''}`;
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || 'Failed to fetch geographic hotspots.');
    }
    return data;
  },

  /**
   * Fetch recurring civic issue locations partitioned by problem category.
   */
  async getRecurringIssues(params = {}, token) {
    const query = new URLSearchParams();
    if (params.proximityMeters) query.append('proximity_meters', params.proximityMeters);
    if (params.minOccurrences) query.append('min_occurrences', params.minOccurrences);
    if (params.category && params.category !== 'ALL') query.append('category', params.category);
    if (params.ward && params.ward !== 'ALL') query.append('ward', params.ward);
    if (params.dateFrom) query.append('date_from', params.dateFrom);
    if (params.dateTo) query.append('date_to', params.dateTo);

    const url = `${API_BASE_URL}/hotspots/recurring${query.toString() ? `?${query.toString()}` : ''}`;
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || 'Failed to fetch recurring civic issues.');
    }
    return data;
  },

  /**
   * Fetch ward-level hotspot summaries and unresolved backlogs.
   */
  async getWardSummaries(params = {}, token) {
    const query = new URLSearchParams();
    if (params.dateFrom) query.append('date_from', params.dateFrom);
    if (params.dateTo) query.append('date_to', params.dateTo);

    const url = `${API_BASE_URL}/hotspots/wards${query.toString() ? `?${query.toString()}` : ''}`;
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || 'Failed to fetch ward hotspot summaries.');
    }
    return data;
  },

  /**
   * Fetch granular details of a specific hotspot cluster.
   */
  async getHotspotDetails(clusterId, params = {}, token) {
    const query = new URLSearchParams();
    if (params.epsMeters) query.append('eps_meters', params.epsMeters);
    if (params.minPoints) query.append('min_points', params.minPoints);

    const url = `${API_BASE_URL}/hotspots/${clusterId}${query.toString() ? `?${query.toString()}` : ''}`;
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || `Failed to fetch details for hotspot cluster #${clusterId}.`);
    }
    return data;
  },
};

export default hotspotService;
