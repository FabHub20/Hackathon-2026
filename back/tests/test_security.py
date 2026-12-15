from datetime import UTC, datetime, timedelta

import jwt
import pytest

from app.core.config import get_settings
from app.core.security import (
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)


def test_hashed_password_verifies_only_the_original() -> None:
    hashed = hash_password("correct horse battery staple")

    assert hashed != "correct horse battery staple"
    assert verify_password("correct horse battery staple", hashed)
    assert not verify_password("wrong password", hashed)


def test_access_token_round_trip_returns_subject() -> None:
    token = create_access_token("volunteer-42")

    assert decode_access_token(token) == "volunteer-42"


def test_expired_token_is_rejected() -> None:
    settings = get_settings()
    issued = datetime.now(UTC) - timedelta(hours=2)
    token = jwt.encode(
        {"sub": "volunteer-42", "iat": issued, "exp": issued + timedelta(hours=1)},
        settings.jwt_secret_key.get_secret_value(),
        algorithm=settings.jwt_algorithm,
    )

    with pytest.raises(jwt.ExpiredSignatureError):
        decode_access_token(token)


def test_token_signed_with_another_key_is_rejected() -> None:
    token = jwt.encode(
        {
            "sub": "attacker",
            "iat": datetime.now(UTC),
            "exp": datetime.now(UTC) + timedelta(hours=1),
        },
        "another-secret-key-that-is-long-enough-too",
        algorithm="HS256",
    )

    with pytest.raises(jwt.InvalidSignatureError):
        decode_access_token(token)


def test_unsigned_token_is_rejected() -> None:
    token = jwt.encode({"sub": "attacker"}, key=None, algorithm="none")

    with pytest.raises(jwt.InvalidTokenError):
        decode_access_token(token)
