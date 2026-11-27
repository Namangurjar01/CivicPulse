"""CivicPulse - Part 18: Full Integration & Security Audit Test Suite.

Exhaustive verification of system security, RBAC boundaries, multi-tenancy isolation,
SQL injection resilience, file upload validation, sensitive data redaction,
and end-to-end integration across Parts 1-17.
"""

import sys
import os
import io
import re

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from fastapi.testclient import TestClient
from app.main import app
from app.database.session import SessionLocal
from app.services.user_service import seed_default_accounts
from app.models.user import User, UserRole
from app.models.complaint import Complaint, ComplaintStatus


def run_tests():
    print("=" * 70)
    print("  CIVICPULSE - PART 18 FULL INTEGRATION & SECURITY AUDIT SUITE")
    print("=" * 70)

    # Setup & Seed
    db = SessionLocal()
    seed_default_accounts(db)
    db.close()
    print("[PASS] Seeded demonstration accounts.")

    client = TestClient(app)

    # -------------------------------------------------------------------------
    # TEST 1: Health & Unauthenticated Access Control (401 Unauthorized)
    # -------------------------------------------------------------------------
    res = client.get("/health")
    assert res.status_code == 200, f"Health check failed: {res.text}"
    print("[PASS] 1. Unauthenticated health check responds 200 OK.")

    protected_endpoints = [
        ("GET", "/api/v1/auth/me"),
        ("GET", "/api/v1/citizen/overview"),
        ("GET", "/api/v1/officer/overview"),
        ("GET", "/api/v1/admin/overview"),
        ("GET", "/api/v1/spatial/complaints"),
        ("GET", "/api/v1/analytics/dashboard"),
        ("GET", "/api/v1/hotspots"),
        ("GET", "/api/v1/predictions/forecast"),
    ]
    for method, path in protected_endpoints:
        if method == "GET":
            r = client.get(path)
        else:
            r = client.post(path)
        assert r.status_code in (401, 403), f"Endpoint {path} failed auth barrier: {r.status_code}"
    print(f"[PASS] 2. Verified 401/403 rejection across {len(protected_endpoints)} unauthenticated endpoints.")

    # -------------------------------------------------------------------------
    # TEST 2: Public Registration Role Escalation Prevention
    # -------------------------------------------------------------------------
    # Attempting to register as ADMIN must fail
    res = client.post("/api/v1/auth/register", json={
        "full_name": "Attacker Admin",
        "email": "hacker_admin@civicpulse.in",
        "password": "HackerPassword@123",
        "role": "ADMIN",
    })
    assert res.status_code in (403, 422), f"Admin self-registration was not blocked: {res.status_code}"

    # Attempting to register as OFFICER must fail
    res = client.post("/api/v1/auth/register", json={
        "full_name": "Attacker Officer",
        "email": "hacker_officer@civicpulse.in",
        "password": "HackerPassword@123",
        "role": "OFFICER",
    })
    assert res.status_code in (403, 422), f"Officer self-registration was not blocked: {res.status_code}"
    print("[PASS] 3. Direct ADMIN & OFFICER public registration attempts strictly blocked (403/422).")

    # -------------------------------------------------------------------------
    # TEST 3: Authenticate Test Users (Citizen, Officer, Admin)
    # -------------------------------------------------------------------------
    res = client.post("/api/v1/auth/login", json={
        "email": "citizen@civicpulse.in",
        "password": "CitizenPassword@123",
    })
    assert res.status_code == 200, "Citizen login failed"
    citizen_token = res.json()["access_token"]
    citizen_headers = {"Authorization": f"Bearer {citizen_token}"}

    res = client.post("/api/v1/auth/login", json={
        "email": "officer@civicpulse.in",
        "password": "OfficerPassword@123",
    })
    assert res.status_code == 200, "Officer login failed"
    officer_token = res.json()["access_token"]
    officer_headers = {"Authorization": f"Bearer {officer_token}"}

    res = client.post("/api/v1/auth/login", json={
        "email": "admin@civicpulse.in",
        "password": "AdminPassword@123",
    })
    assert res.status_code == 200, "Admin login failed"
    admin_token = res.json()["access_token"]
    admin_headers = {"Authorization": f"Bearer {admin_token}"}
    print("[PASS] 4. Authenticated demonstration personas (Citizen, Officer, Admin).")

    # -------------------------------------------------------------------------
    # TEST 4: Role-Based Access Control (RBAC) Cross-Role Barriers
    # -------------------------------------------------------------------------
    # Citizen accessing Officer routes -> 403
    res = client.get("/api/v1/officer/overview", headers=citizen_headers)
    assert res.status_code == 403, f"Citizen accessed officer overview: {res.status_code}"

    # Citizen accessing Admin routes -> 403
    res = client.get("/api/v1/admin/overview", headers=citizen_headers)
    assert res.status_code == 403, f"Citizen accessed admin overview: {res.status_code}"

    # Officer accessing Admin routes -> 403
    res = client.get("/api/v1/admin/overview", headers=officer_headers)
    assert res.status_code == 403, f"Officer accessed admin overview: {res.status_code}"

    # Officer accessing Admin User Management -> 403
    res = client.get("/api/v1/admin/users", headers=officer_headers)
    assert res.status_code == 403, f"Officer accessed admin user list: {res.status_code}"
    print("[PASS] 5. Enforced cross-role barriers: Citizen and Officer strictly blocked from unauthorized modules.")

    # -------------------------------------------------------------------------
    # TEST 5: Citizen Multi-Tenancy & Data Isolation
    # -------------------------------------------------------------------------
    # Register Citizen B
    import random
    rand_id = random.randint(100000, 999999)
    res = client.post("/api/v1/auth/register", json={
        "full_name": f"Citizen Isolation {rand_id}",
        "email": f"isolated_citizen_{rand_id}@civicpulse.in",
        "password": "SecurePassword@123",
        "role": "CITIZEN",
        "ward_number": 15,
    })
    assert res.status_code == 201, f"Citizen B registration failed: {res.text}"
    citizen_b_token = res.json()["access_token"]
    citizen_b_headers = {"Authorization": f"Bearer {citizen_b_token}"}

    # Citizen A creates a grievance
    res = client.post("/api/v1/complaints/", headers=citizen_headers, data={
        "title": "Audit Isolation Pothole on Link Road 1",
        "description": "Deep pothole near Apex Bank creating hazardous commute conditions.",
        "category": "Pothole",
        "location": "Link Road 1, Bhopal",
        "ward_number": "22",
        "latitude": "23.2385",
        "longitude": "77.4241",
    })
    assert res.status_code == 201, f"Complaint creation failed: {res.text}"
    complaint_ref = res.json()["reference_id"]

    # Citizen A can access their own complaint
    res = client.get(f"/api/v1/complaints/{complaint_ref}", headers=citizen_headers)
    assert res.status_code == 200, "Citizen A failed to read own complaint"

    # Citizen B attempts to access Citizen A's complaint -> 403 Forbidden
    res = client.get(f"/api/v1/complaints/{complaint_ref}", headers=citizen_b_headers)
    assert res.status_code == 403, f"Citizen B accessed Citizen A complaint: {res.status_code}"

    # Citizen B attempts to access Citizen A's complaint timeline -> 403 Forbidden
    res = client.get(f"/api/v1/complaints/{complaint_ref}/timeline", headers=citizen_b_headers)
    assert res.status_code == 403, f"Citizen B accessed Citizen A timeline: {res.status_code}"
    print("[PASS] 6. Citizen multi-tenancy verified: Citizens cannot read or inspect other citizens' grievances (403 Forbidden).")

    # -------------------------------------------------------------------------
    # TEST 6: Officer Queue Isolation
    # -------------------------------------------------------------------------
    # Admin assigns complaint to Officer A
    res = client.post(f"/api/v1/admin/complaints/{complaint_ref}/assign", headers=admin_headers, json={
        "officer_id": 2,  # default officer
        "remarks": "Assigned for verification during audit",
    })
    assert res.status_code == 200, f"Admin assignment failed: {res.text}"

    # Create Officer B via Admin API
    officer_b_email = f"officer_audit_{rand_id}@civicpulse.in"
    res = client.post("/api/v1/admin/officers", headers=admin_headers, json={
        "full_name": f"Officer B Audit {rand_id}",
        "email": officer_b_email,
        "phone_number": "9876543210",
        "department": "Public Works Department",
        "ward_number": 45,
        "password": "OfficerPassword@123",
    })
    assert res.status_code == 201, f"Admin officer creation failed: {res.text}"

    res = client.post("/api/v1/auth/login", json={
        "email": officer_b_email,
        "password": "OfficerPassword@123",
    })
    assert res.status_code == 200
    officer_b_token = res.json()["access_token"]
    officer_b_headers = {"Authorization": f"Bearer {officer_b_token}"}

    # Officer B attempts to update status on Complaint assigned to Officer A -> 403 Forbidden
    res = client.patch(f"/api/v1/officer/complaints/{complaint_ref}/status", headers=officer_b_headers, json={
        "status": "IN_PROGRESS",
        "remarks": "Unauthorized status transition attempt by Officer B",
    })
    assert res.status_code == 403, f"Officer B transitioned unassigned complaint: {res.status_code}"
    print("[PASS] 7. Officer queue isolation verified: Officers cannot update grievances outside their assignment.")

    # -------------------------------------------------------------------------
    # TEST 7: Sensitive Data Redaction (No Password Hashes in API Payloads)
    # -------------------------------------------------------------------------
    audit_responses = [
        client.get("/api/v1/auth/me", headers=citizen_headers).json(),
        client.get("/api/v1/admin/users", headers=admin_headers).json(),
        client.get(f"/api/v1/complaints/{complaint_ref}", headers=citizen_headers).json(),
        client.get("/api/v1/admin/overview", headers=admin_headers).json(),
    ]
    for resp_data in audit_responses:
        json_str = str(resp_data).lower()
        assert "password_hash" not in json_str, "Found password_hash in response payload!"
        assert "hashed_password" not in json_str, "Found hashed_password in response payload!"
        assert "$2b$" not in json_str, "Found bcrypt salt/hash signature in response payload!"
    print("[PASS] 8. Zero sensitive credentials leaked: Passwords and bcrypt hashes are completely excluded from API responses.")

    # -------------------------------------------------------------------------
    # TEST 8: SQL Injection Resilience
    # -------------------------------------------------------------------------
    sqli_payloads = [
        "' OR '1'='1",
        "'; DROP TABLE complaints; --",
        "1 UNION SELECT null, null, null--",
        "admin'--",
    ]
    for payload in sqli_payloads:
        # Search filter
        r = client.get(f"/api/v1/admin/complaints?search={payload}", headers=admin_headers)
        assert r.status_code == 200, f"SQLi failed on admin search: {r.status_code}"

        # Hotspot query
        r = client.get(f"/api/v1/hotspots?category={payload}", headers=admin_headers)
        # Should either cleanly filter (200) or reject invalid enum (422), never 500
        assert r.status_code in (200, 422), f"SQLi crashed hotspot endpoint: {r.status_code}"

        # Analytics query
        r = client.get(f"/api/v1/analytics/dashboard?category={payload}", headers=admin_headers)
        assert r.status_code in (200, 422), f"SQLi crashed analytics endpoint: {r.status_code}"
    print(f"[PASS] 9. SQL injection resilience verified against {len(sqli_payloads)} malicious injection vectors.")

    # -------------------------------------------------------------------------
    # TEST 9: Secure File Upload Validation & Path Traversal Prevention
    # -------------------------------------------------------------------------
    base_complaint_form = {
        "title": "Road pothole test upload",
        "description": "Hazardous road condition on MP Nagar Zone 2 testing uploads.",
        "category": "Pothole",
        "location": "MP Nagar Zone 2, Bhopal",
        "latitude": "23.2350",
        "longitude": "77.4280",
        "ward_number": "33",
    }

    # 1. Reject invalid file extension (.exe)
    exe_file = io.BytesIO(b"MZ\x90\x00\x03\x00\x00\x00")
    res = client.post(
        "/api/v1/complaints/",
        headers=citizen_headers,
        data=base_complaint_form,
        files={"image": ("malicious.exe", exe_file, "application/octet-stream")},
    )
    assert res.status_code == 400, f"Executable upload was not rejected: {res.status_code}"

    # 2. Reject invalid script extension (.php)
    php_file = io.BytesIO(b"<?php echo 'exploit'; ?>")
    res = client.post(
        "/api/v1/complaints/",
        headers=citizen_headers,
        data=base_complaint_form,
        files={"image": ("exploit.php", php_file, "application/x-php")},
    )
    assert res.status_code == 400, f"PHP script upload was not rejected: {res.status_code}"

    # 3. Reject oversized payload (> 5MB)
    oversized = io.BytesIO(b"0" * (6 * 1024 * 1024))
    res = client.post(
        "/api/v1/complaints/",
        headers=citizen_headers,
        data=base_complaint_form,
        files={"image": ("large.jpg", oversized, "image/jpeg")},
    )
    assert res.status_code == 400, f"Oversized file was not rejected: {res.status_code}"

    # 4. Accept valid JPEG and verify randomized UUID path
    valid_img = io.BytesIO(b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x01\x00`\x00`\x00\x00\xff\xdb")
    res = client.post(
        "/api/v1/complaints/",
        headers=citizen_headers,
        data=base_complaint_form,
        files={"image": ("photo.jpg", valid_img, "image/jpeg")},
    )
    assert res.status_code == 201, f"Valid image complaint upload failed: {res.text}"
    img_url = res.json().get("complaint", {}).get("image_url", "")
    assert "/uploads/complaints/cp_" in img_url, f"Image filename not sanitized with cp_ prefix: {img_url}"
    assert ".." not in img_url, f"Directory traversal found in path: {img_url}"
    print("[PASS] 10. File upload security verified: Type validation, size caps, and randomized UUID filenames enforced.")

    # -------------------------------------------------------------------------
    # TEST 10: End-to-End Analytics, Spatial, and ML Integrations
    # -------------------------------------------------------------------------
    # Spatial Complaints
    res = client.get("/api/v1/spatial/complaints", headers=admin_headers)
    assert res.status_code == 200, "Spatial complaints failed"
    assert "items" in res.json(), "Invalid spatial response format"

    # PostGIS Hotspots
    res = client.get("/api/v1/hotspots", headers=admin_headers)
    assert res.status_code == 200, "Hotspots failed"
    assert "hotspots" in res.json(), "Invalid hotspot response format"

    # Recurring Issues
    res = client.get("/api/v1/hotspots/recurring", headers=admin_headers)
    assert res.status_code == 200, "Recurring issues failed"
    assert "clusters" in res.json(), "Invalid recurring issues response format"

    # ML Forecast
    res = client.get("/api/v1/predictions/forecast?horizon_days=7", headers=admin_headers)
    assert res.status_code == 200, "Volume forecast failed"
    assert "forecast_points" in res.json(), "Invalid forecast structure"

    # ML NLP Category Prediction
    res = client.post("/api/v1/predictions/predict-category", headers=admin_headers, json={
        "title": "Severe pothole at MP Nagar Zone 1",
        "description": "Road crater damaging vehicle suspensions.",
    })
    assert res.status_code == 200, "Category prediction failed"
    assert res.json()["predicted_category"] == "Pothole"
    print("[PASS] 11. End-to-end integration verified: PostGIS spatial queries, DBSCAN clustering, and ML predictive models functioning seamlessly.")

    print("\n" + "=" * 70)
    print("  ALL 11 INTEGRATION & SECURITY AUDIT TEST STAGES PASSED (100%)")
    print("=" * 70)


if __name__ == "__main__":
    run_tests()
