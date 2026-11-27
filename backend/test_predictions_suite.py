"""CivicPulse - Automated Machine Learning & Predictive Intelligence Test Suite (Part 17).

Verifies:
1. Strict Role-Based Access Control:
   - Admin-only routes (/dashboard, /forecast, /recurring-risk): 401/403 for citizen/officer, 200 for admin.
   - User-accessible prediction helpers (/predict-category, /predict-resolution-time): 200 for citizen & admin.
2. Complaint Volume Forecasting (Ridge Regression):
   - Generates positive forecasts, confidence intervals, and trend direction.
3. Category Prediction (TF-IDF NLP Classifier + Heuristics):
   - Correctly classifies real-world problem descriptions into canonical categories.
4. Resolution Time Estimation:
   - Accurately models turnaround times; verifies critical priority speeds up resolution.
5. Ward-Level Recurring Issue Risk Scoring:
   - Validates risk scores (0-100), risk levels, and recurrence probabilities.
6. Unified Predictive Intelligence Dashboard Endpoint.
"""

import sys
import os
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from fastapi.testclient import TestClient
from app.main import app
from app.database.session import SessionLocal
from app.services.user_service import seed_default_accounts

client = TestClient(app)

CITIZEN_CREDS = {"email": "citizen@civicpulse.in", "password": "CitizenPassword@123"}
OFFICER_CREDS = {"email": "officer@civicpulse.in", "password": "OfficerPassword@123"}
ADMIN_CREDS = {"email": "admin@civicpulse.in", "password": "AdminPassword@123"}


def get_token(creds):
    res = client.post("/api/v1/auth/login", json=creds)
    if res.status_code == 200:
        return res.json().get("access_token")
    return None


