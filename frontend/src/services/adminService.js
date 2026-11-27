/**
 * CivicPulse - Administrator API Service.
 *
 * Communicates with FastAPI backend endpoints under /api/v1/admin/.
 */

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1';

export const adminService = {
  /**
   * Fetch citywide dashboard overview (real PostgreSQL stats, performance metrics, and recent complaints).
   */
  async getOverview(token) {
    const response = await fetch(`${API_BASE_URL}/admin/overview`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail || 'Failed to load administrator overview.');
    }
    return data;
  },

  /**
   * Fetch detailed citywide performance metrics (resolution rates, distributions, workloads).
   */
  async getPerformance(token) {
    const response = await fetch(`${API_BASE_URL}/admin/performance`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail || 'Failed to load performance metrics.');
    }
    return data;
  },

  /**
   * Query, search, filter, and paginate citywide complaints queue.
   */
  async getComplaints(params = {}, token) {
    const query = new URLSearchParams();
    if (params.search) query.append('search', params.search);
    if (params.category && params.category !== 'ALL') query.append('category', params.category);
    if (params.status && params.status !== 'ALL') query.append('status', params.status);
    if (params.ward && params.ward !== 'ALL') query.append('ward', params.ward);
    if (params.sort) query.append('sort', params.sort);
    if (params.page) query.append('page', params.page);
    if (params.pageSize) query.append('page_size', params.pageSize);
    if (params.startDate) query.append('start_date', params.startDate);
    if (params.endDate) query.append('end_date', params.endDate);
    if (params.priority && params.priority !== 'ALL') query.append('priority', params.priority);
    if (params.duplicateStatus && params.duplicateStatus !== 'ALL') query.append('duplicate_status', params.duplicateStatus);

    const url = `${API_BASE_URL}/admin/complaints${query.toString() ? `?${query.toString()}` : ''}`;
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail || 'Failed to load citywide complaints.');
    }
    return data;
  },

  /**
   * Get single complaint detail.
   */
  async getComplaintDetail(complaintRef, token) {
    const response = await fetch(`${API_BASE_URL}/admin/complaints/${complaintRef}`, {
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
   * Assign or reassign a complaint to a field officer.
   */
  async assignComplaint(complaintRef, payload, token) {
    const response = await fetch(`${API_BASE_URL}/admin/complaints/${complaintRef}/assign`, {
      method: 'POST',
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
        : 'Failed to assign complaint.';
      throw new Error(msg);
    }
    return data;
  },

  /**
   * Query, search, filter, and paginate platform users.
   */
  async getUsers(params = {}, token) {
    const query = new URLSearchParams();
    if (params.search) query.append('search', params.search);
    if (params.role && params.role !== 'ALL') query.append('role', params.role);
    if (params.status && params.status !== 'ALL') query.append('status', params.status);
    if (params.page) query.append('page', params.page);
    if (params.pageSize) query.append('page_size', params.pageSize);

    const url = `${API_BASE_URL}/admin/users${query.toString() ? `?${query.toString()}` : ''}`;
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail || 'Failed to load user directory.');
    }
    return data;
  },

  /**
   * Create a new municipal field officer account.
   */
  async createOfficer(payload, token) {
    const response = await fetch(`${API_BASE_URL}/admin/officers`, {
      method: 'POST',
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
        : 'Failed to create officer account.';
      throw new Error(msg);
    }
    return data;
  },

  /**
   * Update officer department, ward, or contact details.
   */
  async updateOfficer(userId, payload, token) {
    const response = await fetch(`${API_BASE_URL}/admin/users/${userId}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail || 'Failed to update user profile.');
    }
    return data;
  },

  /**
   * Toggle user account active status.
   */
  async toggleUserStatus(userId, isActive, token) {
    const response = await fetch(`${API_BASE_URL}/admin/users/${userId}/status`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ is_active: isActive }),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail || 'Failed to update user status.');
    }
    return data;
  },

  /**
   * List active officers for assignment selection.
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

export default adminService;
