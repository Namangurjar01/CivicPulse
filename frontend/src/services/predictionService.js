/**
 * CivicPulse - Machine Learning & Predictive Intelligence Client Service (Part 17).
 *
 * Communicates with /api/v1/predictions endpoints:
 * - Complaint volume forecasting (Ridge Regression)
 * - Free-text category classification (TF-IDF NLP)
 * - Expected resolution duration estimation (Regression)
 * - Ward recurring issue risk scoring
 */

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1';

export const predictionService = {
  /**
   * Fetch consolidated predictive intelligence dashboard.
   */
  async getDashboard(horizonDays = 14, token) {
    const res = await fetch(`${API_BASE_URL}/predictions/dashboard?horizon_days=${horizonDays}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || 'Failed to fetch predictive intelligence dashboard.');
    }
    return data;
  },

  /**
   * Fetch complaint volume time-series forecast.
   */
  async getVolumeForecast(horizonDays = 14, token) {
    const res = await fetch(`${API_BASE_URL}/predictions/forecast?horizon_days=${horizonDays}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || 'Failed to fetch volume forecast.');
    }
    return data;
  },

  /**
   * Predict likely complaint category from title and description.
   */
  async predictCategory(title, description, token) {
    const res = await fetch(`${API_BASE_URL}/predictions/predict-category`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ title, description }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || 'Failed to predict category.');
    }
    return data;
  },

  /**
   * Estimate expected resolution time from category, ward, and urgency features.
   */
  async predictResolutionTime(features, token) {
    const res = await fetch(`${API_BASE_URL}/predictions/predict-resolution-time`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(features),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || 'Failed to estimate resolution time.');
    }
    return data;
  },

  /**
   * Fetch ward-level recurring issue risk scores.
   */
  async getRecurringRisk(token) {
    const res = await fetch(`${API_BASE_URL}/predictions/recurring-risk`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || 'Failed to fetch recurring risk ranking.');
    }
    return data;
  },
};

export default predictionService;
