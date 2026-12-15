"""Visitor entry booking without an account."""

from datetime import UTC, datetime

from fastapi import APIRouter, BackgroundTasks, status

from app.api.access_links import by_token, issue_link, open_fair, send_link
from app.api.deps import AccessToken, DbSession, PublicFormGuard
from app.api.routes.public_fairs import fair_ref
from app.core.errors import conflict
from app.models import Fair, VisitorBooking
from app.schemas.public import Accepted, PublicBookingCreate, PublicBookingRead, PublicPayment
from app.services.emails import LinkKind
from app.services.payments import payment_summary
from app.services.pricing import booking_amount, booking_anonymize_after

router = APIRouter(prefix="/public", tags=["public"])


@router.post(
    "/fairs/{slug}/bookings",
    status_code=status.HTTP_202_ACCEPTED,
    dependencies=[PublicFormGuard],
)
def book_entry(
    slug: str, body: PublicBookingCreate, db: DbSession, background: BackgroundTasks
) -> Accepted:
    """Reserve entries; the booking stays pending until it is paid."""
    if body.fax_number:
        return Accepted()
    fair = open_fair(db, slug)
    if fair.end_date < datetime.now(UTC).date():
        raise conflict("fair_closed")
    booking = VisitorBooking(
        fair_id=fair.id,
        full_name=body.full_name,
        email=body.email,
        quantity=body.quantity,
        amount=booking_amount(db, fair.id, body.quantity),
        locale=body.locale,
        consent_at=datetime.now(UTC),
        anonymize_after=booking_anonymize_after(db, fair.id),
    )
    token = issue_link(booking)
    db.add(booking)
    db.commit()
    send_link(
        background, to=body.email, kind=LinkKind.BOOKING, locale=body.locale, fair=fair, token=token
    )
    return Accepted()


@router.get("/bookings/me")
def read_my_booking(token: AccessToken, db: DbSession) -> PublicBookingRead:
    booking = by_token(db, VisitorBooking, token)
    return PublicBookingRead(
        fair=fair_ref(db.get_one(Fair, booking.fair_id)),
        full_name=booking.full_name,
        quantity=booking.quantity,
        amount=booking.amount,
        status=booking.status,
        created_at=booking.created_at,
        payment=PublicPayment.model_validate(payment_summary(db, booking)),
    )
