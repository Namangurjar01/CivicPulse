/**
 * CivicPulse - Spatial & Map API Service.
 *
 * Communicates with FastAPI backend endpoints under /api/v1/spatial/.
 */

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1';

export const spatialService = {
  /**
   * Fetch complaint map markers using PostGIS bounding-box envelope and filters.
   */
  async getSpatialComplaints(params = {}, token) {
    const query = new URLSearchParams();
    if (params.minLat !== undefined && params.minLat !== null) query.append('min_lat', params.minLat);
    if (params.maxLat !== undefined && params.maxLat !== null) query.append('max_lat', params.maxLat);
    if (params.minLon !== undefined && params.minLon !== null) query.append('min_lon', params.minLon);
    if (params.maxLon !== undefined && params.maxLon !== null) query.append('max_lon', params.maxLon);
    if (params.category && params.category !== 'ALL') query.append('category', params.category);
    if (params.status && params.status !== 'ALL') query.append('status', params.status);
    if (params.ward && params.ward !== 'ALL') query.append('ward', params.ward);
    if (params.assignedOnly) query.append('assigned_only', 'true');

    const url = `${API_BASE_URL}/spatial/complaints${query.toString() ? `?${query.toString()}` : ''}`;
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail || 'Failed to retrieve spatial grievance data.');
    }
    return data;
  },
};

export default spatialService;
