"""Partnership follow-up by organizers: send a quote, record the payment."""

import uuid
from datetime import UTC, datetime

from fastapi import APIRouter, BackgroundTasks

from app.api.access_links import issue_link
from app.api.deps import CurrentUser, DbSession
from app.api.scope import authorized_scope
from app.core.errors import conflict, field_error
from app.models import Fair, PartnershipOffer, Sponsor, Sponsorship
from app.models.enums import PayableType, SponsorshipStatus
from app.schemas.payment import ReceivedPaymentCreate
from app.schemas.sponsor import SendQuoteBody, SendQuoteResponse, SponsorshipRead
from app.services.emails import localized, quote_email
from app.services.mailer import send_email
from app.services.payments import record_received_payment

router = APIRouter(tags=["sponsors"])

_PAID = (SponsorshipStatus.PAID, SponsorshipStatus.DISPLAYED)


@router.post("/sponsorships/{sponsorship_id}/send-quote", response_model=SendQuoteResponse)
def send_quote(
    sponsorship_id: uuid.UUID,
    body: SendQuoteBody,
    user: CurrentUser,
    db: DbSession,
    background: BackgroundTasks,
) -> SendQuoteResponse:
    """Set the quoted amount and e-mail it to the partner with a fresh personal link."""
    authorized_scope(db, user, Sponsorship, sponsorship_id)
    sponsorship = db.get_one(Sponsorship, sponsorship_id)
    if sponsorship.status == SponsorshipStatus.DECLINED:
        raise conflict("sponsorship_declined")
    if sponsorship.status in _PAID:
        raise conflict("already_paid")
    sponsor = db.get_one(Sponsor, sponsorship.sponsor_id)
    fair = db.get_one(Fair, sponsorship.fair_id)

    sponsorship.quote_amount = body.quote_amount
    sponsorship.status = SponsorshipStatus.QUOTED
    sponsorship.quote_sent_at = datetime.now(UTC)
    email = None
    if sponsor.email and sponsor.deleted_at is None:
        email = quote_email(
            to=sponsor.email,
            locale=body.locale,
            event=localized(fair.name, body.locale),
            amount=body.quote_amount,
            token=issue_link(sponsorship),
        )
    db.commit()
    if email is not None:
        background.add_task(send_email, email)
    return SendQuoteResponse(
        sponsorship=SponsorshipRead.model_validate(sponsorship), email_sent=email is not None
    )


@router.post("/sponsorships/{sponsorship_id}/payments", response_model=SponsorshipRead)
def record_sponsorship_payment(
    sponsorship_id: uuid.UUID, body: ReceivedPaymentCreate, user: CurrentUser, db: DbSession
) -> Sponsorship:
    """Record a cheque, transfer or cash payment; the amount defaults to the quote or offer."""
    scope = authorized_scope(db, user, Sponsorship, sponsorship_id)
    sponsorship = db.get_one(Sponsorship, sponsorship_id)
    if sponsorship.status == SponsorshipStatus.DECLINED:
        raise conflict("sponsorship_declined")
    if sponsorship.status in _PAID:
        raise conflict("already_paid")
    offer = db.get(PartnershipOffer, sponsorship.offer_id) if sponsorship.offer_id else None
    # Zero is a valid amount (in-kind help), so only a missing value falls through.
    candidates = (body.amount, sponsorship.quote_amount, offer.price if offer else None)
    amount = next((value for value in candidates if value is not None), None)
    if amount is None:
        raise field_error("amount", "missing")

    record_received_payment(
        db,
        organization_id=scope.organization_id,
        payable_type=PayableType.SPONSORSHIP,
        payable_id=sponsorship.id,
        amount=amount,
        method=body.method,
        reference=body.reference,
    )
    sponsorship.amount = amount
    sponsorship.status = SponsorshipStatus.PAID
    db.commit()
    return sponsorship
