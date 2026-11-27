/**
 * CivicPulse - Complaint Reporting and Inspection API Service.
 *
 * Communicates with FastAPI backend endpoints under /api/v1/complaints/.
 */

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1';

export const complaintService = {
  /**
   * Fetch standardized problem categories.
   */
  async getCategories() {
    const response = await fetch(`${API_BASE_URL}/complaints/categories`, {
      method: 'GET',
    });
    if (!response.ok) {
      throw new Error('Failed to load problem categories.');
    }
    return response.json();
  },

  /**
   * Submit a new grievance with optional photo evidence.
   *
   * @param {FormData} formData - Multipart form containing title, description, category, location, lat, lng, image
   * @param {string} token - JWT Bearer token
   */
  async submitComplaint(formData, token) {
    const response = await fetch(`${API_BASE_URL}/complaints/`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        // Note: Do NOT set Content-Type header when sending FormData; browser sets multipart/form-data with boundary automatically
      },
      body: formData,
    });

    const data = await response.json();
    if (!response.ok) {
      const errorMsg =
        typeof data.detail === 'string'
          ? data.detail
          : Array.isArray(data.detail)
          ? data.detail.map((d) => d.msg || d).join(', ')
          : 'Failed to submit complaint. Please check your inputs.';
      throw new Error(errorMsg);
    }
    return data;
  },

  /**
   * Fetch details for a specific complaint by reference ID.
   */
  async getComplaintByRef(refId, token) {
    const response = await fetch(`${API_BASE_URL}/complaints/${refId}`, {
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
   * Probe for potential duplicate grievances before submission.
   */
  async checkDuplicates(params, token) {
    const response = await fetch(`${API_BASE_URL}/complaints/check-duplicates`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(params),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail || 'Failed to check for duplicate issues.');
    }
    return data;
  },

  /**
   * Fetch suspected or confirmed duplicates related to a complaint.
   */
  async getComplaintDuplicates(refId, token) {
    const response = await fetch(`${API_BASE_URL}/complaints/${refId}/duplicates`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail || 'Failed to load duplicate details.');
    }
    return data;
  },

  /**
   * Fetch algorithmic urgency scoring breakdown telemetry.
   */
  async getComplaintUrgency(refId, token) {
    const response = await fetch(`${API_BASE_URL}/complaints/${refId}/urgency`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail || 'Failed to load urgency telemetry.');
    }
    return data;
  },

  /**
   * Administrative action: Confirm duplicate relationship.
   */
  async confirmDuplicate(refId, targetRef, remarks, token) {
    const response = await fetch(`${API_BASE_URL}/admin/complaints/${refId}/confirm-duplicate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        target_complaint_ref: targetRef,
        remarks: remarks || null,
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail || 'Failed to confirm duplicate.');
    }
    return data;
  },

  /**
   * Administrative action: Dismiss suspected duplicate status.
   */
  async dismissDuplicate(refId, remarks, token) {
    const response = await fetch(`${API_BASE_URL}/admin/complaints/${refId}/dismiss-duplicate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        remarks: remarks || null,
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail || 'Failed to dismiss duplicate.');
    }
    return data;
  },
};

export default complaintService;
