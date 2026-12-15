"""Personal expiring links for account-free users: issue, e-mail and resolve them."""

from datetime import UTC, datetime, timedelta
from typing import Any

from fastapi import BackgroundTasks, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.routes.public_fairs import get_public_fair
from app.core.config import get_settings
from app.core.errors import conflict
from app.core.security import OpaqueToken, hash_opaque_token, new_opaque_token
from app.db.base import Entity
from app.models import Fair
from app.models.enums import FairStatus, Locale
from app.services.emails import LinkKind, localized, personal_link_email
from app.services.mailer import send_email


def issue_link(row: Any) -> OpaqueToken:
    """Replace the row's link: only the latest one sent works."""
    token = new_opaque_token(timedelta(days=get_settings().access_link_ttl_days))
    row.access_token_hash = token.hash
    row.access_token_expires_at = token.expires_at
    return token


def send_link(
    background: BackgroundTasks,
    *,
    to: str,
    kind: LinkKind,
    locale: Locale,
    fair: Fair,
    token: OpaqueToken,
) -> None:
    email = personal_link_email(
        to=to, kind=kind, locale=locale, event=localized(fair.name, locale), token=token
    )
    background.add_task(send_email, email)


def by_token[E: Entity](db: Session, model: type[E], token: str) -> E:
    table = model.__table__
    row = db.scalars(
        select(model).where(
            table.c.access_token_hash == hash_opaque_token(token),
            table.c.access_token_expires_at > datetime.now(UTC),
        )
    ).one_or_none()
    if row is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="link_invalid_or_expired")
    return row


def open_fair(db: Session, slug: str) -> Fair:
    """A fair taking part in public life: published and not archived."""
    fair = get_public_fair(db, slug)
    if fair.status == FairStatus.ARCHIVED:
        raise conflict("fair_closed")
    return fair
