"""CivicPulse - Automated Hotspots & Recurring Issues Test Suite (Part 16).

Verifies:
1. Strict Role-Based Access Control:
   - Anonymous: 401 Unauthorized
   - Citizen: 403 Forbidden
   - Officer: 403 Forbidden
   - Admin: 200 OK
2. Geographic Hotspot Detection (PostGIS ST_ClusterDBSCAN):
   - Clusters correctly formed, isolated points excluded (min_points >= 2).
   - Centroids, radii, and complaint markers valid.
3. Density Classification:
   - Density tiers (HIGH, MEDIUM, LOW) correctly computed.
   - Severity filtering working.
4. Category-Specific Hotspot Analysis.
5. Recurring Issue Detection:
   - Same-category clustering via PostGIS window partition.
   - Recurrence count, first/latest dates, timespan, chronicity flag.
6. Ward-Level Hotspot Summaries:
   - Ward totals, hotspots count, recurring issues count, highest density.
7. Hotspot Cluster Details Drilldown:
   - 200 OK for valid cluster, 404 for non-existent.
8. Date Range & Parameter Filtering.
9. Safe Handling of Empty Datasets / Zero Records.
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


class TestHotspotsSuite(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        db = SessionLocal()
        seed_default_accounts(db)
        db.close()

        cls.citizen_token = get_token(CITIZEN_CREDS)
        cls.officer_token = get_token(OFFICER_CREDS)
        cls.admin_token = get_token(ADMIN_CREDS)

        assert cls.admin_token is not None, "Failed to authenticate default admin account"

    def test_01_rbac_protection(self):
        """Verify endpoints reject unauthenticated or non-admin requests."""
        # 1. Anonymous request -> 401
        res = client.get("/api/v1/hotspots")
        self.assertEqual(res.status_code, 401)

        # 2. Citizen request -> 403
        headers_cit = {"Authorization": f"Bearer {self.citizen_token}"}
        res = client.get("/api/v1/hotspots", headers=headers_cit)
        self.assertEqual(res.status_code, 403)

        res = client.get("/api/v1/hotspots/recurring", headers=headers_cit)
        self.assertEqual(res.status_code, 403)

        res = client.get("/api/v1/hotspots/wards", headers=headers_cit)
        self.assertEqual(res.status_code, 403)

        # 3. Officer request -> 403
        headers_off = {"Authorization": f"Bearer {self.officer_token}"}
        res = client.get("/api/v1/hotspots", headers=headers_off)
        self.assertEqual(res.status_code, 403)

        # 4. Admin request -> 200 OK
        headers_adm = {"Authorization": f"Bearer {self.admin_token}"}
        res = client.get("/api/v1/hotspots", headers=headers_adm)
        self.assertEqual(res.status_code, 200)

    def test_02_geographic_hotspot_clustering(self):
        """Verify PostGIS ST_ClusterDBSCAN groups complaints and excludes isolated noise."""
        headers = {"Authorization": f"Bearer {self.admin_token}"}
        res = client.get("/api/v1/hotspots?eps_meters=500&min_points=2", headers=headers)
        self.assertEqual(res.status_code, 200)
        data = res.json()

        self.assertIn("total_hotspots", data)
        self.assertIn("hotspots", data)
        self.assertGreaterEqual(data["total_hotspots"], 1)

        for h in data["hotspots"]:
            self.assertGreaterEqual(h["total_complaints"], 2, "Hotspot must have >= min_points complaints")
            self.assertGreater(h["centroid_lat"], 22.0)
            self.assertGreater(h["centroid_lon"], 76.0)
            self.assertGreater(h["radius_meters"], 0.0)
            self.assertIn(h["density_level"], ["HIGH", "MEDIUM", "LOW"])
            self.assertIsInstance(h["category_counts"], dict)
            self.assertIsInstance(h["urgency_distribution"], dict)
            self.assertIsInstance(h["complaints"], list)

    def test_03_density_classification_and_severity_filter(self):
        """Verify density levels are computed and severity filters work."""
        headers = {"Authorization": f"Bearer {self.admin_token}"}

        # Query all
        res_all = client.get("/api/v1/hotspots", headers=headers)
        self.assertEqual(res_all.status_code, 200)
        all_data = res_all.json()
        self.assertIn(all_data["high_density_count"] + all_data["medium_density_count"] + all_data["low_density_count"], [all_data["total_hotspots"]])

        # Filter by HIGH severity if any exist
        if all_data["high_density_count"] > 0:
            res_high = client.get("/api/v1/hotspots?severity=HIGH", headers=headers)
            self.assertEqual(res_high.status_code, 200)
            for h in res_high.json()["hotspots"]:
                self.assertEqual(h["density_level"], "HIGH")

    def test_04_category_specific_hotspots(self):
        """Verify category filtering isolates hotspots for that specific category."""
        headers = {"Authorization": f"Bearer {self.admin_token}"}
        res = client.get("/api/v1/hotspots?category=Pothole", headers=headers)
        self.assertEqual(res.status_code, 200)
        data = res.json()

        for h in data["hotspots"]:
            self.assertEqual(h["dominant_category"], "Pothole")
            for c in h["complaints"]:
                self.assertEqual(c["category"], "Pothole")

    def test_05_recurring_issues_detection(self):
        """Verify same-category spatial clustering detects recurring civic issues."""
        headers = {"Authorization": f"Bearer {self.admin_token}"}
        res = client.get("/api/v1/hotspots/recurring?proximity_meters=400&min_occurrences=2", headers=headers)
        self.assertEqual(res.status_code, 200)
        data = res.json()

        self.assertIn("total_recurring_clusters", data)
        self.assertIn("chronic_locations_count", data)
        self.assertIn("clusters", data)
        self.assertGreaterEqual(data["total_recurring_clusters"], 1)

        for cl in data["clusters"]:
            self.assertGreaterEqual(cl["recurrence_count"], 2)
            self.assertGreater(cl["centroid_lat"], 22.0)
            self.assertGreater(cl["centroid_lon"], 76.0)
            self.assertGreaterEqual(cl["timespan_days"], 0.0)
            self.assertIsInstance(cl["is_chronic"], bool)

            # Check that all complaints in the cluster belong to the SAME category
            cats = {comp["category"] for comp in cl["complaints"]}
            self.assertEqual(len(cats), 1, f"Recurring cluster must have identical category, got: {cats}")
            self.assertEqual(list(cats)[0], cl["category"])

    def test_06_ward_level_hotspot_summaries(self):
        """Verify ward summaries aggregate spatial hotspots and recurring issues."""
        headers = {"Authorization": f"Bearer {self.admin_token}"}
        res = client.get("/api/v1/hotspots/wards", headers=headers)
        self.assertEqual(res.status_code, 200)
        data = res.json()

        self.assertIn("total_wards_analyzed", data)
        self.assertIn("items", data)
        self.assertGreaterEqual(data["total_wards_analyzed"], 1)

        for w in data["items"]:
            self.assertGreater(w["ward_number"], 0)
            self.assertTrue(len(w["ward_name"]) > 0)
            self.assertGreaterEqual(w["total_complaints"], 1)
            self.assertGreaterEqual(w["hotspots_count"], 0)
            self.assertGreaterEqual(w["recurring_issues_count"], 0)
            self.assertIn(w["highest_density"], ["HIGH", "MEDIUM", "LOW", "NONE"])

    def test_07_hotspot_details_drilldown(self):
        """Verify retrieving details for a specific hotspot cluster ID."""
        headers = {"Authorization": f"Bearer {self.admin_token}"}
        res_list = client.get("/api/v1/hotspots", headers=headers)
        self.assertEqual(res_list.status_code, 200)
        hotspots = res_list.json().get("hotspots", [])
        self.assertGreater(len(hotspots), 0)

        target_cid = hotspots[0]["cluster_id"]
        res_detail = client.get(f"/api/v1/hotspots/{target_cid}", headers=headers)
        self.assertEqual(res_detail.status_code, 200)
        detail = res_detail.json()
        self.assertEqual(detail["cluster_id"], target_cid)
        self.assertEqual(detail["total_complaints"], hotspots[0]["total_complaints"])

        # Test non-existent cluster -> 404
        res_404 = client.get("/api/v1/hotspots/99999", headers=headers)
        self.assertEqual(res_404.status_code, 404)

    def test_08_date_range_and_ward_filters(self):
        """Verify date-range and ward filters accurately scope spatial queries."""
        headers = {"Authorization": f"Bearer {self.admin_token}"}

        # Ward filter
        res_ward = client.get("/api/v1/hotspots?ward=12", headers=headers)
        self.assertEqual(res_ward.status_code, 200)
        for h in res_ward.json()["hotspots"]:
            self.assertIn(12, h["ward_numbers"])

        # Recurring ward filter
        res_rec_ward = client.get("/api/v1/hotspots/recurring?ward=12", headers=headers)
        self.assertEqual(res_rec_ward.status_code, 200)
        for cl in res_rec_ward.json()["clusters"]:
            self.assertEqual(cl["ward_number"], 12)

    def test_09_empty_dataset_safe_handling(self):
        """Verify non-matching spatial or date queries return clean 0s with 200 OK."""
        headers = {"Authorization": f"Bearer {self.admin_token}"}
        future_date = (datetime.now(timezone.utc) + timedelta(days=365)).strftime("%Y-%m-%dT%H:%M:%SZ")

        res_hotspot = client.get(f"/api/v1/hotspots?date_from={future_date}", headers=headers)
        self.assertEqual(res_hotspot.status_code, 200)
        self.assertEqual(res_hotspot.json()["total_hotspots"], 0)
        self.assertEqual(res_hotspot.json()["hotspots"], [])

        res_rec = client.get(f"/api/v1/hotspots/recurring?date_from={future_date}", headers=headers)
        self.assertEqual(res_rec.status_code, 200)
        self.assertEqual(res_rec.json()["total_recurring_clusters"], 0)
        self.assertEqual(res_rec.json()["clusters"], [])

        res_ward = client.get(f"/api/v1/hotspots/wards?date_from={future_date}", headers=headers)
        self.assertEqual(res_ward.status_code, 200)
        self.assertEqual(res_ward.json()["total_wards_analyzed"], 0)
        self.assertEqual(res_ward.json()["items"], [])


if __name__ == "__main__":
    unittest.main()
