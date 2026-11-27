"""CivicPulse - Authentication & User Endpoints.

Implements registration, login, JWT token issuance, current user inspection,
logout handling, and role-based test endpoints.
"""

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session

from app.api.deps import (
    get_db,
    get_current_active_user,
    require_citizen,
    require_officer,
    require_admin,
)
from app.core.security import create_access_token
from app.models.user import User, UserRole
from app.schemas.user import (
    UserCreate,
    UserOut,
    LoginRequest,
    Token,
    MessageResponse,
)
from app.services.user_service import (
    get_user_by_email,
    create_user,
    authenticate_user,
    seed_default_accounts,
)

router = APIRouter()


@router.post(
    "/register",
    response_model=Token,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new citizen or officer account",
    description="Registers a user account with hashed password. Direct registration as ADMIN is prohibited.",
)
def register(
    user_in: UserCreate,
    db: Session = Depends(get_db),
):
    """Register a new user account and return a signed JWT access token."""
    # Enforce role isolation: public registration is strictly restricted to citizen accounts
    if user_in.role and user_in.role != UserRole.CITIZEN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Public registration is restricted to citizen accounts only. Field Officers and Administrators must be provisioned by Municipal Administration.",
        )

    # Check for existing email
    existing_user = get_user_by_email(db, email=user_in.email)
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email address is already registered.",
        )

    # Create user with bcrypt password hash
    user = create_user(db, user_in=user_in)

    # Issue JWT token
    token_data = {
        "sub": str(user.id),
        "email": user.email,
        "role": user.role.value,
    }
    access_token = create_access_token(data=token_data)

    return Token(
        access_token=access_token,
        token_type="bearer",
        role=user.role,
        user=UserOut.model_validate(user),
    )


@router.post(
    "/login",
    response_model=Token,
    summary="User login with email and password",
    description="Authenticates credentials and returns a signed JWT access token.",
)
def login(
    login_data: LoginRequest,
    db: Session = Depends(get_db),
):
    """Authenticate user with JSON credentials and return JWT access token."""
    user = authenticate_user(db, email=login_data.email, password=login_data.password)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is deactivated. Contact municipal administrator.",
        )

    token_data = {
        "sub": str(user.id),
        "email": user.email,
        "role": user.role.value,
    }
    access_token = create_access_token(data=token_data)

    return Token(
        access_token=access_token,
        token_type="bearer",
        role=user.role,
        user=UserOut.model_validate(user),
    )


@router.post(
    "/token",
    response_model=Token,
    summary="OAuth2-compatible token endpoint",
    description="Accepts OAuth2 password form for Swagger UI / OpenAPI authorization.",
)
def login_for_access_token(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db),
):
    """OAuth2 password form login handler for Swagger UI."""
    user = authenticate_user(db, email=form_data.username, password=form_data.password)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is deactivated.",
        )

    token_data = {
        "sub": str(user.id),
        "email": user.email,
        "role": user.role.value,
    }
    access_token = create_access_token(data=token_data)

    return Token(
        access_token=access_token,
        token_type="bearer",
        role=user.role,
        user=UserOut.model_validate(user),
    )


@router.get(
    "/me",
    response_model=UserOut,
    summary="Get current authenticated user profile",
    description="Returns the profile information for the token holder.",
)
def read_current_user(
    current_user: User = Depends(get_current_active_user),
):
    """Return the profile of the currently authenticated user."""
    return current_user


@router.post(
    "/logout",
    response_model=MessageResponse,
    summary="Logout current user",
    description="Confirms session termination for client-side token discard.",
)
def logout(
    current_user: User = Depends(get_current_active_user),
):
    """Acknowledge logout request; client clears the stored JWT."""
    return MessageResponse(
        message="Successfully logged out.",
        detail=f"Session terminated for {current_user.email}. Discard stored access token.",
    )


@router.post(
    "/seed-demo-accounts",
    response_model=MessageResponse,
    summary="Seed demonstration accounts (Admin, Officer, Citizen)",
    description="Initializes baseline accounts for testing RBAC if not present.",
)
def seed_accounts(
    db: Session = Depends(get_db),
):
    """Seed demonstration accounts into the database."""
    seed_default_accounts(db)
    return MessageResponse(
        message="Demo accounts seeded successfully.",
        detail="Accounts created: admin@civicpulse.in, officer@civicpulse.in, citizen@civicpulse.in",
    )


# ---------------------------------------------------------------------------
# Role-Protected Test Endpoints
# ---------------------------------------------------------------------------

@router.get(
    "/citizen-only",
    response_model=MessageResponse,
    summary="Citizen-protected endpoint",
    description="Requires CITIZEN or ADMIN role.",
)
def test_citizen_access(
    current_user: User = Depends(require_citizen),
):
    """Endpoint accessible by citizens and administrators."""
    return MessageResponse(
        message="Citizen authorization verified.",
        detail=f"Hello {current_user.full_name} ({current_user.role.value}). You have access to citizen grievance features.",
    )


@router.get(
    "/officer-only",
    response_model=MessageResponse,
    summary="Officer-protected endpoint",
    description="Requires OFFICER or ADMIN role.",
)
def test_officer_access(
    current_user: User = Depends(require_officer),
):
    """Endpoint accessible by officers and administrators."""
    return MessageResponse(
        message="Officer authorization verified.",
        detail=f"Hello {current_user.full_name} ({current_user.role.value}). You have access to field officer queue features.",
    )


@router.get(
    "/admin-only",
    response_model=MessageResponse,
    summary="Admin-protected endpoint",
    description="Strictly requires ADMIN role.",
)
def test_admin_access(
    current_user: User = Depends(require_admin),
):
    """Endpoint accessible exclusively by system administrators."""
    return MessageResponse(
        message="Administrator authorization verified.",
        detail=f"Hello {current_user.full_name}. You have access to municipal system administration and user management.",
    )
