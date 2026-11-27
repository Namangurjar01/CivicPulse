"""CivicPulse - Security and Authentication Specification.

This module specifies the contracts for password hashing (using bcrypt/argon2)
and JSON Web Token (JWT) creation/verification for Role-Based Access Control (RBAC).
"""

from typing import Optional, Dict, Any


class SecurityServiceBlueprint:
    """Blueprint for authentication and cryptographic operations."""

    @staticmethod
    def verify_password(plain_password: str, hashed_password: str) -> bool:
        """Verify a plain password against the salted bcrypt hash."""
        raise NotImplementedError("Security implementation will be active in Part 2.")

    @staticmethod
    def get_password_hash(password: str) -> str:
        """Generate a salted hash for user credentials."""
        raise NotImplementedError("Security implementation will be active in Part 2.")

    @staticmethod
    def create_access_token(data: Dict[str, Any], expires_delta: Optional[int] = None) -> str:
        """Encode user claims, role, and expiration into a signed JWT."""
        raise NotImplementedError("Security implementation will be active in Part 2.")

    @staticmethod
    def decode_access_token(token: str) -> Dict[str, Any]:
        """Decode and validate JWT claims and signature."""
        raise NotImplementedError("Security implementation will be active in Part 2.")
