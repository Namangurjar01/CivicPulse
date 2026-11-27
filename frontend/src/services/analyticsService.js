/**
 * CivicPulse - Analytics API Service.
 *
 * Communicates with FastAPI backend endpoints under /api/v1/analytics/.
 */

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1';

export const analyticsService = {
  /**
   * Fetch comprehensive analytics dashboard metrics with multi-dimensional filters.
   *
   * @param {Object} params - { start_date, end_date, category, ward, status, priority, interval }
   * @param {string} token - JWT Admin bearer token
   */
  async getDashboard(params = {}, token) {
    const query = new URLSearchParams();
    if (params.startDate) query.append('start_date', params.startDate);
    if (params.endDate) query.append('end_date', params.endDate);
    if (params.category && params.category !== 'ALL') query.append('category', params.category);
    if (params.ward && params.ward !== 'ALL') query.append('ward', params.ward);
    if (params.status && params.status !== 'ALL') query.append('status', params.status);
    if (params.priority && params.priority !== 'ALL') query.append('priority', params.priority);
    if (params.interval) query.append('interval', params.interval);

    const url = `${API_BASE_URL}/analytics/dashboard${query.toString() ? `?${query.toString()}` : ''}`;
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail || 'Failed to load municipal analytics intelligence.');
    }
    return data;
  },

  /**
   * Fetch executive KPI metrics only.
   */
  async getKPIs(params = {}, token) {
    const query = new URLSearchParams();
    if (params.category && params.category !== 'ALL') query.append('category', params.category);
    if (params.ward && params.ward !== 'ALL') query.append('ward', params.ward);

    const url = `${API_BASE_URL}/analytics/kpis${query.toString() ? `?${query.toString()}` : ''}`;
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail || 'Failed to load executive KPIs.');
    }
    return data;
  },

  /**
   * Fetch timeline trends with specified interval (daily, weekly, monthly).
   */
  async getTrends(interval = 'daily', token) {
    const response = await fetch(`${API_BASE_URL}/analytics/trends?interval=${interval}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail || 'Failed to load grievance timeline trends.');
    }
    return data;
  },

  /**
   * Fetch field officer performance benchmarks.
   */
  async getOfficerPerformance(token) {
    const response = await fetch(`${API_BASE_URL}/analytics/officers`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail || 'Failed to load officer performance benchmarks.');
    }
    return data;
  },
};

export default analyticsService;
