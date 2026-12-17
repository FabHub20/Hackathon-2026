"""Private site editor. Serialise the initial insert as well as subsequent revisions."""

from uuid import UUID

from fastapi import APIRouter
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import CurrentUser, DbSession
from app.api.scope import authorized_scope
from app.core.errors import conflict, not_found, unprocessable
from app.models import Site
from app.models.fair import MetricPlan
from app.schemas.metric import MetricDraft, MetricSnapshot

router = APIRouter(prefix="/sites/{site_id}/metric-plan", tags=["metric-plans"])


def _current(db: Session, site: Site) -> tuple[MetricPlan | None, MetricSnapshot]:
    saved = db.scalar(select(MetricPlan).where(MetricPlan.site_id == site.id))
    if saved is not None:
        return saved, MetricSnapshot(
            revision=saved.revision, document=MetricDraft.model_validate(saved.document)
        )
    if site.latitude is None or site.longitude is None or abs(site.latitude) > 85:
        raise unprocessable("missing_origin")
    draft = MetricDraft(
        version=1, lon=float(site.longitude), lat=float(site.latitude), areas=[], stands=[]
    )
    return None, MetricSnapshot(revision=0, document=draft)


@router.get("")
def get_plan(site_id: UUID, user: CurrentUser, db: DbSession) -> MetricSnapshot:
    authorized_scope(db, user, Site, site_id)
    return _current(db, db.get_one(Site, site_id))[1]


@router.put("")
def save_plan(
    site_id: UUID, body: MetricSnapshot, user: CurrentUser, db: DbSession
) -> MetricSnapshot:
    authorized_scope(db, user, Site, site_id)
    site = db.scalar(select(Site).where(Site.id == site_id).with_for_update())
    if not site:
        raise not_found()
    saved, current = _current(db, site)
    if current.revision != body.revision:
        raise conflict("plan_changed")
    if (current.document.lat, current.document.lon) != (body.document.lat, body.document.lon):
        raise conflict("origin_changed")
    if saved is None:
        saved = MetricPlan(site_id=site_id)
        db.add(saved)
    saved.revision = current.revision + 1
    saved.document = body.document.model_dump(mode="json")
    db.commit()
    return MetricSnapshot(revision=saved.revision, document=body.document)
