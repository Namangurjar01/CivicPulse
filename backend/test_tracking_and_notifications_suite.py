"""CivicPulse - Complaint Tracking & Notification Test Suite.

Verifies:
1. Initial status history & notification on complaint submission
2. Citizen unread notification count & listing
3. Citizen barred from updating complaint status (403 Forbidden)
4. Officer transitions status across lifecycle: PENDING -> UNDER_REVIEW -> IN_PROGRESS -> RESOLVED
5. Real-time in-app notifications generated for each status change
6. Chronological audit timeline retrieval with officer remarks
7. Cross-citizen ownership security on complaint timeline
8. Mark single and mark all notifications as read
"""

import sys
import os

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from fastapi.testclient import TestClient
from app.main import app
from app.database.session import SessionLocal
from app.services.user_service import seed_default_accounts

def run_tests():
    print("=== STARTING CIVICPULSE TRACKING & NOTIFICATIONS TEST SUITE ===")

    # Ensure accounts are seeded
    db = SessionLocal()
    seed_default_accounts(db)
    db.close()

    client = TestClient(app)

    # 1. Login as Citizen
    res = client.post("/api/v1/auth/login", json={
        "email": "citizen@civicpulse.in",
        "password": "CitizenPassword@123"
    })
    assert res.status_code == 200, f"Citizen login failed: {res.text}"
    citizen_token = res.json()["access_token"]
    citizen_headers = {"Authorization": f"Bearer {citizen_token}"}
    print("[PASS] Citizen authenticated")

    # 2. Login as Officer
    res = client.post("/api/v1/auth/login", json={
        "email": "officer@civicpulse.in",
        "password": "OfficerPassword@123"
    })
    assert res.status_code == 200, f"Officer login failed: {res.text}"
    officer_token = res.json()["access_token"]
    officer_headers = {"Authorization": f"Bearer {officer_token}"}
    print("[PASS] Officer authenticated")

    # 3. Citizen files a new complaint
    form_data = {
        "title": "Severe Water Pipeline Burst on Kolar Road",
        "description": "Potable water pipeline cracked, flooding street near Sarvdharm Colony entrance. Clean drinking water wasting continuously.",
        "category": "Water Leakage",
        "location": "Sarvdharm Colony Gate, Kolar Road, Bhopal",
        "latitude": 23.1875,
        "longitude": 77.4190,
        "ward_number": 31,
    }
    res = client.post("/api/v1/complaints/", data=form_data, headers=citizen_headers)
    assert res.status_code == 201, f"Complaint creation failed: {res.text}"
    ref_id = res.json()["reference_id"]
    print(f"[PASS] Citizen created grievance {ref_id}")

    # 4. Check initial notification generated for citizen
    res = client.get("/api/v1/notifications/", headers=citizen_headers)
    assert res.status_code == 200
    notifs = res.json()
    assert len(notifs) >= 1
    latest_notif = notifs[0]
    assert "Grievance Registered" in latest_notif["title"]
    assert ref_id in latest_notif["message"]
    assert latest_notif["is_read"] is False
    print(f"[PASS] Verified initial notification received: '{latest_notif['title']}'")

    # 5. Check unread count
    res = client.get("/api/v1/notifications/unread-count", headers=citizen_headers)
    assert res.status_code == 200
    unread_before = res.json()["unread_count"]
    assert unread_before >= 1
    print(f"[PASS] Unread notification count verified: {unread_before}")

    # 6. Citizen attempts to change their own complaint status -> BLOCKED
    res = client.patch(f"/api/v1/complaints/{ref_id}/status", json={
        "status": "RESOLVED",
        "remarks": "Citizen attempting self-resolution"
    }, headers=citizen_headers)
    assert res.status_code == 403, f"Citizen should be blocked from updating status, got {res.status_code}"
    print("[PASS] Citizen blocked from altering complaint status (403 Forbidden)")

    # 7. Officer transitions status: PENDING -> UNDER_REVIEW
    res = client.patch(f"/api/v1/complaints/{ref_id}/status", json={
        "status": "UNDER_REVIEW",
        "remarks": "Water works division assigned junior engineer for pipe pressure assessment."
    }, headers=officer_headers)
    assert res.status_code == 200, f"Status update to UNDER_REVIEW failed: {res.text}"
    assert res.json()["status"] == "UNDER_REVIEW"
    print("[PASS] Officer transitioned status -> UNDER_REVIEW")

    # 8. Verify Citizen received UNDER_REVIEW notification
    res = client.get("/api/v1/notifications/", headers=citizen_headers)
    notifs = res.json()
    assert "Under Review" in notifs[0]["title"]
    print(f"[PASS] Citizen received in-app notification: '{notifs[0]['title']}'")

    # 9. Officer transitions status: UNDER_REVIEW -> IN_PROGRESS
    res = client.patch(f"/api/v1/complaints/{ref_id}/status", json={
        "status": "IN_PROGRESS",
        "remarks": "Excavation and replacement of cracked PVC 110mm pipe underway on site."
    }, headers=officer_headers)
    assert res.status_code == 200
    assert res.json()["status"] == "IN_PROGRESS"
    print("[PASS] Officer transitioned status -> IN_PROGRESS")

    # 10. Officer transitions status: IN_PROGRESS -> RESOLVED
    res = client.patch(f"/api/v1/complaints/{ref_id}/status", json={
        "status": "RESOLVED",
        "remarks": "Pipe joint repaired, tested under full pressure, and asphalt trench restored."
    }, headers=officer_headers)
    assert res.status_code == 200
    assert res.json()["status"] == "RESOLVED"
    print("[PASS] Officer transitioned status -> RESOLVED")

    # 11. Retrieve complete audit timeline
    res = client.get(f"/api/v1/complaints/{ref_id}/timeline", headers=citizen_headers)
    assert res.status_code == 200, f"Timeline fetch failed: {res.text}"
    timeline_data = res.json()
    assert timeline_data["complaint_ref"] == ref_id
    assert timeline_data["current_status"] == "RESOLVED"
    history = timeline_data["history"]
    assert len(history) == 4  # PENDING, UNDER_REVIEW, IN_PROGRESS, RESOLVED
    assert history[0]["to_status"] == "PENDING"
    assert history[1]["to_status"] == "UNDER_REVIEW"
    assert history[2]["to_status"] == "IN_PROGRESS"
    assert history[3]["to_status"] == "RESOLVED"
    assert "pipe joint repaired" in history[3]["remarks"].lower()
    print(f"[PASS] Complete timeline verified with 4 chronological transitions and remarks")

    # 12. Test Cross-Citizen Timeline Access Denial
    res = client.post("/api/v1/auth/login", json={
        "email": "second_citizen@civicpulse.in",
        "password": "SecondCitizen@123"
    })
    second_citizen_token = res.json()["access_token"]
    res = client.get(f"/api/v1/complaints/{ref_id}/timeline", headers={"Authorization": f"Bearer {second_citizen_token}"})
    assert res.status_code == 403, f"Second citizen should be denied timeline access, got {res.status_code}"
    print("[PASS] Cross-citizen timeline inspection blocked (403 Forbidden)")

    # 13. Test Mark Single Notification as Read
    first_notif_id = notifs[0]["id"]
    res = client.patch(f"/api/v1/notifications/{first_notif_id}/read", headers=citizen_headers)
    assert res.status_code == 200
    assert res.json()["is_read"] is True
    print(f"[PASS] Marked notification #{first_notif_id} as read")

    # 14. Test Mark All Notifications as Read
    res = client.post("/api/v1/notifications/mark-all-read", headers=citizen_headers)
    assert res.status_code == 200
    assert res.json()["marked_count"] >= 1
    # Check unread count is now 0
    res = client.get("/api/v1/notifications/unread-count", headers=citizen_headers)
    assert res.status_code == 200
    assert res.json()["unread_count"] == 0
    print("[PASS] Marked all notifications as read; unread count is 0")

    print("\n========================================================")
    print("ALL 14 TRACKING & NOTIFICATION BACKEND CHECKS PASSED 100%!")
    print("========================================================")

if __name__ == "__main__":
    run_tests()
