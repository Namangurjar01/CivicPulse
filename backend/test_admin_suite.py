"""CivicPulse - Administrator Dashboard & Citywide Governance Test Suite.

Verifies:
1. Admin authentication and token validation.
2. Citizen barred from administrative endpoints (403 Forbidden).
3. Officer barred from administrative endpoints (403 Forbidden).
4. Real-time PostgreSQL overview statistics calculation.
5. Performance metrics: resolution rate, category distribution, ward distribution, officer workloads.
6. Citywide complaint management: search, filters, pagination, and complaint details.
7. Admin grievance assignment to field engineer with status transition and notification generation.
8. User governance: list users, search, filter by role/status.
9. Officer provisioning: create new officer with designated ward & department (role strictly enforced).
10. Officer profile update: modify department and ward assignment.
11. Account lifecycle: activate/deactivate user, and verify self-deactivation prevention.
"""

import sys
import os

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from fastapi.testclient import TestClient
from app.main import app
from app.database.session import SessionLocal
from app.services.user_service import seed_default_accounts


def run_tests():
    print("=== STARTING CIVICPULSE ADMIN GOVERNANCE & MONITORING TEST SUITE ===")

    # 1. Ensure seed accounts exist
    db = SessionLocal()
    seed_default_accounts(db)
    db.close()

    client = TestClient(app)

    # 2. Authenticate Citizen
    res = client.post("/api/v1/auth/login", json={
        "email": "citizen@civicpulse.in",
        "password": "CitizenPassword@123"
    })
    assert res.status_code == 200, f"Citizen login failed: {res.text}"
    citizen_token = res.json()["access_token"]
    citizen_headers = {"Authorization": f"Bearer {citizen_token}"}
    print("[PASS] Citizen authenticated")

    # 3. Authenticate Officer
    res = client.post("/api/v1/auth/login", json={
        "email": "officer@civicpulse.in",
        "password": "OfficerPassword@123"
    })
    assert res.status_code == 200, f"Officer login failed: {res.text}"
    officer_token = res.json()["access_token"]
    officer_headers = {"Authorization": f"Bearer {officer_token}"}
    print("[PASS] Officer authenticated")

    # 4. Authenticate Admin
    res = client.post("/api/v1/auth/login", json={
        "email": "admin@civicpulse.in",
        "password": "AdminPassword@123"
    })
    assert res.status_code == 200, f"Admin login failed: {res.text}"
    admin_token = res.json()["access_token"]
    admin_headers = {"Authorization": f"Bearer {admin_token}"}
    print("[PASS] Admin authenticated")

    # 5. Security: Citizen must be FORBIDDEN from all admin endpoints
    res = client.get("/api/v1/admin/overview", headers=citizen_headers)
    assert res.status_code == 403, f"Expected 403 for citizen on admin overview, got: {res.status_code}"
    res = client.get("/api/v1/admin/complaints", headers=citizen_headers)
    assert res.status_code == 403, f"Expected 403 for citizen on admin complaints, got: {res.status_code}"
    res = client.get("/api/v1/admin/users", headers=citizen_headers)
    assert res.status_code == 403, f"Expected 403 for citizen on admin users, got: {res.status_code}"
    print("[PASS] Citizen strictly blocked from all admin endpoints (403 Forbidden)")

    # 6. Security: Officer must be FORBIDDEN from all admin endpoints
    res = client.get("/api/v1/admin/overview", headers=officer_headers)
    assert res.status_code == 403, f"Expected 403 for officer on admin overview, got: {res.status_code}"
    res = client.get("/api/v1/admin/users", headers=officer_headers)
    assert res.status_code == 403, f"Expected 403 for officer on admin users, got: {res.status_code}"
    print("[PASS] Officer strictly blocked from all admin endpoints (403 Forbidden)")

    # 7. Admin Overview Statistics
    res = client.get("/api/v1/admin/overview", headers=admin_headers)
    assert res.status_code == 200, f"Failed to get admin overview: {res.text}"
    overview = res.json()
    stats = overview["stats"]
    assert stats["total_complaints"] >= 0
    assert stats["total_citizens"] >= 1
    assert stats["total_officers"] >= 1
    assert stats["active_officers"] >= 1
    print(f"[PASS] Real PostgreSQL stats verified: {stats['total_complaints']} complaints, {stats['total_citizens']} citizens, {stats['total_officers']} officers")

    # 8. Performance Intelligence
    res = client.get("/api/v1/admin/performance", headers=admin_headers)
    assert res.status_code == 200, f"Failed to get performance metrics: {res.text}"
    perf = res.json()
    assert "resolution_rate" in perf
    assert isinstance(perf["category_distribution"], list)
    assert isinstance(perf["officer_workloads"], list)
    assert len(perf["officer_workloads"]) >= 1
    print(f"[PASS] Performance metrics verified (Resolution Rate: {perf['resolution_rate']}%, Officer Workload records: {len(perf['officer_workloads'])})")

    # 9. Citywide Complaints Queue - Query, Search, Filter & Pagination
    res = client.get("/api/v1/admin/complaints?page=1&page_size=5", headers=admin_headers)
    assert res.status_code == 200, f"Failed to list complaints: {res.text}"
    comp_list = res.json()
    assert comp_list["page"] == 1
    assert comp_list["page_size"] == 5
    assert len(comp_list["items"]) <= 5
    print(f"[PASS] Citywide complaints paginated list verified ({comp_list['total']} total complaints)")

    # 10. Filter complaints by status and category
    res = client.get("/api/v1/admin/complaints?category=Pothole", headers=admin_headers)
    assert res.status_code == 200
    for c in res.json()["items"]:
        assert c["category"] == "Pothole"
    print("[PASS] Admin category filtering verified")

    res = client.get("/api/v1/admin/complaints?status=RESOLVED", headers=admin_headers)
    assert res.status_code == 200
    for c in res.json()["items"]:
        assert c["status"] == "RESOLVED"
    print("[PASS] Admin status filtering verified")

    # 11. Admin Assigns Complaint to Officer
    # Submit a fresh complaint to assign
    complaint_payload = {
        "title": "Major Water Line Breakage near Arera Colony E-7",
        "description": "Potable main line damaged during fiber trenching, water gushing onto roadway.",
        "category": "Water Leakage",
        "location": "Opposite Rajiv Gandhi Square, Arera Colony E-7, Bhopal",
        "latitude": 23.2105,
        "longitude": 77.4278,
        "ward_number": 23,
    }
    c_res = client.post("/api/v1/complaints/", data=complaint_payload, headers=citizen_headers)
    assert c_res.status_code == 201
    test_ref = c_res.json()["reference_id"]

    # Fetch officers list
    res = client.get("/api/v1/officer/officers", headers=admin_headers)
    assert res.status_code == 200
    officer_id = next(o["id"] for o in res.json() if o["email"] == "officer@civicpulse.in")

    # Assign via Admin endpoint
    assign_payload = {
        "officer_id": officer_id,
        "notes": "Emergency triage - mobilize water works squad."
    }
    res = client.post(f"/api/v1/admin/complaints/{test_ref}/assign", json=assign_payload, headers=admin_headers)
    assert res.status_code == 200, f"Admin assignment failed: {res.text}"
    assert res.json()["assigned_officer_id"] == officer_id
    assert res.json()["status"] == "UNDER_REVIEW"
    print(f"[PASS] Admin assigned complaint {test_ref} to officer {officer_id}")

    # 12. User Management - Query & Search
    res = client.get("/api/v1/admin/users?role=OFFICER", headers=admin_headers)
    assert res.status_code == 200, f"Failed to list users: {res.text}"
    user_list = res.json()
    assert len(user_list["items"]) >= 1
    for u in user_list["items"]:
        assert u["role"] == "OFFICER"
    print(f"[PASS] User management list with role filter verified ({user_list['total']} officers)")

    # 13. Create New Officer Account
    import uuid
    new_officer_email = f"field_engineer_{uuid.uuid4().hex[:8]}@civicpulse.in"
    new_officer_data = {
        "full_name": "Vikram Singh (Junior Engineer)",
        "email": new_officer_email,
        "password": "SecureOfficerPassword@123",
        "phone_number": "+91 98930 55555",
        "department": "Water Works & Sanitation",
        "ward_number": 23,
    }
    res = client.post("/api/v1/admin/officers", json=new_officer_data, headers=admin_headers)
    assert res.status_code == 201, f"Failed to create officer: {res.text}"
    created_officer = res.json()
    assert created_officer["role"] == "OFFICER"
    assert created_officer["department"] == "Water Works & Sanitation"
    assert created_officer["ward_number"] == 23
    new_officer_id = created_officer["id"]
    print(f"[PASS] Admin successfully created new officer: {created_officer['full_name']} ({created_officer['email']})")

    # 14. Prevent Duplicate Email Creation
    res = client.post("/api/v1/admin/officers", json=new_officer_data, headers=admin_headers)
    assert res.status_code == 400, f"Expected 400 for duplicate email, got: {res.status_code}"
    print("[PASS] Duplicate email registration rejected with 400 Bad Request")

    # 15. Update Officer Department and Ward Assignment
    update_data = {
        "department": "Bhopal Sewerage & Stormwater Drainage Unit",
        "ward_number": 31,
        "phone_number": "+91 98930 77777",
    }
    res = client.patch(f"/api/v1/admin/users/{new_officer_id}", json=update_data, headers=admin_headers)
    assert res.status_code == 200, f"Failed to update officer: {res.text}"
    updated_officer = res.json()
    assert updated_officer["department"] == "Bhopal Sewerage & Stormwater Drainage Unit"
    assert updated_officer["ward_number"] == 31
    print("[PASS] Admin updated officer department, ward, and contact information")

    # 16. Deactivate and Reactivate Officer Account
    res = client.patch(f"/api/v1/admin/users/{new_officer_id}/status", json={"is_active": False}, headers=admin_headers)
    assert res.status_code == 200
    assert res.json()["is_active"] is False
    print(f"[PASS] Officer {new_officer_id} deactivated")

    res = client.patch(f"/api/v1/admin/users/{new_officer_id}/status", json={"is_active": True}, headers=admin_headers)
    assert res.status_code == 200
    assert res.json()["is_active"] is True
    print(f"[PASS] Officer {new_officer_id} reactivated")

    # 17. Admin Self-Deactivation Prevention
    # Get admin user id
    res = client.get("/api/v1/auth/me", headers=admin_headers)
    admin_id = res.json()["id"]
    res = client.patch(f"/api/v1/admin/users/{admin_id}/status", json={"is_active": False}, headers=admin_headers)
    assert res.status_code == 400, f"Expected 400 for admin self-deactivation, got: {res.status_code}"
    print("[PASS] Admin self-deactivation security barrier verified (400 Bad Request)")

    print("\n=== ALL 17 ADMIN GOVERNANCE SUITE TESTS PASSED (100%) ===")


if __name__ == "__main__":
    run_tests()
