"""Volunteers of an organization: skills, availability per fair, overview and hours.

Every member is a volunteer. Members fill in their own skills and availability, and the other
organizers of the association can see and correct them.
"""

import uuid
from collections.abc import Sequence
from datetime import datetime, time, timedelta

from fastapi import APIRouter
from sqlalchemy import delete, select

from app.api.deps import CurrentUser, DbSession
from app.api.scope import Scope, authorized_scope, member_scope
from app.core.errors import field_error, not_found
from app.models import Availability, Fair, Membership, Organization, Skill, User, VolunteerSkill
from app.schemas.planning import (
    AvailabilitySlotRead,
    MemberAvailabilitiesUpdate,
    MemberSkillRead,
    MemberSkillsUpdate,
    VolunteerHoursRead,
    VolunteerOverview,
)
from app.services.schedule import volunteer_hours, volunteer_overview
from app.services.shift_suggestions import FAIR_TIME_ZONE
from app.services.volunteer_profile import member_skills, member_slots

router = APIRouter(tags=["volunteers"])

# Availability may start a little before the fair (set-up) and end a little after (tear-down).
AVAILABILITY_MARGIN = timedelta(days=2)


def _require_member(db: DbSession, organization_id: uuid.UUID, user_id: uuid.UUID) -> None:
    """404 unless the user is a live member of the organization."""
    found = db.execute(
        select(Membership.id)
        .join(User, User.id == Membership.user_id)
        .where(
            Membership.organization_id == organization_id,
            Membership.user_id == user_id,
            User.deleted_at.is_(None),
        )
    ).first()
    if found is None:
        raise not_found()


def _own_or_organized(
    db: DbSession,
    user: User,
    model: type[Organization] | type[Fair],
    row_id: uuid.UUID,
    member_id: uuid.UUID,
) -> Scope:
    """Volunteers edit their own skills and availability; organizers edit anyone's."""
    if member_id == user.id:
        return member_scope(db, user, model, row_id)
    return authorized_scope(db, user, model, row_id)


def _organization_skill_ids(db: DbSession, organization_id: uuid.UUID) -> set[uuid.UUID]:
    return set(db.scalars(select(Skill.id).where(Skill.organization_id == organization_id)))


@router.get("/organizations/{organization_id}/members/{user_id}/skills")
def readmember_skills(
    organization_id: uuid.UUID, user_id: uuid.UUID, user: CurrentUser, db: DbSession
) -> list[MemberSkillRead]:
    _own_or_organized(db, user, Organization, organization_id, user_id)
    _require_member(db, organization_id, user_id)
    return member_skills(db, organization_id, user_id)


@router.put("/organizations/{organization_id}/members/{user_id}/skills")
def replacemember_skills(
    organization_id: uuid.UUID,
    user_id: uuid.UUID,
    body: MemberSkillsUpdate,
    user: CurrentUser,
    db: DbSession,
) -> list[MemberSkillRead]:
    _own_or_organized(db, user, Organization, organization_id, user_id)
    _require_member(db, organization_id, user_id)
    allowed = _organization_skill_ids(db, organization_id)
    if any(item.skill_id not in allowed for item in body.skills):
        raise field_error("skills", "invalid_reference")
    # Skills of other organizations stay untouched.
    if allowed:
        db.execute(
            delete(VolunteerSkill).where(
                VolunteerSkill.user_id == user_id, VolunteerSkill.skill_id.in_(list(allowed))
            )
        )
    db.add_all(
        VolunteerSkill(user_id=user_id, skill_id=item.skill_id, level=item.level)
        for item in body.skills
    )
    db.commit()
    return member_skills(db, organization_id, user_id)


def _fair_window(fair: Fair) -> tuple[datetime, datetime]:
    first = datetime.combine(fair.start_date, time(0), tzinfo=FAIR_TIME_ZONE)
    last = datetime.combine(fair.end_date + timedelta(days=1), time(0), tzinfo=FAIR_TIME_ZONE)
    return first - AVAILABILITY_MARGIN, last + AVAILABILITY_MARGIN


@router.get(
    "/fairs/{fair_id}/members/{user_id}/availabilities",
    response_model=list[AvailabilitySlotRead],
)
def read_member_availabilities(
    fair_id: uuid.UUID, user_id: uuid.UUID, user: CurrentUser, db: DbSession
) -> Sequence[Availability]:
    scope = _own_or_organized(db, user, Fair, fair_id, user_id)
    _require_member(db, scope.organization_id, user_id)
    return member_slots(db, fair_id, user_id)


@router.put(
    "/fairs/{fair_id}/members/{user_id}/availabilities",
    response_model=list[AvailabilitySlotRead],
)
def replace_member_availabilities(
    fair_id: uuid.UUID,
    user_id: uuid.UUID,
    body: MemberAvailabilitiesUpdate,
    user: CurrentUser,
    db: DbSession,
) -> Sequence[Availability]:
    scope = _own_or_organized(db, user, Fair, fair_id, user_id)
    _require_member(db, scope.organization_id, user_id)
    fair = db.get_one(Fair, fair_id)
    earliest, latest = _fair_window(fair)
    if any(slot.starts_at < earliest or slot.ends_at > latest for slot in body.slots):
        raise field_error("slots", "outside_fair_dates")
    db.execute(
        delete(Availability).where(Availability.fair_id == fair_id, Availability.user_id == user_id)
    )
    db.add_all(
        Availability(
            fair_id=fair_id, user_id=user_id, starts_at=slot.starts_at, ends_at=slot.ends_at
        )
        for slot in body.slots
    )
    db.commit()
    return member_slots(db, fair_id, user_id)


@router.get("/fairs/{fair_id}/volunteers")
def list_fair_volunteers(
    fair_id: uuid.UUID, user: CurrentUser, db: DbSession
) -> list[VolunteerOverview]:
    authorized_scope(db, user, Fair, fair_id)
    return volunteer_overview(db, db.get_one(Fair, fair_id))


@router.get("/fairs/{fair_id}/volunteer-hours")
def read_volunteer_hours(
    fair_id: uuid.UUID, user: CurrentUser, db: DbSession
) -> VolunteerHoursRead:
    authorized_scope(db, user, Fair, fair_id)
    return volunteer_hours(db, db.get_one(Fair, fair_id))