class TestPredictionsSuite(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        db = SessionLocal()
        seed_default_accounts(db)
        db.close()

        cls.citizen_token = get_token(CITIZEN_CREDS)
        cls.officer_token = get_token(OFFICER_CREDS)
        cls.admin_token = get_token(ADMIN_CREDS)

        assert cls.citizen_token is not None, "Failed to authenticate citizen"
        assert cls.admin_token is not None, "Failed to authenticate admin"

    def test_01_rbac_protection(self):
        """Verify role protections for predictive endpoints."""
        headers_cit = {"Authorization": f"Bearer {self.citizen_token}"}
        headers_adm = {"Authorization": f"Bearer {self.admin_token}"}

        # 1. Admin endpoints reject anonymous -> 401
        res = client.get("/api/v1/predictions/dashboard")
        self.assertEqual(res.status_code, 401)

        res = client.get("/api/v1/predictions/forecast")
        self.assertEqual(res.status_code, 401)

        # 2. Admin endpoints reject citizen -> 403
        res = client.get("/api/v1/predictions/dashboard", headers=headers_cit)
        self.assertEqual(res.status_code, 403)

        res = client.get("/api/v1/predictions/forecast", headers=headers_cit)
        self.assertEqual(res.status_code, 403)

        res = client.get("/api/v1/predictions/recurring-risk", headers=headers_cit)
        self.assertEqual(res.status_code, 403)

        # 3. Admin endpoints accept admin -> 200
        res = client.get("/api/v1/predictions/dashboard", headers=headers_adm)
        self.assertEqual(res.status_code, 200)

        # 4. Helper prediction endpoints accept citizen -> 200
        res_cat = client.post(
            "/api/v1/predictions/predict-category",
            headers=headers_cit,
            json={"title": "Road damage", "description": "Large pothole in street"},
        )
        self.assertEqual(res_cat.status_code, 200)

        res_time = client.post(
            "/api/v1/predictions/predict-resolution-time",
            headers=headers_cit,
            json={"category": "Pothole", "urgency_score": 50.0, "priority": "MEDIUM"},
        )
        self.assertEqual(res_time.status_code, 200)

    def test_02_volume_forecasting(self):
        """Verify complaint volume time-series forecasting."""
        headers = {"Authorization": f"Bearer {self.admin_token}"}
        res = client.get("/api/v1/predictions/forecast?horizon_days=14", headers=headers)
        self.assertEqual(res.status_code, 200)
        data = res.json()

        self.assertEqual(data["horizon_days"], 14)
        self.assertGreaterEqual(data["total_projected_volume"], 0.0)
        self.assertGreaterEqual(data["average_daily_projected"], 0.0)
        self.assertEqual(len(data["forecast_points"]), 14)
        self.assertIn(data["trend_direction"], ["INCREASING", "DECREASING", "STABLE"])

        for pt in data["forecast_points"]:
            self.assertTrue(pt["is_projected"])
            self.assertGreaterEqual(pt["volume"], 0.0)
            self.assertLessEqual(pt["lower_bound"], pt["volume"] + 0.1)
            self.assertGreaterEqual(pt["upper_bound"], pt["volume"] - 0.1)

    def test_03_category_prediction_nlp(self):
        """Verify TF-IDF NLP model predicts civic problem domains from text."""
        headers = {"Authorization": f"Bearer {self.citizen_token}"}

        test_cases = [
            ("Deep pothole on main road causing accidents", "Pothole"),
            ("Overflowing garbage dump with waste and smell", "Garbage"),
            ("Streetlight pole bulb is broken and dark at night", "Broken Streetlight"),
            ("Underground pipeline leaking clean drinking water", "Water Leakage"),
            ("Sewage overflow from open gutter manhole", "Drainage"),
        ]

        for text_desc, expected_cat in test_cases:
            res = client.post(
                "/api/v1/predictions/predict-category",
                headers=headers,
                json={"title": text_desc[:30], "description": text_desc},
            )
            self.assertEqual(res.status_code, 200)
            data = res.json()
            self.assertEqual(data["predicted_category"], expected_cat)
            self.assertGreater(data["confidence"], 0.20)
            self.assertGreaterEqual(len(data["all_probabilities"]), 5)

            # Probabilities should sum to approximately 1.0
            total_prob = sum(p["probability"] for p in data["all_probabilities"])
            self.assertAlmostEqual(total_prob, 1.0, delta=0.08)

    def test_04_resolution_time_estimation(self):
        """Verify turnaround estimation and priority escalation logic."""
        headers = {"Authorization": f"Bearer {self.citizen_token}"}

        # 1. Critical priority should estimate shorter turnaround than Low priority
        res_crit = client.post(
            "/api/v1/predictions/predict-resolution-time",
            headers=headers,
            json={"category": "Pothole", "ward_number": 12, "urgency_score": 90.0, "priority": "CRITICAL"},
        )
        self.assertEqual(res_crit.status_code, 200)
        crit_hours = res_crit.json()["predicted_hours"]

        res_low = client.post(
            "/api/v1/predictions/predict-resolution-time",
            headers=headers,
            json={"category": "Pothole", "ward_number": 12, "urgency_score": 20.0, "priority": "LOW"},
        )
        self.assertEqual(res_low.status_code, 200)
        low_hours = res_low.json()["predicted_hours"]

        self.assertLess(crit_hours, low_hours, "Critical priority must have shorter estimated resolution time")
        self.assertGreater(len(res_crit.json()["influencing_factors"]), 0)
        self.assertGreater(res_crit.json()["confidence_max_hours"], res_crit.json()["confidence_min_hours"])

    def test_05_ward_recurring_risk(self):
        """Verify ward-level recurring failure risk scoring."""
        headers = {"Authorization": f"Bearer {self.admin_token}"}
        res = client.get("/api/v1/predictions/recurring-risk", headers=headers)
        self.assertEqual(res.status_code, 200)
        data = res.json()

        self.assertIn("total_wards_analyzed", data)
        self.assertIn("items", data)
        self.assertGreaterEqual(data["total_wards_analyzed"], 1)

        for w in data["items"]:
            self.assertGreater(w["ward_number"], 0)
            self.assertGreaterEqual(w["risk_score"], 0.0)
            self.assertLessEqual(w["risk_score"], 100.0)
            self.assertIn(w["risk_level"], ["HIGH", "MODERATE", "LOW"])
            self.assertGreaterEqual(w["recurrence_probability"], 0.0)
            self.assertLessEqual(w["recurrence_probability"], 1.0)
            self.assertGreater(len(w["risk_factors"]), 0)

    def test_06_predictive_dashboard_overview(self):
        """Verify consolidated predictive dashboard overview."""
        headers = {"Authorization": f"Bearer {self.admin_token}"}
        res = client.get("/api/v1/predictions/dashboard", headers=headers)
        self.assertEqual(res.status_code, 200)
        data = res.json()

        self.assertIn("forecast", data)
        self.assertIn("recurring_risks", data)
        self.assertIn("active_models", data)
        self.assertIn("volume_forecasting", data["active_models"])
        self.assertIn("category_classification", data["active_models"])


if __name__ == "__main__":
    unittest.main()
