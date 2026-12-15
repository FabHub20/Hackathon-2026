"""Platform-wide views for administrators, across every organization."""

from typing import Annotated

from fastapi import APIRouter, Query
from sqlalchemy import select

from app.api.deps import AdminUser, DbSession
from app.models import Fair, Organization
from app.schemas.fair import AdminFairRead

router = APIRouter(prefix="/admin", tags=["admin"])

_FAIR_COLUMNS = tuple(Fair.__table__.c.keys())


@router.get("/fairs")
def list_every_fair(
    _: AdminUser,
    db: DbSession,
    limit: Annotated[int, Query(ge=1, le=500)] = 100,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> list[AdminFairRead]:
    """Every fair of every organization, latest first."""
    rows = db.execute(
        select(Fair, Organization.name)
        .join(Organization, Organization.id == Fair.organization_id)
        .order_by(Fair.start_date.desc(), Fair.slug)
        .limit(limit)
        .offset(offset)
    ).all()
    return [
        AdminFairRead.model_validate(
            {**{name: getattr(fair, name) for name in _FAIR_COLUMNS}, "organization_name": org_name}
        )
        for fair, org_name in rows
    ]
