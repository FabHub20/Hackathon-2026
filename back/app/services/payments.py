"""Online payment of entries, stands and partnerships through the hosted payment page."""

import uuid
from dataclasses import dataclass
from datetime import UTC, datetime
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.errors import conflict
from app.models import (
    ExhibitorRegistration,
    Fair,
    Organization,
    Payment,
    Sponsorship,
    VisitorBooking,
)
from app.models.enums import (
    BookingStatus,
    Locale,
    PayableType,
    PaymentMethod,
    PaymentStatus,
    RegistrationStatus,
    SponsorshipStatus,
)
from app.services.emails import LinkKind, localized
from app.services.klarna import (
    CheckoutOrder,
    MerchantUrls,
    PaymentProvider,
    SessionOutcome,
)

Payable = ExhibitorRegistration | Sponsorship | VisitorBooking

_KINDS: dict[PayableType, LinkKind] = {
    PayableType.REGISTRATION: LinkKind.REGISTRATION,
    PayableType.SPONSORSHIP: LinkKind.SPONSORSHIP,
    PayableType.BOOKING: LinkKind.BOOKING,
}

_LABELS: dict[PayableType, dict[Locale, str]] = {
    PayableType.REGISTRATION: {Locale.FR: "Stand", Locale.IT: "Stand", Locale.CO: "Stand"},
    PayableType.SPONSORSHIP: {
        Locale.FR: "Partenariat",
        Locale.IT: "Partenariato",
        Locale.CO: "Partenariatu",
    },
    PayableType.BOOKING: {Locale.FR: "Entrée", Locale.IT: "Ingresso", Locale.CO: "Entrata"},
}

# A registration is paid once it has been reviewed at least once, never when refused.
_UNPAYABLE_REGISTRATIONS = {
    RegistrationStatus.DRAFT,
    RegistrationStatus.REJECTED,
    RegistrationStatus.CANCELLED,
}


@dataclass(frozen=True)
class PaymentSummary:
    """What a personal-link page needs to show the pay button or the payment received."""

    enabled: bool
    amount_due: Decimal | None
    paid: bool


def payable_type_of(row: Payable) -> PayableType:
    if isinstance(row, VisitorBooking):
        return PayableType.BOOKING
    if isinstance(row, Sponsorship):
        return PayableType.SPONSORSHIP
    return PayableType.REGISTRATION


def _is_paid(db: Session, payable_type: PayableType, payable_id: uuid.UUID) -> bool:
    return (
        db.scalars(
            select(Payment.id).where(
                Payment.payable_type == payable_type,
                Payment.payable_id == payable_id,
                Payment.status == PaymentStatus.PAID,
            )
        ).first()
        is not None
    )


def amount_due(db: Session, row: Payable) -> Decimal | None:
    """Amount the person may pay online now, or None when nothing is to be paid."""
    if _is_paid(db, payable_type_of(row), row.id):
        return None
    amount: Decimal | None
    if isinstance(row, VisitorBooking):
        amount = row.amount if row.status == BookingStatus.PENDING else None
    elif isinstance(row, Sponsorship):
        amount = row.quote_amount if row.status == SponsorshipStatus.ACCEPTED else None
    else:
        amount = row.fee_amount if row.status not in _UNPAYABLE_REGISTRATIONS else None
    return amount if amount is not None and amount > 0 else None


def payment_summary(db: Session, row: Payable) -> PaymentSummary:
    return PaymentSummary(
        enabled=get_settings().payments_enabled,
        amount_due=amount_due(db, row),
        paid=_is_paid(db, payable_type_of(row), row.id),
    )


def _merchant_urls(kind: LinkKind, locale: Locale) -> MerchantUrls:
    base = get_settings().public_app_url.rstrip("/")
    page = f"{base}/{locale.value}/{kind.value}"
    return MerchantUrls(
        success=f"{page}?payment=success",
        cancel=f"{page}?payment=cancelled",
        failure=f"{page}?payment=failed",
        # Received by the front end, which forwards it to the API (the API is not public).
        status_update=f"{base}/api/payments/klarna" if base.startswith("https://") else None,
    )


