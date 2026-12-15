import hashlib
import secrets
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

import jwt
from pwdlib import PasswordHash

from app.core.config import get_settings

password_hash = PasswordHash.recommended()

# Verified when the e-mail is unknown so that login time does not reveal which accounts exist.
_DUMMY_PASSWORD_HASH = password_hash.hash(secrets.token_urlsafe(16))


def hash_password(password: str) -> str:
    return password_hash.hash(password)


def verify_password(password: str, hashed_password: str) -> bool:
    return password_hash.verify(password, hashed_password)


def burn_password_check(password: str) -> None:
    password_hash.verify(password, _DUMMY_PASSWORD_HASH)


def create_access_token(subject: str) -> str:
    settings = get_settings()
    now = datetime.now(UTC)
    payload = {
        "sub": subject,
        "iat": now,
        "exp": now + timedelta(minutes=settings.access_token_expire_minutes),
    }
    return jwt.encode(
        payload, settings.jwt_secret_key.get_secret_value(), algorithm=settings.jwt_algorithm
    )


def decode_access_token(token: str) -> str:
    """Return the token subject; raise jwt.InvalidTokenError if the token is invalid or expired."""
    settings = get_settings()
    payload = jwt.decode(
        token,
        settings.jwt_secret_key.get_secret_value(),
        algorithms=[settings.jwt_algorithm],
        options={"require": ["sub", "exp", "iat"]},
    )
    subject: str = payload["sub"]
    return subject


@dataclass(frozen=True)
class OpaqueToken:
    """Random token sent to the person; only its hash is stored."""

    value: str
    hash: str
    expires_at: datetime


def hash_opaque_token(value: str) -> str:
    return hashlib.sha256(value.encode()).hexdigest()


def new_opaque_token(ttl: timedelta) -> OpaqueToken:
    value = secrets.token_urlsafe(32)
    return OpaqueToken(
        value=value, hash=hash_opaque_token(value), expires_at=datetime.now(UTC) + ttl
    )
