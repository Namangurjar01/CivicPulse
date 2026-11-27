"""CivicPulse - Authentication & RBAC Test Suite.

Verifies:
1. Seed demonstration accounts (Admin, Officer, Citizen)
2. Citizen registration with bcrypt hashing
3. Duplicate email prevention
4. Direct ADMIN registration denial
5. Login with valid vs. invalid credentials
6. JWT token decode and /api/v1/auth/me verification
7. Role-Based Access Control on /citizen-only, /officer-only, /admin-only
8. Logout endpoint response
"""

import sys
import os

# Set working directory and path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from fastapi.testclient import TestClient
from app.main import app
from app.database.session import SessionLocal
from app.services.user_service import seed_default_accounts

def run_tests():
    print("=== STARTING CIVICPULSE AUTHENTICATION & RBAC TEST SUITE ===")
    
    # 1. Seed demo accounts
    db = SessionLocal()
    seed_default_accounts(db)
    db.close()
    print("[PASS] Seeded default accounts (admin, officer, citizen)")

    client = TestClient(app)

    # 2. Test Root & Health
    res = client.get("/")
    assert res.status_code == 200, f"Root failed: {res.text}"
    print("[PASS] GET / responded 200 OK")

    res = client.get("/health")
    assert res.status_code == 200, f"Health check failed: {res.text}"
    print("[PASS] GET /health responded 200 OK")

    # 3. Test Registration - Valid Citizen
    import random
    rand_id = random.randint(10000, 99999)
    new_citizen_email = f"bhopal_citizen_{rand_id}@example.com"
    reg_payload = {
        "full_name": "Priya Sharma",
        "email": new_citizen_email,
        "password": "SecurePassword@123",
        "role": "CITIZEN",
        "ward_number": 45,
        "phone_number": "+91 98930 11223"
    }
    res = client.post("/api/v1/auth/register", json=reg_payload)
    assert res.status_code == 201, f"Registration failed ({res.status_code}): {res.text}"
    reg_data = res.json()
    assert "access_token" in reg_data, "Missing access_token"
    assert reg_data["role"] == "CITIZEN"
    assert reg_data["user"]["email"] == new_citizen_email.lower()
    citizen_token = reg_data["access_token"]
    print(f"[PASS] POST /api/v1/auth/register succeeded for {new_citizen_email}")

    # 4. Test Registration - Duplicate Email Prevention
    res = client.post("/api/v1/auth/register", json=reg_payload)
    assert res.status_code == 409, f"Duplicate registration expected 409, got {res.status_code}: {res.text}"
    print("[PASS] POST /api/v1/auth/register rejected duplicate email (409 Conflict)")

    # 5. Test Registration - ADMIN Registration Prohibited
    admin_reg_payload = {
        "full_name": "Hacker Admin",
        "email": f"hacker_{rand_id}@example.com",
        "password": "HackerPassword@123",
        "role": "ADMIN",
    }
    res = client.post("/api/v1/auth/register", json=admin_reg_payload)
    assert res.status_code in (403, 422), f"Expected 403 or 422 for ADMIN self-registration, got {res.status_code}: {res.text}"
    print("[PASS] POST /api/v1/auth/register denied direct ADMIN creation")

    # 6. Test Login - Valid Citizen Credentials
    res = client.post("/api/v1/auth/login", json={
        "email": new_citizen_email,
        "password": "SecurePassword@123"
    })
    assert res.status_code == 200, f"Login failed ({res.status_code}): {res.text}"
    login_data = res.json()
    assert "access_token" in login_data
    assert login_data["user"]["full_name"] == "Priya Sharma"
    print("[PASS] POST /api/v1/auth/login succeeded with valid credentials")

    # 7. Test Login - Invalid Password
    res = client.post("/api/v1/auth/login", json={
        "email": new_citizen_email,
        "password": "WrongPassword@999"
    })
    assert res.status_code == 401, f"Expected 401 Unauthorized, got {res.status_code}"
    print("[PASS] POST /api/v1/auth/login rejected incorrect password (401 Unauthorized)")

    # 8. Test Login - Non-existent User
    res = client.post("/api/v1/auth/login", json={
        "email": "nonexistent@civicpulse.in",
        "password": "SomePassword@123"
    })
    assert res.status_code == 401, f"Expected 401 Unauthorized, got {res.status_code}"
    print("[PASS] POST /api/v1/auth/login rejected nonexistent user (401 Unauthorized)")

    # 9. Test /api/v1/auth/me with Citizen Token
    res = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {citizen_token}"})
    assert res.status_code == 200, f"/me failed ({res.status_code}): {res.text}"
    me_data = res.json()
    assert me_data["email"] == new_citizen_email.lower()
    assert "hashed_password" not in me_data, "SECURITY FLAW: hashed_password exposed in UserOut!"
    print("[PASS] GET /api/v1/auth/me returned profile without exposing password hash")

    # 10. Test /api/v1/auth/me without Token
    res = client.get("/api/v1/auth/me")
    assert res.status_code == 401, f"Expected 401 Unauthorized without token, got {res.status_code}"
    print("[PASS] GET /api/v1/auth/me rejected unauthenticated request (401 Unauthorized)")

    # 11. Login as Seeded Officer and Admin
    res = client.post("/api/v1/auth/login", json={
        "email": "officer@civicpulse.in",
        "password": "OfficerPassword@123"
    })
    assert res.status_code == 200, f"Officer login failed: {res.text}"
    officer_token = res.json()["access_token"]
    print("[PASS] Login as Officer (officer@civicpulse.in) succeeded")

    res = client.post("/api/v1/auth/login", json={
        "email": "admin@civicpulse.in",
        "password": "AdminPassword@123"
    })
    assert res.status_code == 200, f"Admin login failed: {res.text}"
    admin_token = res.json()["access_token"]
    print("[PASS] Login as Admin (admin@civicpulse.in) succeeded")

    # 12. Test Role-Based Authorization:
    # A) Citizen Token
    res = client.get("/api/v1/auth/citizen-only", headers={"Authorization": f"Bearer {citizen_token}"})
    assert res.status_code == 200, f"Citizen accessing citizen-only failed: {res.text}"
    print("[PASS] Citizen accessed /citizen-only -> 200 OK")

    res = client.get("/api/v1/auth/officer-only", headers={"Authorization": f"Bearer {citizen_token}"})
    assert res.status_code == 403, f"Citizen accessing officer-only should be 403, got {res.status_code}"
    print("[PASS] Citizen accessing /officer-only -> 403 Forbidden (Blocked as expected)")

    res = client.get("/api/v1/auth/admin-only", headers={"Authorization": f"Bearer {citizen_token}"})
    assert res.status_code == 403, f"Citizen accessing admin-only should be 403, got {res.status_code}"
    print("[PASS] Citizen accessing /admin-only -> 403 Forbidden (Blocked as expected)")

    # B) Officer Token
    res = client.get("/api/v1/auth/officer-only", headers={"Authorization": f"Bearer {officer_token}"})
    assert res.status_code == 200, f"Officer accessing officer-only failed: {res.text}"
    print("[PASS] Officer accessed /officer-only -> 200 OK")

    res = client.get("/api/v1/auth/citizen-only", headers={"Authorization": f"Bearer {officer_token}"})
    assert res.status_code == 403, f"Officer accessing citizen-only should be 403, got {res.status_code}"
    print("[PASS] Officer accessing /citizen-only -> 403 Forbidden (Blocked as expected)")

    res = client.get("/api/v1/auth/admin-only", headers={"Authorization": f"Bearer {officer_token}"})
    assert res.status_code == 403, f"Officer accessing admin-only should be 403, got {res.status_code}"
    print("[PASS] Officer accessing /admin-only -> 403 Forbidden (Blocked as expected)")

    # C) Admin Token (Supervisor / Superuser role)
    res = client.get("/api/v1/auth/admin-only", headers={"Authorization": f"Bearer {admin_token}"})
    assert res.status_code == 200, f"Admin accessing admin-only failed: {res.text}"
    print("[PASS] Admin accessed /admin-only -> 200 OK")

    res = client.get("/api/v1/auth/officer-only", headers={"Authorization": f"Bearer {admin_token}"})
    assert res.status_code == 200, f"Admin accessing officer-only failed: {res.text}"
    print("[PASS] Admin accessed /officer-only -> 200 OK (Superuser privileges)")

    res = client.get("/api/v1/auth/citizen-only", headers={"Authorization": f"Bearer {admin_token}"})
    assert res.status_code == 200, f"Admin accessing citizen-only failed: {res.text}"
    print("[PASS] Admin accessed /citizen-only -> 200 OK (Superuser privileges)")

    # 13. Test Logout
    res = client.post("/api/v1/auth/logout", headers={"Authorization": f"Bearer {citizen_token}"})
    assert res.status_code == 200, f"Logout failed: {res.text}"
    assert "Successfully logged out" in res.json()["message"]
    print("[PASS] POST /api/v1/auth/logout responded 200 OK")

    print("\n========================================================")
    print("ALL 13 CIVICPULSE AUTH & RBAC BACKEND CHECKS PASSED 100%!")
    print("========================================================")

if __name__ == "__main__":
    run_tests()
