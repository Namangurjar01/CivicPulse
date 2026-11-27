/**
 * CivicPulse - Officer API Service.
 *
 * Communicates with FastAPI backend endpoints under /api/v1/officer/.
 */

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1';

export const officerService = {
  /**
   * Fetch aggregated officer dashboard metrics and recent assigned complaints.
   */
  async getOverview(token) {
    const response = await fetch(`${API_BASE_URL}/officer/overview`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail || 'Failed to load officer dashboard overview.');
    }
    return data;
  },

  /**
   * Search, filter, sort, and paginate complaints assigned to the officer.
   */
  async getComplaints(params = {}, token) {
    const query = new URLSearchParams();
    if (params.search) query.append('search', params.search);
    if (params.category && params.category !== 'ALL') query.append('category', params.category);
    if (params.status && params.status !== 'ALL') query.append('status', params.status);
    if (params.sort) query.append('sort', params.sort);
    if (params.page) query.append('page', params.page);
    if (params.pageSize) query.append('page_size', params.pageSize);
    if (params.startDate) query.append('start_date', params.startDate);
    if (params.endDate) query.append('end_date', params.endDate);
    if (params.priority && params.priority !== 'ALL') query.append('priority', params.priority);
    if (params.duplicateStatus && params.duplicateStatus !== 'ALL') query.append('duplicate_status', params.duplicateStatus);

    const url = `${API_BASE_URL}/officer/complaints${query.toString() ? `?${query.toString()}` : ''}`;
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail || 'Failed to load assigned complaints queue.');
    }
    return data;
  },

  /**
   * Get single complaint detail with assignment validation.
   */
  async getComplaintDetail(complaintRef, token) {
    const response = await fetch(`${API_BASE_URL}/officer/complaints/${complaintRef}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail || 'Failed to load complaint details.');
    }
    return data;
  },

  /**
   * Update complaint status with officer remarks and technical resolution notes.
   */
  async updateStatus(complaintRef, payload, token) {
    const response = await fetch(`${API_BASE_URL}/officer/complaints/${complaintRef}/status`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data = await response.json();
    if (!response.ok) {
      const msg = data.detail
        ? Array.isArray(data.detail)
          ? data.detail.map((d) => d.msg || d).join(', ')
          : data.detail
        : 'Failed to update complaint status.';
      throw new Error(msg);
    }
    return data;
  },

  /**
   * Fetch complaint lifecycle timeline audit trail.
   */
  async getComplaintTimeline(complaintRef, token) {
    const response = await fetch(`${API_BASE_URL}/complaints/${complaintRef}/timeline`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail || 'Failed to load complaint timeline.');
    }
    return data;
  },

  /**
   * List active field officers for assignment dropdowns.
   */
  async getOfficers(token) {
    const response = await fetch(`${API_BASE_URL}/officer/officers`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail || 'Failed to list officers.');
    }
    return data;
  },
};

export default officerService;
