"""CivicPulse - Citizen Dashboard & Profile Test Suite.

Verifies:
1. Citizen overview endpoint (/api/v1/citizen/overview)
2. Role restriction on citizen endpoints (Officer token blocked with 403)
3. Profile retrieval and editing (/api/v1/citizen/profile)
4. Password change verification (/api/v1/citizen/change-password)
5. Re-authentication with updated credentials
"""

import sys
import os

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from fastapi.testclient import TestClient
from app.main import app
from app.database.session import SessionLocal
from app.services.user_service import seed_default_accounts

def run_tests():
    print("=== STARTING CIVICPULSE CITIZEN DASHBOARD & PROFILE TEST SUITE ===")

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
    auth_headers = {"Authorization": f"Bearer {citizen_token}"}
    print("[PASS] Citizen login succeeded")

    # 2. Login as Officer (for RBAC check)
    res = client.post("/api/v1/auth/login", json={
        "email": "officer@civicpulse.in",
        "password": "OfficerPassword@123"
    })
    assert res.status_code == 200
    officer_token = res.json()["access_token"]
    officer_headers = {"Authorization": f"Bearer {officer_token}"}

    # 3. Test Citizen Overview
    res = client.get("/api/v1/citizen/overview", headers=auth_headers)
    assert res.status_code == 200, f"Overview failed: {res.text}"
    overview = res.json()
    assert "citizen" in overview
    assert "stats" in overview
    stats = overview["stats"]
    assert stats["total_complaints"] >= 0
    assert stats["pending_complaints"] >= 0
    assert stats["in_progress_complaints"] >= 0
    assert stats["resolved_complaints"] >= 0
    assert "recent_complaints" in overview
    print("[PASS] GET /api/v1/citizen/overview returned dynamic metrics")

    # 4. Test RBAC: Officer cannot access Citizen Overview
    res = client.get("/api/v1/citizen/overview", headers=officer_headers)
    assert res.status_code == 403, f"Expected 403 for Officer accessing citizen overview, got {res.status_code}"
    print("[PASS] Officer blocked from /api/v1/citizen/overview (403 Forbidden)")

    # 5. Test Unauthenticated request
    res = client.get("/api/v1/citizen/overview")
    assert res.status_code == 401, f"Expected 401 Unauthorized, got {res.status_code}"
    print("[PASS] Unauthenticated request blocked (401 Unauthorized)")

    # 6. Test GET /profile
    res = client.get("/api/v1/citizen/profile", headers=auth_headers)
    assert res.status_code == 200
    profile = res.json()
    assert profile["email"] == "citizen@civicpulse.in"
    assert "hashed_password" not in profile
    print("[PASS] GET /api/v1/citizen/profile returned citizen profile safely")

    # 7. Test PUT /profile (Edit Name, Phone, Ward)
    update_payload = {
        "full_name": "Aarav Sharma (Bhopal Citizen)",
        "phone_number": "+91 94250 88888",
        "ward_number": 45
    }
    res = client.put("/api/v1/citizen/profile", json=update_payload, headers=auth_headers)
    assert res.status_code == 200, f"Profile update failed: {res.text}"
    updated = res.json()
    assert updated["phone_number"] == "+91 94250 88888"
    assert updated["ward_number"] == 45
    print("[PASS] PUT /api/v1/citizen/profile updated profile attributes")

    # 8. Test Change Password - Wrong Current Password
    res = client.post("/api/v1/citizen/change-password", json={
        "current_password": "WrongExistingPassword",
        "new_password": "NewCitizenPassword@456"
    }, headers=auth_headers)
    assert res.status_code == 400
    assert "Current password is incorrect" in res.json()["detail"]
    print("[PASS] Change password rejected wrong existing password (400 Bad Request)")

    # 9. Test Change Password - Short New Password (< 8 chars)
    res = client.post("/api/v1/citizen/change-password", json={
        "current_password": "CitizenPassword@123",
        "new_password": "short"
    }, headers=auth_headers)
    assert res.status_code in (400, 422)
    print("[PASS] Change password rejected weak/short password")

    # 10. Test Change Password - Valid Update
    res = client.post("/api/v1/citizen/change-password", json={
        "current_password": "CitizenPassword@123",
        "new_password": "NewCitizenPassword@456"
    }, headers=auth_headers)
    assert res.status_code == 200, f"Valid password change failed: {res.text}"
    print("[PASS] POST /api/v1/citizen/change-password updated password successfully")

    # 11. Test Login with New Password
    res = client.post("/api/v1/auth/login", json={
        "email": "citizen@civicpulse.in",
        "password": "NewCitizenPassword@456"
    })
    assert res.status_code == 200, f"Login with new password failed: {res.text}"
    new_token = res.json()["access_token"]
    print("[PASS] Successfully authenticated with new password")

    # Revert password back to original CitizenPassword@123 so other tests remain clean
    res = client.post("/api/v1/citizen/change-password", json={
        "current_password": "NewCitizenPassword@456",
        "new_password": "CitizenPassword@123"
    }, headers={"Authorization": f"Bearer {new_token}"})
    assert res.status_code == 200
    print("[PASS] Reset demo credentials back to CitizenPassword@123")

    print("\n========================================================")
    print("ALL CITIZEN DASHBOARD & PROFILE BACKEND CHECKS PASSED 100%!")
    print("========================================================")

if __name__ == "__main__":
    run_tests()
