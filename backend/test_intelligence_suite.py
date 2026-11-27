"""CivicPulse - Automated Intelligence & Duplicate Detection Test Suite (Part 14).

Verifies:
1. Deterministic text similarity & keyword token parsing.
2. Category correlation & spatial proximity boundary evaluation.
3. Transparent Urgency Scoring Engine (0-100, CRITICAL, HIGH, MEDIUM, LOW).
4. Pre-submission duplicate check API endpoint (POST /api/v1/complaints/check-duplicates).
5. Automatic urgency & suspected duplicate assignment upon complaint creation.
6. Administrative duplicate confirmation and dismissal endpoints.
7. Role-based authorization & permission enforcement.
8. Priority and duplicate_status query filtering on officer & admin queue endpoints.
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


class TestIntelligenceSuite(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        db = SessionLocal()
        seed_default_accounts(db)
        db.close()

        cls.citizen_token = get_token(CITIZEN_CREDS)
        cls.officer_token = get_token(OFFICER_CREDS)
        cls.admin_token = get_token(ADMIN_CREDS)
        assert cls.citizen_token, "Citizen login failed"
        assert cls.officer_token, "Officer login failed"
        assert cls.admin_token, "Admin login failed"

    def test_01_text_similarity_algorithm(self):
        """Test pure text similarity logic directly."""
        from app.services.intelligence_service import compute_text_similarity

        # High similarity
        sim_high = compute_text_similarity(
            "Deep pothole on Link Road 1",
            "Dangerous pothole causing traffic jam near Apex Bank",
            "Huge pothole on Link Road 1",
            "Very deep pothole near Apex Bank",
        )
        self.assertGreater(sim_high, 0.55, f"Expected > 0.55, got {sim_high}")

        # Completely different
        sim_low = compute_text_similarity(
            "Deep pothole on Link Road 1",
            "Damaged asphalt on road",
            "Broken streetlight at Shahpura lake",
            "Dark street no light bulb working",
        )
        self.assertLess(sim_low, 0.35, f"Expected < 0.35, got {sim_low}")

    def test_02_urgency_scoring_tiers(self):
        """Test urgency formula boundary conditions: LOW, MEDIUM, HIGH, CRITICAL."""
        from app.services.intelligence_service import calculate_urgency_score, determine_priority_level

        self.assertEqual(determine_priority_level(85.0), "CRITICAL")
        self.assertEqual(determine_priority_level(65.0), "HIGH")
        self.assertEqual(determine_priority_level(45.0), "MEDIUM")
        self.assertEqual(determine_priority_level(20.0), "LOW")

        db = SessionLocal()
        try:
            # Low urgency scenario (standard streetlight report, no keywords)
            score_low, prio_low, b_low = calculate_urgency_score(
                db=db,
                title="Streetlight not working",
                description="The bulb on pole 4 is fused since yesterday.",
                category="Broken Streetlight",
                latitude=23.2500,
                longitude=77.4000,
                location="Sector B Park",
            )
            self.assertIn(prio_low, ["LOW", "MEDIUM"])
            self.assertLess(score_low, 45.0)

            # Critical urgency scenario (multiple danger keywords, hospital, accident risk)
            score_crit, prio_crit, b_crit = calculate_urgency_score(
                db=db,
                title="Deep dangerous cave-in and sinkhole near Hospital main road",
                description="Severe hazard causing fatal accident danger for ambulance and school children, electric line burst",
                category="Drainage",
                latitude=23.2355,
                longitude=77.4012,
                location="Hamidia Hospital Main Gate Road",
            )
            self.assertEqual(prio_crit, "CRITICAL")
            self.assertGreaterEqual(score_crit, 80.0)
            self.assertIn("hospital", b_crit["matched_keywords"])
            self.assertIn("danger", b_crit["matched_keywords"])
            self.assertIn("accident", b_crit["matched_keywords"])
        finally:
            db.close()

    def test_03_presubmission_duplicate_check_api(self):
        """Test POST /api/v1/complaints/check-duplicates endpoint."""
        headers = {"Authorization": f"Bearer {self.citizen_token}"}

        # Check at known location near Link Road 1 TT Nagar (23.2355, 77.4012)
        payload = {
            "title": "Severe pothole on Link Road 1 TT Nagar",
            "description": "Large deep pothole near Apex bank causing vehicle damage and traffic disruption.",
            "category": "Pothole",
            "latitude": 23.2355,
            "longitude": 77.4012,
            "radius_meters": 500.0,
        }

        res = client.post("/api/v1/complaints/check-duplicates", json=payload, headers=headers)
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertIn("has_duplicates", data)
        self.assertIn("candidates", data)
        self.assertIsInstance(data["candidates"], list)

        if data["candidates"]:
            cand = data["candidates"][0]
            self.assertIn("complaint_id", cand)
            self.assertIn("similarity_score", cand)
            self.assertIn("distance_meters", cand)
            self.assertLessEqual(cand["distance_meters"], 500.0)

    def test_04_presubmission_distant_location_no_duplicates(self):
        """Test duplicate check with far away coordinates returns no duplicates."""
        headers = {"Authorization": f"Bearer {self.citizen_token}"}
        payload = {
            "title": "Pothole on Sehore Highway",
            "description": "Unique road depression far outside municipal core.",
            "category": "Pothole",
            "latitude": 23.1000,
            "longitude": 77.1000,
            "radius_meters": 500.0,
        }

        res = client.post("/api/v1/complaints/check-duplicates", json=payload, headers=headers)
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["candidates_count"], 0)
        self.assertFalse(data["has_duplicates"])

    def test_05_complaint_submission_assigns_urgency_and_duplicates(self):
        """Test submitting a complaint calculates urgency and auto-detects suspected duplicate."""
        headers = {"Authorization": f"Bearer {self.citizen_token}"}

        # Submit a complaint in TT Nagar with danger keywords
        data = {
            "title": "Severe Pothole causing accident danger near TT Nagar Stadium",
            "description": "Very dangerous deep pothole near TT Nagar Stadium, ambulance and school children face injury risk",
            "category": "Pothole",
            "location": "Near TT Nagar Stadium Main Gate, Ward 12",
            "latitude": "23.2360",
            "longitude": "77.4015",
            "ward_number": "12",
        }

        res = client.post("/api/v1/complaints/", data=data, headers=headers)
        self.assertEqual(res.status_code, 201)
        resp_data = res.json()
        complaint = resp_data["complaint"]

        self.assertIn("urgency_score", complaint)
        self.assertIn("priority", complaint)
        self.assertIn("duplicate_status", complaint)
        self.assertGreater(complaint["urgency_score"], 40.0)
        self.assertIn(complaint["priority"], ["HIGH", "CRITICAL"])

    def test_06_complaint_urgency_breakdown_endpoint(self):
        """Test GET /api/v1/complaints/{ref}/urgency returns transparent telemetry."""
        headers = {"Authorization": f"Bearer {self.citizen_token}"}

        # Fetch citizen recent complaint
        list_res = client.get("/api/v1/citizen/complaints", headers=headers)
        self.assertEqual(list_res.status_code, 200)
        items = list_res.json()
        self.assertGreater(len(items), 0)
        ref = items[0]["complaint_id"]

        res = client.get(f"/api/v1/complaints/{ref}/urgency", headers=headers)
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertIn("category_baseline", data)
        self.assertIn("keyword_score", data)
        self.assertIn("total_score", data)
        self.assertIn("priority", data)
        self.assertIn("disclaimer", data)

    def test_07_admin_confirm_duplicate_endpoint(self):
        """Test POST /api/v1/admin/complaints/{ref}/confirm-duplicate."""
        admin_headers = {"Authorization": f"Bearer {self.admin_token}"}

        # Get list of complaints
        list_res = client.get("/api/v1/admin/complaints?page_size=10", headers=admin_headers)
        self.assertEqual(list_res.status_code, 200)
        items = list_res.json()["items"]
        self.assertGreaterEqual(len(items), 2)

        comp_a = items[0]["complaint_id"]
        comp_b = items[1]["complaint_id"]

        # Confirm comp_a as duplicate of comp_b
        confirm_payload = {
            "target_complaint_ref": comp_b,
            "remarks": "Verified identical issue filed by another citizen during inspection."
        }
        res = client.post(
            f"/api/v1/admin/complaints/{comp_a}/confirm-duplicate",
            json=confirm_payload,
            headers=admin_headers,
        )
        self.assertEqual(res.status_code, 200)
        updated = res.json()
        self.assertEqual(updated["duplicate_status"], "CONFIRMED")
        self.assertEqual(updated["duplicate_of_ref"], comp_b)

    def test_08_admin_dismiss_duplicate_endpoint(self):
        """Test POST /api/v1/admin/complaints/{ref}/dismiss-duplicate."""
        admin_headers = {"Authorization": f"Bearer {self.admin_token}"}

        list_res = client.get("/api/v1/admin/complaints?page_size=5", headers=admin_headers)
        comp_a = list_res.json()["items"][0]["complaint_id"]

        # Dismiss duplicate
        dismiss_payload = {"remarks": "Inspected on site - separate pothole 30 meters further west."}
        res = client.post(
            f"/api/v1/admin/complaints/{comp_a}/dismiss-duplicate",
            json=dismiss_payload,
            headers=admin_headers,
        )
        self.assertEqual(res.status_code, 200)
        updated = res.json()
        self.assertEqual(updated["duplicate_status"], "DISMISSED")

    def test_09_rbac_unauthorized_duplicate_management(self):
        """Test Citizens and unauthenticated users cannot confirm or dismiss duplicates."""
        citizen_headers = {"Authorization": f"Bearer {self.citizen_token}"}

        res = client.post(
            "/api/v1/admin/complaints/CP-2026-FAKE/confirm-duplicate",
            json={"target_complaint_ref": "CP-2026-TEST"},
            headers=citizen_headers,
        )
        self.assertEqual(res.status_code, 403)

        # Unauthenticated
        res_anon = client.post(
            "/api/v1/admin/complaints/CP-2026-FAKE/confirm-duplicate",
            json={"target_complaint_ref": "CP-2026-TEST"},
        )
        self.assertEqual(res_anon.status_code, 401)

    def test_10_filter_by_priority_and_duplicate_status(self):
        """Test priority and duplicate_status query filters on admin and officer endpoints."""
        admin_headers = {"Authorization": f"Bearer {self.admin_token}"}
        officer_headers = {"Authorization": f"Bearer {self.officer_token}"}

        # Filter by priority
        for prio in ["LOW", "MEDIUM", "HIGH", "CRITICAL"]:
            res = client.get(f"/api/v1/admin/complaints?priority={prio}", headers=admin_headers)
            self.assertEqual(res.status_code, 200)
            items = res.json()["items"]
            for item in items:
                self.assertEqual(item["priority"], prio)

        # Filter officer complaints by priority
        res_off = client.get("/api/v1/officer/complaints?priority=HIGH", headers=officer_headers)
        self.assertEqual(res_off.status_code, 200)

        # Filter by duplicate_status
        for dup in ["NONE", "SUSPECTED", "CONFIRMED", "DISMISSED"]:
            res_dup = client.get(f"/api/v1/admin/complaints?duplicate_status={dup}", headers=admin_headers)
            self.assertEqual(res_dup.status_code, 200)


if __name__ == "__main__":
    unittest.main()
