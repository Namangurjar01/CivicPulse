"""CivicPulse - User Pydantic Schemas.

Defines request/response data contracts for authentication, registration,
and profile management.
"""

from datetime import datetime
from typing import Optional
from pydantic import BaseModel, EmailStr, Field, field_validator

from app.models.user import UserRole


class UserBase(BaseModel):
    """Base shared user attributes."""
    email: EmailStr
    full_name: str = Field(..., min_length=2, max_length=100, description="Full legal or citizen name")
    phone_number: Optional[str] = Field(None, max_length=20, description="Mobile contact number")
    ward_number: Optional[int] = Field(None, ge=1, le=85, description="Bhopal Municipal Ward Number (1-85)")
    department: Optional[str] = Field(None, max_length=100, description="Municipal department if field officer")


class UserCreate(UserBase):
    """User registration schema."""
    password: str = Field(..., min_length=8, description="Account password (min 8 characters)")
    role: Optional[UserRole] = Field(default=UserRole.CITIZEN, description="Role: CITIZEN or OFFICER")

    @field_validator("role")
    @classmethod
    def validate_non_admin_registration(cls, value: Optional[UserRole]) -> Optional[UserRole]:
        """Prevent self-registration as ADMIN."""
        if value == UserRole.ADMIN:
            raise ValueError(
                "Direct registration as ADMIN is prohibited. Administrative roles must be designated by system administrators."
            )
        return value


class UserUpdate(BaseModel):
    """User profile update schema."""
    full_name: Optional[str] = Field(None, min_length=2, max_length=100)
    phone_number: Optional[str] = Field(None, max_length=20)
    ward_number: Optional[int] = Field(None, ge=1, le=85)
    department: Optional[str] = Field(None, max_length=100)
    password: Optional[str] = Field(None, min_length=8)


class UserOut(BaseModel):
    """Public user response schema (never exposes hashed password)."""
    id: int
    full_name: str
    email: EmailStr
    role: UserRole
    phone_number: Optional[str] = None
    ward_number: Optional[int] = None
    department: Optional[str] = None
    is_active: bool
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class LoginRequest(BaseModel):
    """Standard JSON login credentials."""
    email: EmailStr
    password: str


class Token(BaseModel):
    """JWT Bearer token response."""
    access_token: str
    token_type: str = "bearer"
    role: UserRole
    user: UserOut


class TokenPayload(BaseModel):
    """Decoded JWT payload."""
    sub: Optional[str] = None
    email: Optional[str] = None
    role: Optional[UserRole] = None
    exp: Optional[int] = None


class MessageResponse(BaseModel):
    """Generic informational message response."""
    message: str
    detail: Optional[str] = None
