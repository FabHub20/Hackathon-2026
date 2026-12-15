"""Volunteers take a shift that still needs people, without waiting for an organizer.

Signing up is accepted at once: the organizer sees the person in the schedule and can still
remove them. A volunteer never takes a full shift, a past one, or one at the same time as
another of their shifts.
"""

import uuid
from datetime import datetime

from sqlalchemy import Select, func, select
from sqlalchemy.orm import Session

from app.core.errors import conflict, not_found
from app.models import (
    Fair,
    Membership,
    Organization,
    Shift,
    ShiftAssignment,
    Site,
    Skill,
    User,
    VolunteerSkill,
    Zone,
)
from app.models.enums import FairStatus, ShiftAssignmentStatus
from app.schemas.planning import OpenShiftRead
from app.services.schedule import ACTIVE_STATUSES

# Enough for any fair; keeps the phone page short.
MAX_OPEN_SHIFTS = 100


def _reachable_shifts(user: User, now: datetime) -> Select[Shift, Fair, Organization]:
    """Future shifts of the running fairs of the user's organizations."""
    return (
        select(Shift, Fair, Organization)
        .join(Fair, Fair.id == Shift.fair_id)
        .join(Organization, Organization.id == Fair.organization_id)
        .join(
            Membership,
            (Membership.organization_id == Organization.id) & (Membership.user_id == user.id),
        )
        .where(Shift.starts_at > now, Fair.status != FairStatus.ARCHIVED)
    )


def _active_count(db: Session, shift_id: uuid.UUID) -> int:
    count: int = (
        db.scalar(
            select(func.count(ShiftAssignment.id)).where(
                ShiftAssignment.shift_id == shift_id, ShiftAssignment.status.in_(ACTIVE_STATUSES)
            )
        )
        or 0
    )
    return count


def _busy_at(db: Session, user: User, shift: Shift) -> bool:
    """Whether the user already has an active shift overlapping this one."""
    overlapping = db.scalar(
        select(ShiftAssignment.id)
        .join(Shift, Shift.id == ShiftAssignment.shift_id)
        .where(
            ShiftAssignment.user_id == user.id,
            ShiftAssignment.status.in_(ACTIVE_STATUSES),
            Shift.id != shift.id,
            Shift.starts_at < shift.ends_at,
            shift.starts_at < Shift.ends_at,
        )
        .limit(1)
    )
    return overlapping is not None


def open_shifts(db: Session, user: User, now: datetime) -> list[OpenShiftRead]:
    """Shifts the user can take now: places left, not theirs already, no clash with theirs."""
    mine = set(
        db.scalars(
            select(ShiftAssignment.shift_id).where(
                ShiftAssignment.user_id == user.id, ShiftAssignment.status.in_(ACTIVE_STATUSES)
            )
        )
    )
    my_skills = set(
        db.scalars(select(VolunteerSkill.skill_id).where(VolunteerSkill.user_id == user.id))
    )
    result: list[OpenShiftRead] = []
    for shift, fair, organization in db.execute(
        _reachable_shifts(user, now).order_by(Shift.starts_at)
    ):
        if shift.id in mine:
            continue
        missing = shift.required_count - _active_count(db, shift.id)
        if missing <= 0 or _busy_at(db, user, shift):
            continue
        zone = db.get(Zone, shift.zone_id) if shift.zone_id else None
        site = db.get(Site, zone.site_id) if zone else None
        skill = db.get(Skill, shift.required_skill_id) if shift.required_skill_id else None
        result.append(
            OpenShiftRead(
                shift_id=shift.id,
                title=shift.title,
                starts_at=shift.starts_at,
                ends_at=shift.ends_at,
                fair_id=fair.id,
                fair_name=fair.name,
                organization_name=organization.name,
                zone_name=zone.name if zone else None,
                site_name=site.name if site else None,
                required_skill_label=skill.label if skill else None,
                missing_count=missing,
                has_required_skill=None if skill is None else skill.id in my_skills,
            )
        )
        if len(result) == MAX_OPEN_SHIFTS:
            break
    return result


def sign_up(db: Session, user: User, shift_id: uuid.UUID, now: datetime) -> ShiftAssignment:
    """Put the user on the shift, accepted. Commits."""
    # Lock the shift so two volunteers cannot take its last place at the same time.
    row = db.execute(
        _reachable_shifts(user, now).where(Shift.id == shift_id).with_for_update(of=Shift)
    ).first()
    if row is None:
        raise not_found()
    shift = row[0]
    existing = db.scalar(
        select(ShiftAssignment).where(
            ShiftAssignment.shift_id == shift.id, ShiftAssignment.user_id == user.id
        )
    )
    if existing is not None and existing.status in ACTIVE_STATUSES:
        raise conflict("already_signed_up")
    if _active_count(db, shift.id) >= shift.required_count:
        raise conflict("shift_full")
    if _busy_at(db, user, shift):
        raise conflict("shift_conflict")
    if existing is None:
        existing = ShiftAssignment(
            shift_id=shift.id, user_id=user.id, status=ShiftAssignmentStatus.ACCEPTED
        )
        db.add(existing)
    else:
        # Someone who declined earlier changed their mind.
        existing.status = ShiftAssignmentStatus.ACCEPTED
    db.commit()
    return existing
