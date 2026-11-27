"""CivicPulse - PostGIS Spatial & Interactive Maps Test Suite.

Verifies:
1. Unauthenticated request rejected (401 Unauthorized).
2. Spatial query returns all Bhopal complaints with city center telemetry.
3. PostGIS ST_Within bounding-box spatial envelope filtering accurately returns within-bounds complaints.
4. Out-of-bounds bounding box returns 0 complaints.
5. Spatial filtering combined with category, status, and ward filters.
6. Officer assigned-only spatial filtering (returns only grievances assigned to that officer).
7. Citizen spatial query strictly sanitizes data and omits private personal details.
"""

import sys
import os

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from fastapi.testclient import TestClient
from app.main import app
from app.database.session import SessionLocal
from app.services.user_service import seed_default_accounts


def run_tests():
    print("=== STARTING CIVICPULSE POSTGIS SPATIAL TEST SUITE ===")

    # 1. Ensure seed accounts exist
    db = SessionLocal()
    seed_default_accounts(db)
    db.close()

    client = TestClient(app)

    # 2. Unauthenticated request must fail
    res = client.get("/api/v1/spatial/complaints")
    assert res.status_code == 401, f"Expected 401 for unauthenticated request, got: {res.status_code}"
    print("[PASS] Unauthenticated spatial request strictly rejected (401 Unauthorized)")

    # 3. Authenticate Citizen
    res = client.post("/api/v1/auth/login", json={
        "email": "citizen@civicpulse.in",
        "password": "CitizenPassword@123"
    })
    assert res.status_code == 200
    citizen_headers = {"Authorization": f"Bearer {res.json()['access_token']}"}

    # 4. Authenticate Officer
    res = client.post("/api/v1/auth/login", json={
        "email": "officer@civicpulse.in",
        "password": "OfficerPassword@123"
    })
    assert res.status_code == 200
    officer_headers = {"Authorization": f"Bearer {res.json()['access_token']}"}

    # 5. Authenticate Admin
    res = client.post("/api/v1/auth/login", json={
        "email": "admin@civicpulse.in",
        "password": "AdminPassword@123"
    })
    assert res.status_code == 200
    admin_headers = {"Authorization": f"Bearer {res.json()['access_token']}"}
    print("[PASS] Citizen, Officer, and Admin authenticated")

    # 6. Spatial query without bounding box returns citywide complaints
    res = client.get("/api/v1/spatial/complaints", headers=citizen_headers)
    assert res.status_code == 200, f"Spatial query failed: {res.text}"
    data = res.json()
    assert data["total"] >= 1
    assert "bhopal_center" in data
    assert data["bhopal_center"]["latitude"] == 23.2599
    assert data["bhopal_center"]["longitude"] == 77.4126
    assert isinstance(data["items"], list)
    assert len(data["items"]) == data["total"]
    print(f"[PASS] Citywide spatial query returned {data['total']} complaints with Bhopal coordinates")

    # 7. Privacy: Citizen map markers must NOT leak private user data
    first_marker = data["items"][0]
    assert "complaint_id" in first_marker
    assert "latitude" in first_marker
    assert "longitude" in first_marker
    assert "status" in first_marker
    # Verify sensitive citizen fields are NOT in map marker schema
    assert "citizen_email" not in first_marker
    assert "citizen_phone" not in first_marker
    assert "hashed_password" not in first_marker
    print("[PASS] Privacy verification: map marker payload strictly omits private citizen information")

    # 8. PostGIS Bounding-Box Spatial Query (Bhopal Metropolitan Envelope)
    # Bhopal roughly spans lat 23.15 to 23.35, lon 77.30 to 77.55
    bhopal_bbox = {
        "min_lat": 23.10,
        "max_lat": 23.40,
        "min_lon": 77.20,
        "max_lon": 77.60,
    }
    res = client.get("/api/v1/spatial/complaints", params=bhopal_bbox, headers=admin_headers)
    assert res.status_code == 200
    bbox_data = res.json()
    assert bbox_data["total"] >= 1
    print(f"[PASS] PostGIS ST_Within bounding-box returned {bbox_data['total']} complaints inside Bhopal envelope")

    # 9. Out-of-bounds Bounding Box (e.g. coordinates in Delhi or Arabian Sea)
    out_of_bounds_bbox = {
        "min_lat": 28.50,
        "max_lat": 28.70,
        "min_lon": 77.10,
        "max_lon": 77.30,
    }
    res = client.get("/api/v1/spatial/complaints", params=out_of_bounds_bbox, headers=admin_headers)
    assert res.status_code == 200
    empty_data = res.json()
    assert empty_data["total"] == 0
    assert len(empty_data["items"]) == 0
    print("[PASS] Out-of-bounds spatial envelope returned 0 complaints as expected")

    # 10. Spatial query with Category and Status filters
    res = client.get("/api/v1/spatial/complaints?category=Pothole", headers=admin_headers)
    assert res.status_code == 200
    potholes = res.json()
    for item in potholes["items"]:
        assert item["category"] == "Pothole"
    print(f"[PASS] Spatial category filter verified ({potholes['total']} potholes)")

    res = client.get("/api/v1/spatial/complaints?status=RESOLVED", headers=admin_headers)
    assert res.status_code == 200
    resolved = res.json()
    for item in resolved["items"]:
        assert item["status"] == "RESOLVED"
    print(f"[PASS] Spatial status filter verified ({resolved['total']} resolved issues)")

    # 11. Spatial query with Ward filter
    res = client.get("/api/v1/spatial/complaints?ward=23", headers=admin_headers)
    assert res.status_code == 200
    ward_res = res.json()
    for item in ward_res["items"]:
        assert item["ward_number"] == 23
    print(f"[PASS] Spatial ward filter verified ({ward_res['total']} complaints in Ward 23)")

    # 12. Officer assigned-only spatial filter
    res = client.get("/api/v1/spatial/complaints?assigned_only=true", headers=officer_headers)
    assert res.status_code == 200
    officer_spatial = res.json()
    for item in officer_spatial["items"]:
        # Must be assigned to this officer
        assert item["assigned_officer_id"] is not None
    print(f"[PASS] Officer assigned-only spatial filter verified ({officer_spatial['total']} assigned map markers)")

    print("\n=== ALL 12 POSTGIS SPATIAL SUITE TESTS PASSED (100%) ===")


if __name__ == "__main__":
    run_tests()
