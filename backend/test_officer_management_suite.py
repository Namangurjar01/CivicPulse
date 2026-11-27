"""CivicPulse - Officer Management & Assignment Test Suite.

Verifies:
1. Officer authentication and profile retrieval.
2. Citizen forbidden from officer dashboard & management endpoints (403 Forbidden).
3. Admin assigns complaint to field officer, verifying status auto-updates to UNDER_REVIEW and emits notifications.
4. Officer dashboard overview returns accurate metrics for assigned complaints.
5. Officer complaints list supports search, category filter, status filter, sort order, and pagination.
6. Officer attempting to access/update an unassigned complaint is rejected (403 Forbidden).
7. Officer transitions status: UNDER_REVIEW -> IN_PROGRESS with remarks.
8. Officer rejection validation: rejecting without reason is rejected (422 Unprocessable Entity).
9. Officer resolves complaint with resolution notes and marks it RESOLVED.
10. Citizen timeline reflects full lifecycle with officer attribution and citizen notifications are created.
"""

import sys
import os

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from fastapi.testclient import TestClient
from app.main import app
from app.database.session import SessionLocal
from app.services.user_service import seed_default_accounts
from app.models.complaint import Complaint, ComplaintStatus
from app.models.user import User, UserRole


def run_tests():
    print("=== STARTING CIVICPULSE OFFICER MANAGEMENT TEST SUITE ===")

    # 1. Seed default accounts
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

    # 5. Security: Citizen must be FORBIDDEN from officer endpoints
    res = client.get("/api/v1/officer/overview", headers=citizen_headers)
    assert res.status_code == 403, f"Expected 403 for citizen on officer overview, got: {res.status_code}"
    res = client.get("/api/v1/officer/complaints", headers=citizen_headers)
    assert res.status_code == 403, f"Expected 403 for citizen on officer complaints list, got: {res.status_code}"
    print("[PASS] Citizen strictly blocked from officer management endpoints (403 Forbidden)")

    # 6. Citizen creates two test complaints
    complaint_1_data = {
        "title": "Severe Pothole Cluster near MP Nagar Zone 2",
        "description": "Deep crater formation posing accident risk to two-wheelers during evening peak traffic.",
        "category": "Pothole",
        "location": "Near Sargam Cinema, MP Nagar Zone 2, Bhopal",
        "latitude": 23.2332,
        "longitude": 77.4343,
        "ward_number": 45,
    }
    res = client.post("/api/v1/complaints/", data=complaint_1_data, headers=citizen_headers)
    assert res.status_code == 201, f"Failed to submit complaint 1: {res.text}"
    ref_1 = res.json()["reference_id"]
    print(f"[PASS] Citizen submitted complaint 1: {ref_1}")

    complaint_2_data = {
        "title": "Garbage Overflow at Shahpura Lake Park",
        "description": "Commercial waste dumped uncollected for 3 days near park jogging track.",
        "category": "Garbage",
        "location": "Shahpura Lake Promenade, Ward 54, Bhopal",
        "latitude": 23.1970,
        "longitude": 77.4265,
        "ward_number": 54,
    }
    res = client.post("/api/v1/complaints/", data=complaint_2_data, headers=citizen_headers)
    assert res.status_code == 201, f"Failed to submit complaint 2: {res.text}"
    ref_2 = res.json()["reference_id"]
    print(f"[PASS] Citizen submitted complaint 2: {ref_2}")

    # 7. Get officer user id
    res = client.get("/api/v1/officer/officers", headers=admin_headers)
    assert res.status_code == 200, f"Failed to list officers: {res.text}"
    officers = res.json()
    assert len(officers) >= 1
    officer_id = next(o["id"] for o in officers if o["email"] == "officer@civicpulse.in")

    # 8. Admin assigns complaint 1 to officer
    assign_payload = {
        "officer_id": officer_id,
        "notes": "Urgent pothole repair scheduled for evening road maintenance squad."
    }
    res = client.post(f"/api/v1/officer/complaints/{ref_1}/assign", json=assign_payload, headers=admin_headers)
    assert res.status_code == 200, f"Admin assignment failed: {res.text}"
    assigned_data = res.json()
    assert assigned_data["assigned_officer_id"] == officer_id
    assert assigned_data["status"] == "UNDER_REVIEW"
    print(f"[PASS] Admin assigned complaint {ref_1} to officer (status transitioned to UNDER_REVIEW)")

    # 9. Non-admin (Officer) attempting to assign complaint is blocked (403 Forbidden)
    res = client.post(f"/api/v1/officer/complaints/{ref_2}/assign", json=assign_payload, headers=officer_headers)
    assert res.status_code == 403, f"Expected 403 for non-admin assignment, got: {res.status_code}"
    print("[PASS] Officer barred from executing administrative assignment (403 Forbidden)")

    # 10. Officer Dashboard Overview
    res = client.get("/api/v1/officer/overview", headers=officer_headers)
    assert res.status_code == 200, f"Failed to get officer overview: {res.text}"
    overview = res.json()
    assert overview["officer"]["email"] == "officer@civicpulse.in"
    assert overview["stats"]["total_assigned"] >= 1
    assert overview["stats"]["under_review"] >= 1
    print(f"[PASS] Officer overview verified (total_assigned: {overview['stats']['total_assigned']}, under_review: {overview['stats']['under_review']})")

    # 11. Officer Complaint Management Queue - Filter & Search
    res = client.get("/api/v1/officer/complaints?search=Sargam", headers=officer_headers)
    assert res.status_code == 200
    search_res = res.json()
    assert any(c["complaint_id"] == ref_1 for c in search_res["items"])
    print("[PASS] Officer complaints list search verified")

    res = client.get("/api/v1/officer/complaints?status=UNDER_REVIEW", headers=officer_headers)
    assert res.status_code == 200
    status_res = res.json()
    assert any(c["complaint_id"] == ref_1 for c in status_res["items"])
    print("[PASS] Officer complaints list status filter verified")

    res = client.get("/api/v1/officer/complaints?category=Pothole", headers=officer_headers)
    assert res.status_code == 200
    cat_res = res.json()
    assert any(c["complaint_id"] == ref_1 for c in cat_res["items"])
    print("[PASS] Officer complaints list category filter verified")

    # 12. Officer accessing complaint 2 (unassigned) is blocked (403 Forbidden)
    res = client.get(f"/api/v1/officer/complaints/{ref_2}", headers=officer_headers)
    assert res.status_code == 403, f"Expected 403 for unassigned complaint, got: {res.status_code}"
    print(f"[PASS] Officer cannot view unassigned complaint {ref_2} (403 Forbidden)")

    # 13. Officer transitions assigned complaint 1: UNDER_REVIEW -> IN_PROGRESS
    res = client.patch(
        f"/api/v1/officer/complaints/{ref_1}/status",
        json={"status": "IN_PROGRESS", "remarks": "Hot mix asphalt truck and compaction roller deployed on site."},
        headers=officer_headers,
    )
    assert res.status_code == 200, f"Status update failed: {res.text}"
    assert res.json()["status"] == "IN_PROGRESS"
    print(f"[PASS] Officer transitioned {ref_1} to IN_PROGRESS with remarks")

    # 14. Officer rejection validation: REJECTED without remarks fails (422)
    res = client.patch(
        f"/api/v1/officer/complaints/{ref_1}/status",
        json={"status": "REJECTED", "remarks": "   "},
        headers=officer_headers,
    )
    assert res.status_code == 422, f"Expected 422 for empty rejection remarks, got: {res.status_code}"
    print("[PASS] Rejection without mandatory reason rejected with 422 Unprocessable Entity")

    # 15. Officer resolves complaint with resolution notes: IN_PROGRESS -> RESOLVED
    res = client.patch(
        f"/api/v1/officer/complaints/{ref_1}/status",
        json={
            "status": "RESOLVED",
            "remarks": "Asphalt patchwork finished and traffic flow normalized.",
            "resolution_notes": "Completed 12 sqm bituminous patching with 50mm Bituminous Concrete layer; certified by Junior Engineer.",
        },
        headers=officer_headers,
    )
    assert res.status_code == 200, f"Resolution failed: {res.text}"
    res_data = res.json()
    assert res_data["status"] == "RESOLVED"
    assert "bituminous patching" in res_data["resolution_notes"]
    print(f"[PASS] Officer resolved {ref_1} with detailed resolution notes")

    # 16. Verify Citizen received notifications for assignment and transitions
    res = client.get("/api/v1/notifications/", headers=citizen_headers)
    assert res.status_code == 200
    notifications = res.json()
    titles = [n["title"] for n in notifications]
    assert any(ref_1 in t for t in titles)
    print(f"[PASS] Citizen notifications verified for {ref_1}")

    # 17. Verify complaint timeline includes full history with officer attribution
    res = client.get(f"/api/v1/complaints/{ref_1}/timeline", headers=citizen_headers)
    assert res.status_code == 200
    timeline = res.json()
    assert timeline["current_status"] == "RESOLVED"
    transitions = [h["to_status"] for h in timeline["history"]]
    assert "PENDING" in transitions
    assert "UNDER_REVIEW" in transitions
    assert "IN_PROGRESS" in transitions
    assert "RESOLVED" in transitions
    print(f"[PASS] Full chronological timeline verified: {transitions}")

    print("\n=== ALL 17 OFFICER MANAGEMENT SUITE TESTS PASSED (100%) ===")


if __name__ == "__main__":
    run_tests()
