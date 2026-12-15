import uuid
from datetime import date, timedelta
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.errors import unprocessable
from app.models import Fair, FairPricing

CENT = Decimal("0.01")


def _pricing(db: Session, fair_id: uuid.UUID) -> FairPricing | None:
    return db.scalars(select(FairPricing).where(FairPricing.fair_id == fair_id)).one_or_none()


def registration_fee(
    db: Session, fair_id: uuid.UUID, linear_meters: Decimal, needs_electricity: bool
) -> Decimal | None:
    """base_fee + max(0, metres - base_metres) x extra_meter_fee (+ electricity if needed).

    None while the fair has no pricing yet. The electricity fee only applies to exhibitors
    who need electricity (it is 0 in 2027, when electricity is included).
    """
    pricing = _pricing(db, fair_id)
    if pricing is None:
        return None
    extra_meters = max(Decimal(0), linear_meters - pricing.base_meters)
    fee = pricing.base_fee + extra_meters * pricing.extra_meter_fee
    if needs_electricity:
        fee += pricing.electricity_fee
    return fee.quantize(CENT)


def booking_amount(db: Session, fair_id: uuid.UUID, quantity: int) -> Decimal:
    pricing = _pricing(db, fair_id)
    if pricing is None:
        raise unprocessable("fair_pricing_missing")
    return (pricing.entry_fee * quantity).quantize(CENT)


def booking_anonymize_after(db: Session, fair_id: uuid.UUID) -> date:
    end_date = db.execute(select(Fair.end_date).where(Fair.id == fair_id)).scalar_one()
    return end_date + timedelta(days=get_settings().booking_retention_days)
