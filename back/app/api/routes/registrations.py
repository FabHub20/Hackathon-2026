"""Exhibitor registration workflow actions: stand suggestion, confirmation and missing docs."""

import uuid
from datetime import UTC, datetime

from fastapi import APIRouter, BackgroundTasks, Query
from sqlalchemy import select

from app.api.access_links import issue_link
from app.api.deps import CurrentUser, DbSession
from app.api.scope import authorized_scope, resolve_scope
from app.core.errors import conflict, field_error
from app.models import Exhibitor, ExhibitorRegistration, Fair, Site, Stand, Zone
from app.models.enums import RegistrationStatus, StandStatus
from app.schemas.exhibitor import (
    ConfirmStandBody,
    ConfirmStandResponse,
    RegistrationRead,
    RequestMissingBody,
    RequestMissingResponse,
    StandSuggestionRead,
)
from app.services.emails import (
    localized,
    missing_documents_email,
    stand_confirmed_email,
)
from app.services.mailer import send_email
from app.services.stand_suggestion import rank_stands_for_registration

router = APIRouter(tags=["exhibitors"])

_INACTIVE_STATUSES = (RegistrationStatus.REJECTED, RegistrationStatus.CANCELLED)


@router.get(
    "/registrations/{registration_id}/stand-suggestions",
    response_model=list[StandSuggestionRead],
)
def list_stand_suggestions(
    registration_id: uuid.UUID,
    user: CurrentUser,
    db: DbSession,
    limit: int = Query(default=10, ge=1, le=50),
) -> list[StandSuggestionRead]:
    authorized_scope(db, user, ExhibitorRegistration, registration_id)
    registration = db.get_one(ExhibitorRegistration, registration_id)
    return rank_stands_for_registration(db, registration, limit=limit)


@router.post(
    "/registrations/{registration_id}/suggest-stand",
    response_model=StandSuggestionRead,
)
def suggest_stand(
    registration_id: uuid.UUID,
    user: CurrentUser,
    db: DbSession,
) -> StandSuggestionRead:
    """Compute the best matching stand and store it as a suggestion awaiting confirmation."""
    authorized_scope(db, user, ExhibitorRegistration, registration_id)
    registration = db.get_one(ExhibitorRegistration, registration_id)
    candidates = rank_stands_for_registration(db, registration, limit=1)
    if not candidates:
        raise conflict("no_matching_stand")
    best = candidates[0]
    registration.stand_id = best.stand_id
    registration.stand_status = StandStatus.SUGGESTED
    registration.stand_assigned_by = None
    registration.stand_assigned_at = None
    db.commit()
    return best


@router.post(
    "/registrations/{registration_id}/confirm-stand",
    response_model=ConfirmStandResponse,
)
def confirm_stand(
    registration_id: uuid.UUID,
    body: ConfirmStandBody,
    user: CurrentUser,
    db: DbSession,
    background: BackgroundTasks,
) -> ConfirmStandResponse:
    """Confirm the registration, assign the stand, and e-mail the stand number to the exhibitor."""
    scope = authorized_scope(db, user, ExhibitorRegistration, registration_id)
    registration = db.get_one(ExhibitorRegistration, registration_id)
    stand_id = body.stand_id or registration.stand_id
    if stand_id is None:
        raise field_error("stand_id", "missing")

    stand_scope = resolve_scope(db, Stand, stand_id)
    if stand_scope is None or stand_scope.fair_id != scope.fair_id:
        raise field_error("stand_id", "invalid_reference")

    taken = db.scalar(
        select(ExhibitorRegistration.id).where(
            ExhibitorRegistration.stand_id == stand_id,
            ExhibitorRegistration.id != registration.id,
            ExhibitorRegistration.status.notin_(_INACTIVE_STATUSES),
        )
    )
    if taken is not None:
        raise conflict("stand_already_assigned")

    stand = db.get_one(Stand, stand_id)
    zone = db.get_one(Zone, stand.zone_id)
    site = db.get_one(Site, zone.site_id)
    fair = db.get_one(Fair, registration.fair_id)
    exhibitor = db.get_one(Exhibitor, registration.exhibitor_id)

    now = datetime.now(UTC)
    registration.stand_id = stand.id
    registration.stand_status = StandStatus.ASSIGNED
    registration.status = RegistrationStatus.CONFIRMED
    registration.validated_by = user.id
    registration.stand_assigned_by = user.id
    registration.stand_assigned_at = now

    email_sent = False
    if body.notify_exhibitor and exhibitor.email and exhibitor.deleted_at is None:
        token = issue_link(registration)
        email = stand_confirmed_email(
            to=exhibitor.email,
            locale=body.locale,
            event=localized(fair.name, body.locale),
            stand_number=stand.number,
            zone_name=localized(zone.name, body.locale),
            site_name=site.name,
            token=token,
        )
        email_sent = True
    else:
        email = None

    db.commit()
    if email is not None:
        background.add_task(send_email, email)

    return ConfirmStandResponse(
        registration=RegistrationRead.model_validate(registration),
        stand_number=stand.number,
        email_sent=email_sent,
    )


@router.post(
    "/registrations/{registration_id}/request-missing",
    response_model=RequestMissingResponse,
)
def request_missing_items(
    registration_id: uuid.UUID,
    body: RequestMissingBody,
    user: CurrentUser,
    db: DbSession,
    background: BackgroundTasks,
) -> RequestMissingResponse:
    """Mark a registration incomplete and e-mail the exhibitor what is missing with a fresh link."""
    authorized_scope(db, user, ExhibitorRegistration, registration_id)
    registration = db.get_one(ExhibitorRegistration, registration_id)
    fair = db.get_one(Fair, registration.fair_id)
    exhibitor = db.get_one(Exhibitor, registration.exhibitor_id)

    registration.status = RegistrationStatus.INCOMPLETE
    email_sent = False
    if exhibitor.email and exhibitor.deleted_at is None:
        token = issue_link(registration)
        email = missing_documents_email(
            to=exhibitor.email,
            locale=body.locale,
            event=localized(fair.name, body.locale),
            missing_items=body.missing_items,
            token=token,
        )
        email_sent = True
    else:
        email = None

    db.commit()
    if email is not None:
        background.add_task(send_email, email)

    return RequestMissingResponse(
        registration=RegistrationRead.model_validate(registration),
        email_sent=email_sent,
    )
