"""Visitor bookings handled by organizers: payment at the gate or by cheque, export."""

import uuid

from fastapi import APIRouter, Response
from sqlalchemy import select

from app.api.deps import CurrentUser, DbSession
from app.api.scope import authorized_scope
from app.core.errors import conflict
from app.models import Fair, VisitorBooking
from app.models.enums import BookingStatus, Locale, PayableType
from app.schemas.communication import BookingRead
from app.schemas.payment import ReceivedPaymentCreate
from app.services.csv_export import csv_text, decimal_cell
from app.services.payments import record_received_payment

router = APIRouter(tags=["communication"])

# Organizers open the file in a spreadsheet: columns and states read in their own language.
_EXPORT_HEADERS = {
    Locale.FR: ("Date", "Nom", "E-mail", "Entrées", "Montant (€)", "État", "Langue"),
    Locale.IT: ("Data", "Nome", "E-mail", "Ingressi", "Importo (€)", "Stato", "Lingua"),
    Locale.CO: ("Data", "Nome", "E-mail", "Entrate", "Somma (€)", "Statu", "Lingua"),
}
_STATUS_LABELS = {
    Locale.FR: {
        BookingStatus.PENDING: "En attente de paiement",
        BookingStatus.PAID: "Payée",
        BookingStatus.CANCELLED: "Annulée",
    },
    Locale.IT: {
        BookingStatus.PENDING: "In attesa di pagamento",
        BookingStatus.PAID: "Pagata",
        BookingStatus.CANCELLED: "Annullata",
    },
    Locale.CO: {
        BookingStatus.PENDING: "In attesa di pagamentu",
        BookingStatus.PAID: "Pagata",
        BookingStatus.CANCELLED: "Annullata",
    },
}
# Each language under its own name, as in the site's language switcher.
_LANGUAGE_NAMES = {Locale.FR: "Français", Locale.IT: "Italiano", Locale.CO: "Corsu"}


@router.post("/bookings/{booking_id}/payments", response_model=BookingRead)
def record_booking_payment(
    booking_id: uuid.UUID, body: ReceivedPaymentCreate, user: CurrentUser, db: DbSession
) -> VisitorBooking:
    scope = authorized_scope(db, user, VisitorBooking, booking_id)
    booking = db.get_one(VisitorBooking, booking_id)
    if booking.status == BookingStatus.CANCELLED:
        raise conflict("booking_cancelled")
    if booking.status == BookingStatus.PAID:
        raise conflict("already_paid")
    record_received_payment(
        db,
        organization_id=scope.organization_id,
        payable_type=PayableType.BOOKING,
        payable_id=booking.id,
        amount=booking.amount if body.amount is None else body.amount,
        method=body.method,
        reference=body.reference,
    )
    booking.status = BookingStatus.PAID
    db.commit()
    return booking


@router.get(
    "/fairs/{fair_id}/bookings/export",
    response_class=Response,
    responses={200: {"content": {"text/csv": {}}}},
)
def export_bookings(
    fair_id: uuid.UUID, user: CurrentUser, db: DbSession, locale: Locale = Locale.FR
) -> Response:
    """Every booking of the fair as CSV in the organizer's language; erased names and
    e-mails stay empty."""
    authorized_scope(db, user, Fair, fair_id)
    bookings = db.scalars(
        select(VisitorBooking)
        .where(VisitorBooking.fair_id == fair_id)
        .order_by(VisitorBooking.created_at)
    ).all()
    content = csv_text(
        _EXPORT_HEADERS[locale],
        (
            (
                booking.created_at.date().isoformat(),
                booking.full_name,
                booking.email,
                booking.quantity,
                decimal_cell(booking.amount),
                _STATUS_LABELS[locale][booking.status],
                _LANGUAGE_NAMES[booking.locale],
            )
            for booking in bookings
        ),
    )
    return Response(
        content,
        media_type="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": 'attachment; filename="bookings.csv"',
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
        },
    )
