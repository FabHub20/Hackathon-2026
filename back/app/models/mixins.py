from datetime import datetime

from sqlalchemy import CheckConstraint, String
from sqlalchemy.orm import Mapped, mapped_column


class AccessLinkMixin:
    """Personal expiring link for people without an account; only the SHA-256 hash is stored."""

    access_token_hash: Mapped[str | None] = mapped_column(String(64), unique=True)
    access_token_expires_at: Mapped[datetime | None]


def access_link_check() -> CheckConstraint:
    return CheckConstraint(
        "(access_token_hash IS NULL) = (access_token_expires_at IS NULL)",
        name="access_link_complete",
    )
