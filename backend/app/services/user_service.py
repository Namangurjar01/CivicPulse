"""CivicPulse - User Service and Database Operations.

Encapsulates user querying, creation with bcrypt password hashing,
authentication verification, and seed demo accounts.
"""

from typing import Optional
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import get_password_hash, verify_password
from app.models.user import User, UserRole
from app.schemas.user import UserCreate


def get_user_by_email(db: Session, email: str) -> Optional[User]:
    """Retrieve a user by their registered email address (case-insensitive)."""
    normalized_email = email.strip().lower()
    stmt = select(User).where(User.email == normalized_email)
    return db.execute(stmt).scalar_one_or_none()


def get_user_by_id(db: Session, user_id: int) -> Optional[User]:
    """Retrieve a user by their primary key ID."""
    stmt = select(User).where(User.id == user_id)
    return db.execute(stmt).scalar_one_or_none()


def create_user(db: Session, user_in: UserCreate, override_role: Optional[UserRole] = None) -> User:
    """Create a new user with salted bcrypt password hash."""
    role = override_role if override_role else (user_in.role or UserRole.CITIZEN)
    db_user = User(
        full_name=user_in.full_name.strip(),
        email=user_in.email.strip().lower(),
        hashed_password=get_password_hash(user_in.password),
        role=role,
        phone_number=user_in.phone_number.strip() if user_in.phone_number else None,
        ward_number=user_in.ward_number,
        department=user_in.department.strip() if user_in.department else None,
        is_active=True,
    )
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user


def authenticate_user(db: Session, email: str, password: str) -> Optional[User]:
    """Verify user credentials against the stored bcrypt hash."""
    user = get_user_by_email(db, email)
    if not user:
        return None
    if not verify_password(password, user.hashed_password):
        return None
    return user


def seed_default_accounts(db: Session) -> None:
    """Seed default demonstration accounts for testing RBAC if they do not exist."""
    seeds = [
        {
            "full_name": "Municipal Administrator",
            "email": "admin@civicpulse.in",
            "password": "AdminPassword@123",
            "role": UserRole.ADMIN,
            "department": "Bhopal Municipal Corporation HQ",
            "ward_number": 1,
            "phone_number": "+91 755 270 0001",
        },
        {
            "full_name": "Ramesh Kumar (Field Engineer)",
            "email": "officer@civicpulse.in",
            "password": "OfficerPassword@123",
            "role": UserRole.OFFICER,
            "department": "Public Works (Roads & Drainage)",
            "ward_number": 45,
            "phone_number": "+91 98260 12345",
        },
        {
            "full_name": "Aarav Sharma (Bhopal Citizen)",
            "email": "citizen@civicpulse.in",
            "password": "CitizenPassword@123",
            "role": UserRole.CITIZEN,
            "ward_number": 23,
            "phone_number": "+91 94250 98765",
        },
    ]

    for seed in seeds:
        existing = get_user_by_email(db, seed["email"])
        if not existing:
            user_obj = User(
                full_name=seed["full_name"],
                email=seed["email"].lower(),
                hashed_password=get_password_hash(seed["password"]),
                role=seed["role"],
                department=seed.get("department"),
                ward_number=seed.get("ward_number"),
                phone_number=seed.get("phone_number"),
                is_active=True,
            )
            db.add(user_obj)
    db.commit()
