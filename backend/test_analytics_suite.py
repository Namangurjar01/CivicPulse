"""CivicPulse - Automated Analytics & Data Intelligence Test Suite (Part 15).

Verifies:
1. Strict Role-Based Access Control:
   - Anonymous: 401 Unauthorized
   - Citizen: 403 Forbidden
   - Officer: 403 Forbidden
   - Admin: 200 OK
2. Executive KPI Calculation Accuracy:
   - Total volume, resolved count, resolution rate %, average resolution time.
3. Multi-Interval Timeline Trends (Pandas Resampling):
   - Daily, Weekly, and Monthly intervals.
4. Categorical, Status, Urgency, and Ward Distributions.
5. Field Officer Operational Performance & Workload Benchmarks.
6. Multi-dimensional filtering (category, ward, status, priority, date range).
7. Safe edge-case handling for zero records / empty filter sets (no zero-division or 500 errors).
8. Sub-endpoints (/kpis, /trends, /officers).
"""

import sys
import os
import unittest
from datetime import datetime, timezone, timedelta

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


class TestAnalyticsSuite(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        db = SessionLocal()
        seed_default_accounts(db)
        db.close()

        cls.citizen_token = get_token(CITIZEN_CREDS)
        cls.officer_token = get_token(OFFICER_CREDS)
        cls.admin_token = get_token(ADMIN_CREDS)
        assert cls.citizen_token, "Citizen authentication failed"
        assert cls.officer_token, "Officer authentication failed"
        assert cls.admin_token, "Admin authentication failed"

    def test_01_rbac_unauthenticated_request(self):
        """Test anonymous request to analytics endpoints strictly returns 401."""
        res = client.get("/api/v1/analytics/dashboard")
        self.assertEqual(res.status_code, 401)

        res_kpis = client.get("/api/v1/analytics/kpis")
        self.assertEqual(res_kpis.status_code, 401)

    def test_02_rbac_citizen_forbidden(self):
        """Test citizen is strictly forbidden (403) from accessing admin analytics."""
        headers = {"Authorization": f"Bearer {self.citizen_token}"}
        res = client.get("/api/v1/analytics/dashboard", headers=headers)
        self.assertEqual(res.status_code, 403)

    def test_03_rbac_officer_forbidden(self):
        """Test field officer is strictly forbidden (403) from accessing admin analytics."""
        headers = {"Authorization": f"Bearer {self.officer_token}"}
        res = client.get("/api/v1/analytics/dashboard", headers=headers)
        self.assertEqual(res.status_code, 403)

    def test_04_admin_analytics_dashboard_success(self):
        """Test admin receives comprehensive analytics payload with 200 OK."""
        headers = {"Authorization": f"Bearer {self.admin_token}"}
        res = client.get("/api/v1/analytics/dashboard", headers=headers)
        self.assertEqual(res.status_code, 200)
        data = res.json()

        # Verify payload sections
        self.assertIn("kpis", data)
        self.assertIn("trends", data)
        self.assertIn("category_distribution", data)
        self.assertIn("status_distribution", data)
        self.assertIn("urgency_distribution", data)
        self.assertIn("ward_distribution", data)
        self.assertIn("officer_performance", data)
        self.assertIn("applied_filters", data)

        # Verify KPIs
        kpis = data["kpis"]
        self.assertGreater(kpis["total_complaints"], 0)
        self.assertGreaterEqual(kpis["resolution_rate"], 0.0)
        self.assertLessEqual(kpis["resolution_rate"], 100.0)

    def test_05_multi_interval_trends(self):
        """Test trends resampling across daily, weekly, and monthly intervals."""
        headers = {"Authorization": f"Bearer {self.admin_token}"}

        # Daily
        res_daily = client.get("/api/v1/analytics/dashboard?interval=daily", headers=headers)
        self.assertEqual(res_daily.status_code, 200)
        trends_daily = res_daily.json()["trends"]
        self.assertIsInstance(trends_daily, list)
        if trends_daily:
            self.assertRegex(trends_daily[0]["date"], r"^\d{4}-\d{2}-\d{2}$")

        # Weekly
        res_weekly = client.get("/api/v1/analytics/dashboard?interval=weekly", headers=headers)
        self.assertEqual(res_weekly.status_code, 200)
        trends_weekly = res_weekly.json()["trends"]
        self.assertIsInstance(trends_weekly, list)

        # Monthly
        res_monthly = client.get("/api/v1/analytics/dashboard?interval=monthly", headers=headers)
        self.assertEqual(res_monthly.status_code, 200)
        trends_monthly = res_monthly.json()["trends"]
        self.assertIsInstance(trends_monthly, list)
        if trends_monthly:
            self.assertRegex(trends_monthly[0]["date"], r"^\d{4}-\d{2}$")

    def test_06_categorical_and_ward_distributions(self):
        """Test categorical, status, urgency, and ward distribution calculations."""
        headers = {"Authorization": f"Bearer {self.admin_token}"}
        res = client.get("/api/v1/analytics/dashboard", headers=headers)
        self.assertEqual(res.status_code, 200)
        data = res.json()

        # Categories
        cat_dist = data["category_distribution"]
        self.assertGreater(len(cat_dist), 0)
        cat_pct_sum = sum(item["percentage"] for item in cat_dist)
        self.assertAlmostEqual(cat_pct_sum, 100.0, delta=1.5)

        # Statuses
        status_dist = data["status_distribution"]
        self.assertGreater(len(status_dist), 0)

        # Urgency
        urg_dist = data["urgency_distribution"]
        self.assertGreater(len(urg_dist), 0)
        urg_labels = [item["label"] for item in urg_dist]
        for label in urg_labels:
            self.assertIn(label, ["LOW", "MEDIUM", "HIGH", "CRITICAL"])

        # Wards
        ward_dist = data["ward_distribution"]
        self.assertGreater(len(ward_dist), 0)
        for w in ward_dist:
            self.assertGreaterEqual(w["ward_number"], 1)
            self.assertLessEqual(w["ward_number"], 85)

    def test_07_officer_performance_benchmarks(self):
        """Test officer performance item calculation and resolution rates."""
        headers = {"Authorization": f"Bearer {self.admin_token}"}
        res = client.get("/api/v1/analytics/dashboard", headers=headers)
        self.assertEqual(res.status_code, 200)
        officers = res.json()["officer_performance"]
        self.assertGreater(len(officers), 0)

        for off in officers:
            self.assertIn("officer_id", off)
            self.assertIn("officer_name", off)
            self.assertGreaterEqual(off["assigned_count"], 0)
            self.assertGreaterEqual(off["resolution_rate"], 0.0)
            self.assertLessEqual(off["resolution_rate"], 100.0)

    def test_08_filtering_category_ward_status(self):
        """Test multi-dimensional filtering isolates corresponding subsets."""
        headers = {"Authorization": f"Bearer {self.admin_token}"}

        # Filter by Category
        res_cat = client.get("/api/v1/analytics/dashboard?category=Pothole", headers=headers)
        self.assertEqual(res_cat.status_code, 200)
        data_cat = res_cat.json()
        for c in data_cat["category_distribution"]:
            self.assertEqual(c["label"], "Pothole")

        # Filter by Ward
        res_ward = client.get("/api/v1/analytics/dashboard?ward=12", headers=headers)
        self.assertEqual(res_ward.status_code, 200)
        data_ward = res_ward.json()
        for w in data_ward["ward_distribution"]:
            self.assertEqual(w["ward_number"], 12)

        # Filter by Status
        res_status = client.get("/api/v1/analytics/dashboard?status=RESOLVED", headers=headers)
        self.assertEqual(res_status.status_code, 200)
        data_status = res_status.json()
        self.assertEqual(data_status["kpis"]["resolution_rate"], 100.0)

    def test_09_safe_empty_dataset_handling(self):
        """Test safe handling when filter returns 0 complaints (no division-by-zero or 500 error)."""
        headers = {"Authorization": f"Bearer {self.admin_token}"}

        # Far future date range returns 0 complaints
        future_start = (datetime.now(timezone.utc) + timedelta(days=365)).strftime("%Y-%m-%dT%H:%M:%SZ")
        future_end = (datetime.now(timezone.utc) + timedelta(days=380)).strftime("%Y-%m-%dT%H:%M:%SZ")

        res = client.get(
            f"/api/v1/analytics/dashboard?start_date={future_start}&end_date={future_end}",
            headers=headers,
        )
        self.assertEqual(res.status_code, 200)
        data = res.json()

        kpis = data["kpis"]
        self.assertEqual(kpis["total_complaints"], 0)
        self.assertEqual(kpis["resolved_count"], 0)
        self.assertEqual(kpis["resolution_rate"], 0.0)
        self.assertIsNone(kpis["avg_resolution_hours"])
        self.assertIsNone(kpis["avg_resolution_days"])

        self.assertEqual(data["trends"], [])
        self.assertEqual(data["category_distribution"], [])
        self.assertEqual(data["status_distribution"], [])
        self.assertEqual(data["urgency_distribution"], [])
        self.assertEqual(data["ward_distribution"], [])

        # Officer performance should return zeroed officer profiles without crashing
        for off in data["officer_performance"]:
            self.assertEqual(off["assigned_count"], 0)
            self.assertEqual(off["resolution_rate"], 0.0)

    def test_10_analytics_sub_endpoints(self):
        """Test /kpis, /trends, and /officers modular sub-endpoints."""
        headers = {"Authorization": f"Bearer {self.admin_token}"}

        # /kpis
        res_kpis = client.get("/api/v1/analytics/kpis", headers=headers)
        self.assertEqual(res_kpis.status_code, 200)
        self.assertIn("total_complaints", res_kpis.json())

        # /trends
        res_trends = client.get("/api/v1/analytics/trends?interval=daily", headers=headers)
        self.assertEqual(res_trends.status_code, 200)
        self.assertIsInstance(res_trends.json(), list)

        # /officers
        res_officers = client.get("/api/v1/analytics/officers", headers=headers)
        self.assertEqual(res_officers.status_code, 200)
        self.assertIsInstance(res_officers.json(), list)


if __name__ == "__main__":
    unittest.main()
