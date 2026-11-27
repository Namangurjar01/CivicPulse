/**
 * CivicPulse - Citizen API Service.
 *
 * Communicates with FastAPI backend endpoints under /api/v1/citizen/.
 */

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1';

export const citizenService = {
  /**
   * Fetch aggregated citizen dashboard overview (profile + real stats + complaints).
   */
  async getOverview(token) {
    const response = await fetch(`${API_BASE_URL}/citizen/overview`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail || 'Failed to load citizen overview.');
    }
    return data;
  },

  /**
   * Fetch citizen complaint statistics.
   */
  async getStats(token) {
    const response = await fetch(`${API_BASE_URL}/citizen/stats`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail || 'Failed to load complaint metrics.');
    }
    return data;
  },

  /**
   * List all complaints submitted by the citizen.
   */
  async getComplaints(token) {
    const response = await fetch(`${API_BASE_URL}/citizen/complaints`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail || 'Failed to load citizen complaints.');
    }
    return data;
  },

  /**
   * Fetch single complaint details by ID.
   */
  async getComplaintDetail(complaintId, token) {
    const response = await fetch(`${API_BASE_URL}/citizen/complaints/${complaintId}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail || 'Complaint not found.');
    }
    return data;
  },

  /**
   * Fetch citizen profile details.
   */
  async getProfile(token) {
    const response = await fetch(`${API_BASE_URL}/citizen/profile`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail || 'Failed to load profile details.');
    }
    return data;
  },

  /**
   * Update citizen profile (name, phone, ward).
   */
  async updateProfile(profileData, token) {
    const response = await fetch(`${API_BASE_URL}/citizen/profile`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(profileData),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail || 'Failed to update profile.');
    }
    return data;
  },

  /**
   * Change citizen password securely.
   */
  async changePassword(passwords, token) {
    const response = await fetch(`${API_BASE_URL}/citizen/change-password`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(passwords),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail || 'Failed to change password.');
    }
    return data;
  },
};

export default citizenService;
