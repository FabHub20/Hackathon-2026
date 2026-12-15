"""Exhibitors exist once across organizations; organizers see those registered at their fairs."""

import uuid
from collections.abc import Sequence
from typing import Annotated

from fastapi import APIRouter, Query, Response, status
from sqlalchemy import Select, or_, select
from sqlalchemy.orm import Session

from app.api.crud import get_live, reject_nulls
from app.api.deps import AdminUser, CurrentUser, DbSession
from app.core.errors import forbidden, not_found
from app.models import (
    Exhibitor,
    ExhibitorQualityLabel,
    ExhibitorRegistration,
    Fair,
    Membership,
    User,
)
from app.models.enums import LegalIdType, MemberRole
from app.schemas.common import ReadModel
from app.schemas.exhibitor import (
    ExhibitorCreate,
    ExhibitorRead,
    ExhibitorUpdate,
    QualityLabelCreate,
    QualityLabelRead,
)
from app.services.legal_ids import apply_legal_id, normalize_legal_id
from app.services.privacy import anonymize_exhibitor

router = APIRouter(tags=["exhibitors"])


class ExhibitorMatch(ReadModel):
    id: uuid.UUID
    company_name: str


def _visible_ids(user: User) -> Select[uuid.UUID]:
    return (
        select(ExhibitorRegistration.exhibitor_id)
        .join(Fair, Fair.id == ExhibitorRegistration.fair_id)
        .join(Membership, Membership.organization_id == Fair.organization_id)
        .where(Membership.user_id == user.id, Membership.role == MemberRole.ORGANIZER)
    )


def _visible_exhibitor(db: Session, user: User, exhibitor_id: uuid.UUID) -> Exhibitor:
    exhibitor: Exhibitor = get_live(db, Exhibitor, exhibitor_id)
    if user.is_platform_admin:
        return exhibitor
    visible = db.execute(
        _visible_ids(user).where(ExhibitorRegistration.exhibitor_id == exhibitor_id)
    ).first()
    if visible is None:
        raise not_found()
    return exhibitor


def _ensure_organizer(db: Session, user: User) -> None:
    if user.is_platform_admin:
        return
    organizer = select(Membership.id).where(
        Membership.user_id == user.id, Membership.role == MemberRole.ORGANIZER
    )
    if db.scalars(organizer).first() is None:
        raise forbidden()


@router.get("/exhibitors", response_model=list[ExhibitorRead])
def list_exhibitors(
    user: CurrentUser,
    db: DbSession,
    search: Annotated[str | None, Query(max_length=100)] = None,
    limit: Annotated[int, Query(ge=1, le=500)] = 100,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> Sequence[Exhibitor]:
    statement = select(Exhibitor).where(Exhibitor.deleted_at.is_(None))
    if not user.is_platform_admin:
        statement = statement.where(Exhibitor.id.in_(_visible_ids(user)))
    if search:
        pattern = f"%{search.replace('%', r'\%').replace('_', r'\_')}%"
        statement = statement.where(
            or_(Exhibitor.company_name.ilike(pattern), Exhibitor.contact_name.ilike(pattern))
        )
    return db.scalars(statement.order_by(Exhibitor.company_name).limit(limit).offset(offset)).all()


@router.get("/exhibitors/lookup", response_model=list[ExhibitorMatch])
def lookup_exhibitor(
    user: CurrentUser,
    db: DbSession,
    legal_id_type: LegalIdType,
    legal_id: Annotated[str, Query(min_length=5, max_length=50)],
) -> Sequence[Exhibitor]:
    """Find an existing exhibitor by exact identifier before creating a duplicate.

    Only the name is returned: identifier and name are already public business data.
    """
    _ensure_organizer(db, user)
    return db.scalars(
        select(Exhibitor).where(
            Exhibitor.deleted_at.is_(None),
            Exhibitor.legal_id_type == legal_id_type,
            Exhibitor.legal_id == normalize_legal_id(legal_id, legal_id_type),
        )
    ).all()


@router.post("/exhibitors", response_model=ExhibitorRead, status_code=status.HTTP_201_CREATED)
def create_exhibitor(body: ExhibitorCreate, user: CurrentUser, db: DbSession) -> Exhibitor:
    _ensure_organizer(db, user)
    changes = body.model_dump()
    exhibitor = Exhibitor(**changes)
    apply_legal_id(exhibitor, changes, is_new=True)
    db.add(exhibitor)
    db.commit()
    return exhibitor


@router.get("/exhibitors/{exhibitor_id}", response_model=ExhibitorRead)
def read_exhibitor(exhibitor_id: uuid.UUID, user: CurrentUser, db: DbSession) -> Exhibitor:
    return _visible_exhibitor(db, user, exhibitor_id)


@router.patch("/exhibitors/{exhibitor_id}", response_model=ExhibitorRead)
def update_exhibitor(
    exhibitor_id: uuid.UUID, body: ExhibitorUpdate, user: CurrentUser, db: DbSession
) -> Exhibitor:
    exhibitor = _visible_exhibitor(db, user, exhibitor_id)
    changes = body.model_dump(exclude_unset=True)
    reject_nulls(Exhibitor, changes)
    for name, value in changes.items():
        setattr(exhibitor, name, value)
    apply_legal_id(exhibitor, changes, is_new=False)
    db.commit()
    return exhibitor


@router.delete("/exhibitors/{exhibitor_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_exhibitor(exhibitor_id: uuid.UUID, _: AdminUser, db: DbSession) -> Response:
    """Erasure request: the exhibitor is shared by organizations, so only an admin can do it."""
    anonymize_exhibitor(get_live(db, Exhibitor, exhibitor_id))
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/exhibitors/{exhibitor_id}/quality-labels", response_model=list[QualityLabelRead])
def list_quality_labels(
    exhibitor_id: uuid.UUID, user: CurrentUser, db: DbSession
) -> Sequence[ExhibitorQualityLabel]:
    _visible_exhibitor(db, user, exhibitor_id)
    return db.scalars(
        select(ExhibitorQualityLabel)
        .where(ExhibitorQualityLabel.exhibitor_id == exhibitor_id)
        .order_by(ExhibitorQualityLabel.label)
    ).all()


@router.post(
    "/exhibitors/{exhibitor_id}/quality-labels",
    response_model=QualityLabelRead,
    status_code=status.HTTP_201_CREATED,
)
def add_quality_label(
    exhibitor_id: uuid.UUID, body: QualityLabelCreate, user: CurrentUser, db: DbSession
) -> ExhibitorQualityLabel:
    _visible_exhibitor(db, user, exhibitor_id)
    label = ExhibitorQualityLabel(exhibitor_id=exhibitor_id, label=body.label)
    db.add(label)
    db.commit()
    return label


@router.delete("/exhibitor-quality-labels/{label_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_quality_label(label_id: uuid.UUID, user: CurrentUser, db: DbSession) -> Response:
    label = db.get(ExhibitorQualityLabel, label_id)
    if label is None:
        raise not_found()
    _visible_exhibitor(db, user, label.exhibitor_id)
    db.delete(label)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