def start_payment(db: Session, provider: PaymentProvider, row: Payable, locale: Locale) -> str:
    """Record a pending payment and open a hosted payment page; returns where to send the payer."""
    amount = amount_due(db, row)
    if amount is None:
        raise conflict("nothing_to_pay")
    payable_type = payable_type_of(row)
    fair = db.get_one(Fair, row.fair_id)
    organization = db.get_one(Organization, fair.organization_id)
    payment = Payment(
        organization_id=organization.id,
        payable_type=payable_type,
        payable_id=row.id,
        amount=amount,
        method=PaymentMethod.KLARNA,
        status=PaymentStatus.PENDING,
    )
    db.add(payment)
    db.flush()
    quantity = row.quantity if isinstance(row, VisitorBooking) else 1
    session = provider.create_session(
        CheckoutOrder(
            amount=amount,
            currency="EUR",
            country=organization.country,
            locale=locale,
            description=f"{_LABELS[payable_type][locale]} - {localized(fair.name, locale)}",
            quantity=quantity,
            reference=str(payment.id),
            urls=_merchant_urls(_KINDS[payable_type], locale),
        )
    )
    payment.provider_session_id = session.session_id
    db.commit()
    return session.redirect_url


def _payable(db: Session, payment: Payment) -> Payable | None:
    if payment.payable_type == PayableType.BOOKING:
        return db.get(VisitorBooking, payment.payable_id)
    if payment.payable_type == PayableType.SPONSORSHIP:
        return db.get(Sponsorship, payment.payable_id)
    if payment.payable_type == PayableType.REGISTRATION:
        return db.get(ExhibitorRegistration, payment.payable_id)
    return None


def _record_paid(db: Session, payment: Payment, order_id: str | None) -> None:
    payment.status = PaymentStatus.PAID
    payment.received_at = datetime.now(UTC)
    payment.reference = order_id
    row = _payable(db, payment)
    if isinstance(row, VisitorBooking) and row.status == BookingStatus.PENDING:
        row.status = BookingStatus.PAID
    elif isinstance(row, Sponsorship) and row.status == SponsorshipStatus.ACCEPTED:
        row.status = SponsorshipStatus.PAID
        row.amount = payment.amount


def sync_payment(db: Session, provider: PaymentProvider, payment: Payment) -> PaymentStatus:
    """Ask the provider where a pending payment stands and record the outcome."""
    if payment.status != PaymentStatus.PENDING or payment.provider_session_id is None:
        return payment.status
    state = provider.read_session(payment.provider_session_id)
    if state.outcome == SessionOutcome.PAID:
        _record_paid(db, payment, state.order_id)
    elif state.outcome == SessionOutcome.FAILED:
        payment.status = PaymentStatus.FAILED
    db.commit()
    return payment.status


def sync_pending_payments(db: Session, provider: PaymentProvider, row: Payable) -> None:
    pending = db.scalars(
        select(Payment).where(
            Payment.payable_type == payable_type_of(row),
            Payment.payable_id == row.id,
            Payment.method == PaymentMethod.KLARNA,
            Payment.status == PaymentStatus.PENDING,
        )
    ).all()
    for payment in pending:
        sync_payment(db, provider, payment)


def payment_by_session(db: Session, session_id: str) -> Payment | None:
    return db.scalars(
        select(Payment).where(Payment.provider_session_id == session_id)
    ).one_or_none()


def record_received_payment(
    db: Session,
    *,
    organization_id: uuid.UUID,
    payable_type: PayableType,
    payable_id: uuid.UUID,
    amount: Decimal,
    method: PaymentMethod,
    reference: str | None,
) -> Payment:
    """Add a payment already received; the caller updates the paid row and commits."""
    payment = Payment(
        organization_id=organization_id,
        payable_type=payable_type,
        payable_id=payable_id,
        amount=amount,
        method=method,
        reference=reference,
        status=PaymentStatus.PAID,
        received_at=datetime.now(UTC),
    )
    db.add(payment)
    return payment
