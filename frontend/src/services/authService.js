/**
 * CivicPulse - Authentication and User API Service.
 *
 * Communicates with FastAPI backend endpoints under /api/v1/auth/.
 */

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1';

export const authService = {
  /**
   * Register a new citizen or officer account.
   */
  async register(userData) {
    const response = await fetch(`${API_BASE_URL}/auth/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(userData),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail || 'Registration failed. Please check your details.');
    }
    return data;
  },

  /**
   * Authenticate user credentials and retrieve a signed JWT token.
   */
  async login(credentials) {
    const response = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(credentials),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail || 'Login failed. Invalid email or password.');
    }
    return data;
  },

  /**
   * Fetch current authenticated user profile using Bearer token.
   */
  async getCurrentUser(token) {
    const response = await fetch(`${API_BASE_URL}/auth/me`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail || 'Session expired or invalid.');
    }
    return data;
  },

  /**
   * Logout session (confirms server-side and discards client token).
   */
  async logout(token) {
    if (!token) return;
    try {
      await fetch(`${API_BASE_URL}/auth/logout`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
    } catch (e) {
      // Non-blocking catch for stateless JWT logout
      console.warn('Backend logout notification skipped:', e);
    }
  },

  /**
   * Test role-protected endpoint access.
   */
  async testRoleAccess(roleEndpoint, token) {
    const response = await fetch(`${API_BASE_URL}/auth/${roleEndpoint}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail || `Access denied to ${roleEndpoint}`);
    }
    return data;
  },
};

export default authService;
