"""Resend the personal links of account-free users."""

from typing import Any

from fastapi import APIRouter, BackgroundTasks, status
from sqlalchemy import select

from app.api.access_links import issue_link, send_link
from app.api.deps import DbSession, PublicFormGuard
from app.models import Exhibitor, ExhibitorRegistration, Fair, Sponsor, Sponsorship, VisitorBooking
from app.models.enums import FairStatus
from app.schemas.public import Accepted, AccessLinkResend
from app.services.emails import LinkKind

router = APIRouter(prefix="/public", tags=["public"])

_RESEND_LIMIT = 5


@router.post(
    "/access-links/resend",
    status_code=status.HTTP_202_ACCEPTED,
    dependencies=[PublicFormGuard],
)
def resend_link(body: AccessLinkResend, db: DbSession, background: BackgroundTasks) -> Accepted:
    """Send a fresh link to the address on file; the answer never says whether one exists."""
    if body.fax_number:
        return Accepted()
    fair = db.scalars(select(Fair).where(Fair.slug == body.fair_slug)).one_or_none()
    if fair is None or fair.status == FairStatus.DRAFT:
        return Accepted()

    rows: list[Any]
    if body.kind == "registration":
        kind = LinkKind.REGISTRATION
        rows = list(
            db.scalars(
                select(ExhibitorRegistration)
                .join(Exhibitor, Exhibitor.id == ExhibitorRegistration.exhibitor_id)
                .where(
                    ExhibitorRegistration.fair_id == fair.id,
                    Exhibitor.email == body.email,
                    Exhibitor.deleted_at.is_(None),
                )
                .limit(_RESEND_LIMIT)
            )
        )
    elif body.kind == "sponsorship":
        kind = LinkKind.SPONSORSHIP
        rows = list(
            db.scalars(
                select(Sponsorship)
                .join(Sponsor, Sponsor.id == Sponsorship.sponsor_id)
                .where(
                    Sponsorship.fair_id == fair.id,
                    Sponsor.email == body.email,
                    Sponsor.deleted_at.is_(None),
                )
                .limit(_RESEND_LIMIT)
            )
        )
    else:
        kind = LinkKind.BOOKING
        rows = list(
            db.scalars(
                select(VisitorBooking)
                .where(VisitorBooking.fair_id == fair.id, VisitorBooking.email == body.email)
                .limit(_RESEND_LIMIT)
            )
        )

    tokens = [issue_link(row) for row in rows]
    db.commit()
    for token in tokens:
        send_link(background, to=body.email, kind=kind, locale=body.locale, fair=fair, token=token)
    return Accepted()
