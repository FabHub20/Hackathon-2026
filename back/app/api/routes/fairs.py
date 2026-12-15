import uuid
from decimal import Decimal
from typing import Annotated

from fastapi import APIRouter, Query
from sqlalchemy import select

from app.api.deps import CurrentUser, DbSession
from app.api.scope import authorized_scope
from app.core.config import get_settings
from app.core.errors import not_found
from app.models import Fair, FairPricing
from app.schemas.fair import FairPricingRead, FairPricingWrite
from app.schemas.report import GrantReport
from app.services.grant_report import grant_report

router = APIRouter(tags=["fairs"])


@router.get("/fairs/{fair_id}/pricing", response_model=FairPricingRead)
def read_pricing(fair_id: uuid.UUID, user: CurrentUser, db: DbSession) -> FairPricing:
    authorized_scope(db, user, Fair, fair_id)
    pricing = db.scalars(select(FairPricing).where(FairPricing.fair_id == fair_id)).one_or_none()
    if pricing is None:
        raise not_found()
    return pricing


@router.put("/fairs/{fair_id}/pricing", response_model=FairPricingRead)
def write_pricing(
    fair_id: uuid.UUID, body: FairPricingWrite, user: CurrentUser, db: DbSession
) -> FairPricing:
    """Create or replace the fair's prices; existing registration fees are not recomputed."""
    authorized_scope(db, user, Fair, fair_id)
    pricing = db.scalars(select(FairPricing).where(FairPricing.fair_id == fair_id)).one_or_none()
    if pricing is None:
        pricing = FairPricing(fair_id=fair_id)
        db.add(pricing)
    for name, value in body.model_dump().items():
        setattr(pricing, name, value)
    db.commit()
    return pricing


@router.get("/fairs/{fair_id}/grant-report", tags=["grants"])
def read_grant_report(
    fair_id: uuid.UUID,
    user: CurrentUser,
    db: DbSession,
    hourly_rate: Annotated[Decimal | None, Query(ge=0, le=1000, decimal_places=2)] = None,
) -> GrantReport:
    """Budget, volunteer valuation and activity report of a fair, for grant applications."""
    authorized_scope(db, user, Fair, fair_id)
    rate = hourly_rate if hourly_rate is not None else get_settings().volunteer_hourly_rate
    return grant_report(db, db.get_one(Fair, fair_id), rate)
