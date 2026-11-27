/**
 * CivicPulse - Notifications & Timeline API Service.
 *
 * Communicates with FastAPI backend endpoints under /api/v1/notifications/
 * and /api/v1/complaints/{ref}/timeline.
 */

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1';

export const notificationService = {
  /**
   * Fetch in-app notifications for authenticated user.
   */
  async getNotifications(token, limit = 50) {
    const response = await fetch(`${API_BASE_URL}/notifications/?limit=${limit}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail || 'Failed to load notifications.');
    }
    return data;
  },

  /**
   * Fetch unread notification count.
   */
  async getUnreadCount(token) {
    const response = await fetch(`${API_BASE_URL}/notifications/unread-count`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail || 'Failed to load unread count.');
    }
    return data.unread_count || 0;
  },

  /**
   * Mark single notification as read.
   */
  async markAsRead(notificationId, token) {
    const response = await fetch(`${API_BASE_URL}/notifications/${notificationId}/read`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail || 'Failed to mark notification as read.');
    }
    return data;
  },

  /**
   * Mark all notifications as read.
   */
  async markAllAsRead(token) {
    const response = await fetch(`${API_BASE_URL}/notifications/mark-all-read`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail || 'Failed to mark all as read.');
    }
    return data;
  },

  /**
   * Fetch audit history timeline for a complaint.
   */
  async getTimeline(complaintRef, token) {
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
};

export default notificationService;
