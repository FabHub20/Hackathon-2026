"""Volunteer schedule of a fair: coverage gaps, double bookings, candidates and hours.

Everything is computed from one snapshot of the fair (`load_staff`), so a schedule screen costs a
fixed number of queries whatever the number of shifts.
"""

import uuid
from collections import defaultdict
from collections.abc import Iterable
from dataclasses import dataclass, field
from datetime import datetime
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import (
    Availability,
    Fair,
    Membership,
    ProgramEvent,
    Shift,
    ShiftAssignment,
    Site,
    Skill,
    User,
    VolunteerSkill,
    Zone,
)
from app.models.enums import ShiftAssignmentStatus
from app.schemas.planning import (
    AvailabilitySlotRead,
    MemberSkillRead,
    ScheduleConflict,
    ScheduleRead,
    ShiftAssignmentPlan,
    ShiftCandidate,
    ShiftPlan,
    VolunteerHoursRead,
    VolunteerHoursRow,
    VolunteerOverview,
)
from app.schemas.volunteer import ShiftRead

# The people counted against a shift's headcount; declined and no-show leave a gap.
ACTIVE_STATUSES = frozenset(
    {ShiftAssignmentStatus.PROPOSED, ShiftAssignmentStatus.ACCEPTED, ShiftAssignmentStatus.DONE}
)
_CENT = Decimal("0.01")
_ZERO = Decimal(0)

type Interval = tuple[datetime, datetime]


def duration_hours(starts_at: datetime, ends_at: datetime) -> Decimal:
    seconds = Decimal(int((ends_at - starts_at).total_seconds()))
    return (seconds / Decimal(3600)).quantize(_CENT)


def overlaps(first: Interval, second: Interval) -> bool:
    return first[0] < second[1] and second[0] < first[1]


def merge_intervals(intervals: Iterable[Interval]) -> list[Interval]:
    """Join touching or overlapping slots: a morning and an afternoon slot cover a lunch shift."""
    merged: list[Interval] = []
    for start, end in sorted(intervals):
        if merged and start <= merged[-1][1]:
            merged[-1] = (merged[-1][0], max(merged[-1][1], end))
        else:
            merged.append((start, end))
    return merged


def covers(slots: list[Interval], wanted: Interval) -> bool:
    return any(start <= wanted[0] and wanted[1] <= end for start, end in slots)


def planned_hours(assignment: ShiftAssignment, shift: Shift) -> Decimal:
    if assignment.status not in ACTIVE_STATUSES:
        return _ZERO
    return duration_hours(shift.starts_at, shift.ends_at)


def done_hours(assignment: ShiftAssignment, shift: Shift) -> Decimal:
    """Hours recorded by an organizer, else the shift's length once it is marked done."""
    if assignment.hours_done is not None:
        return assignment.hours_done
    if assignment.status == ShiftAssignmentStatus.DONE:
        return duration_hours(shift.starts_at, shift.ends_at)
    return _ZERO


@dataclass(frozen=True)
class Person:
    user_id: uuid.UUID
    full_name: str
    email: str
    phone: str | None


@dataclass
class FairStaff:
    """Snapshot of a fair's volunteers, skills, availabilities, shifts and assignments."""

    fair: Fair
    members: dict[uuid.UUID, Person]
    people: dict[uuid.UUID, Person]
    skills: dict[uuid.UUID, Skill]
    levels: dict[uuid.UUID, dict[uuid.UUID, int]]
    availabilities: dict[uuid.UUID, list[Availability]]
    shifts: dict[uuid.UUID, Shift]
    assignments: dict[uuid.UUID, list[ShiftAssignment]]
    _slots: dict[uuid.UUID, list[Interval]] = field(default_factory=dict)

    def slots(self, user_id: uuid.UUID) -> list[Interval]:
        if user_id not in self._slots:
            self._slots[user_id] = merge_intervals(
                (slot.starts_at, slot.ends_at) for slot in self.availabilities.get(user_id, [])
            )
        return self._slots[user_id]

    def is_available(self, user_id: uuid.UUID, wanted: Interval) -> bool | None:
        slots = self.slots(user_id)
        return covers(slots, wanted) if slots else None

    def active_assignments_of(self, user_id: uuid.UUID) -> list[ShiftAssignment]:
        return [
            assignment
            for rows in self.assignments.values()
            for assignment in rows
            if assignment.user_id == user_id and assignment.status in ACTIVE_STATUSES
        ]

    def person(self, user_id: uuid.UUID) -> Person:
        return self.people[user_id]


def _person(user: User) -> Person:
    return Person(user.id, user.full_name, user.email, user.phone)


def load_staff(db: Session, fair: Fair) -> FairStaff:
    members = {
        user.id: _person(user)
        for user in db.scalars(
            select(User)
            .join(Membership, Membership.user_id == User.id)
            .where(Membership.organization_id == fair.organization_id, User.deleted_at.is_(None))
            .order_by(User.full_name)
        )
    }
    skills = {
        skill.id: skill
        for skill in db.scalars(
            select(Skill).where(Skill.organization_id == fair.organization_id).order_by(Skill.code)
        )
    }
    levels: dict[uuid.UUID, dict[uuid.UUID, int]] = defaultdict(dict)
    if skills:
        for row in db.scalars(
            select(VolunteerSkill).where(VolunteerSkill.skill_id.in_(list(skills)))
        ):
            levels[row.user_id][row.skill_id] = row.level
    availabilities: dict[uuid.UUID, list[Availability]] = defaultdict(list)
    for slot in db.scalars(
        select(Availability).where(Availability.fair_id == fair.id).order_by(Availability.starts_at)
    ):
        availabilities[slot.user_id].append(slot)
    shifts = {
        shift.id: shift
        for shift in db.scalars(
            select(Shift).where(Shift.fair_id == fair.id).order_by(Shift.starts_at, Shift.id)
        )
    }
    assignments: dict[uuid.UUID, list[ShiftAssignment]] = defaultdict(list)
    if shifts:
        for assignment in db.scalars(
            select(ShiftAssignment)
            .where(ShiftAssignment.shift_id.in_(list(shifts)))
            .order_by(ShiftAssignment.created_at)
        ):
            assignments[assignment.shift_id].append(assignment)

    # Assigned people or contacts who left the organization keep their name on the schedule.
    people = dict(members)
    wanted = {a.user_id for rows in assignments.values() for a in rows}
    wanted |= {shift.contact_id for shift in shifts.values() if shift.contact_id is not None}
    missing = wanted - people.keys()
    if missing:
        for user in db.scalars(select(User).where(User.id.in_(list(missing)))):
            people[user.id] = _person(user)

    return FairStaff(
        fair=fair,
        members=members,
        people=people,
        skills=skills,
        levels=levels,
        availabilities=availabilities,
        shifts=shifts,
        assignments=assignments,
    )


def _conflicts_by_assignment(staff: FairStaff) -> dict[uuid.UUID, list[uuid.UUID]]:
    """For each active assignment, the other shifts of the same person that overlap it."""
    by_user: dict[uuid.UUID, list[ShiftAssignment]] = defaultdict(list)
    for rows in staff.assignments.values():
        for assignment in rows:
            if assignment.status in ACTIVE_STATUSES:
                by_user[assignment.user_id].append(assignment)
    result: dict[uuid.UUID, list[uuid.UUID]] = {}
    for rows in by_user.values():
        for assignment in rows:
            shift = staff.shifts[assignment.shift_id]
            result[assignment.id] = [
                other.shift_id
                for other in rows
                if other.id != assignment.id
                and overlaps(
                    (shift.starts_at, shift.ends_at),
                    (staff.shifts[other.shift_id].starts_at, staff.shifts[other.shift_id].ends_at),
                )
            ]
    return result


@dataclass(frozen=True)
class Places:
    zones: dict[uuid.UUID, Zone]
    sites: dict[uuid.UUID, Site]
    events: dict[uuid.UUID, ProgramEvent]


def load_places(db: Session, fair_id: uuid.UUID) -> Places:
    sites = {site.id: site for site in db.scalars(select(Site).where(Site.fair_id == fair_id))}
    zones = (
        {zone.id: zone for zone in db.scalars(select(Zone).where(Zone.site_id.in_(list(sites))))}
        if sites
        else {}
    )
    events = {
        event.id: event
        for event in db.scalars(select(ProgramEvent).where(ProgramEvent.fair_id == fair_id))
    }
    return Places(zones=zones, sites=sites, events=events)


def _assignment_plan(
    staff: FairStaff, shift: Shift, assignment: ShiftAssignment, conflicts: list[uuid.UUID]
) -> ShiftAssignmentPlan:
    person = staff.person(assignment.user_id)
    skill = shift.required_skill_id
    return ShiftAssignmentPlan(
        id=assignment.id,
        user_id=assignment.user_id,
        full_name=person.full_name,
        phone=person.phone,
        status=assignment.status,
        hours_done=assignment.hours_done,
        has_required_skill=(
            None if skill is None else skill in staff.levels.get(assignment.user_id, {})
        ),
        is_available=staff.is_available(assignment.user_id, (shift.starts_at, shift.ends_at)),
        conflicting_shift_ids=conflicts,
    )


def _shift_plan(
    staff: FairStaff, places: Places, shift: Shift, conflicts: dict[uuid.UUID, list[uuid.UUID]]
) -> ShiftPlan:
    rows = staff.assignments.get(shift.id, [])
    plans = [_assignment_plan(staff, shift, row, conflicts.get(row.id, [])) for row in rows]
    active = [plan for plan in plans if plan.status in ACTIVE_STATUSES]
    zone = places.zones.get(shift.zone_id) if shift.zone_id else None
    site = places.sites.get(zone.site_id) if zone else None
    event = places.events.get(shift.program_event_id) if shift.program_event_id else None
    skill = staff.skills.get(shift.required_skill_id) if shift.required_skill_id else None
    contact = staff.people.get(shift.contact_id) if shift.contact_id else None
    return ShiftPlan(
        **ShiftRead.model_validate(shift).model_dump(),
        zone_name=zone.name if zone else None,
        site_name=site.name if site else None,
        program_event_title=event.title if event else None,
        required_skill_label=skill.label if skill else None,
        contact_name=contact.full_name if contact else None,
        contact_phone=contact.phone if contact else None,
        assignments=plans,
        active_count=len(active),
        missing_count=max(0, shift.required_count - len(active)),
        skill_gap=skill is not None and not any(plan.has_required_skill for plan in active),
        has_conflict=any(plan.conflicting_shift_ids for plan in active),
    )


def build_schedule(db: Session, fair: Fair) -> ScheduleRead:
    staff = load_staff(db, fair)
    places = load_places(db, fair.id)
    conflicts = _conflicts_by_assignment(staff)
    plans = [_shift_plan(staff, places, shift, conflicts) for shift in staff.shifts.values()]

    conflicting: dict[uuid.UUID, set[uuid.UUID]] = defaultdict(set)
    for rows in staff.assignments.values():
        for assignment in rows:
            others = conflicts.get(assignment.id, [])
            if others:
                conflicting[assignment.user_id].update([assignment.shift_id, *others])
    schedule_conflicts = sorted(
        (
            ScheduleConflict(
                user_id=user_id,
                full_name=staff.person(user_id).full_name,
                shift_ids=sorted(shift_ids, key=lambda shift_id: staff.shifts[shift_id].starts_at),
            )
            for user_id, shift_ids in conflicting.items()
        ),
        key=lambda conflict: conflict.full_name,
    )
    return ScheduleRead(
        shifts=plans,
        conflicts=schedule_conflicts,
        required_total=sum(plan.required_count for plan in plans),
        assigned_total=sum(min(plan.active_count, plan.required_count) for plan in plans),
        missing_total=sum(plan.missing_count for plan in plans),
        shifts_with_gaps=sum(1 for plan in plans if plan.missing_count or plan.skill_gap),
    )


def _hours_of(staff: FairStaff, user_id: uuid.UUID) -> tuple[int, int, Decimal, Decimal]:
    """Shift count, done shifts, planned hours and done hours of one person in the fair."""
    shift_count = done_count = 0
    planned = done = _ZERO
    for rows in staff.assignments.values():
        for assignment in rows:
            if assignment.user_id != user_id:
                continue
            shift = staff.shifts[assignment.shift_id]
            if assignment.status in ACTIVE_STATUSES:
                shift_count += 1
            if assignment.status == ShiftAssignmentStatus.DONE:
                done_count += 1
            planned += planned_hours(assignment, shift)
            done += done_hours(assignment, shift)
    return shift_count, done_count, planned, done


def volunteer_overview(db: Session, fair: Fair) -> list[VolunteerOverview]:
    staff = load_staff(db, fair)
    overview = []
    for person in staff.members.values():
        shift_count, _, planned, done = _hours_of(staff, person.user_id)
        overview.append(
            VolunteerOverview(
                user_id=person.user_id,
                full_name=person.full_name,
                email=person.email,
                phone=person.phone,
                skills=[
                    MemberSkillRead(skill_id=skill_id, level=level)
                    for skill_id, level in staff.levels.get(person.user_id, {}).items()
                ],
                availabilities=[
                    AvailabilitySlotRead.model_validate(slot)
                    for slot in staff.availabilities.get(person.user_id, [])
                ],
                shift_count=shift_count,
                planned_hours=planned,
                done_hours=done,
            )
        )
    return overview


def volunteer_hours(db: Session, fair: Fair) -> VolunteerHoursRead:
    """Hours per person who has at least one assignment in the fair, members or not."""
    staff = load_staff(db, fair)
    user_ids = {a.user_id for rows in staff.assignments.values() for a in rows}
    rows = []
    for user_id in user_ids:
        shift_count, done_count, planned, done = _hours_of(staff, user_id)
        rows.append(
            VolunteerHoursRow(
                user_id=user_id,
                full_name=staff.person(user_id).full_name,
                shift_count=shift_count,
                done_shifts=done_count,
                planned_hours=planned,
                done_hours=done,
            )
        )
    rows.sort(key=lambda row: (-row.done_hours, row.full_name))
    return VolunteerHoursRead(
        rows=rows,
        volunteer_count=sum(1 for row in rows if row.done_hours > 0),
        planned_hours=sum((row.planned_hours for row in rows), _ZERO),
        done_hours=sum((row.done_hours for row in rows), _ZERO),
    )


# Candidate ranking weights: the skill matters most, then availability, then fairness.
_SKILL_POINTS = 40
_LEVEL_POINTS = 10
_AVAILABLE_POINTS = 30
_UNAVAILABLE_PENALTY = 30
_CONFLICT_PENALTY = 100


def rank_candidates(db: Session, fair: Fair, shift: Shift) -> list[ShiftCandidate]:
    staff = load_staff(db, fair)
    wanted = (shift.starts_at, shift.ends_at)
    assigned = {
        a.user_id for a in staff.assignments.get(shift.id, []) if a.status in ACTIVE_STATUSES
    }
    candidates = []
    for person in staff.members.values():
        level = (
            staff.levels.get(person.user_id, {}).get(shift.required_skill_id)
            if shift.required_skill_id
            else None
        )
        available = staff.is_available(person.user_id, wanted)
        busy = any(
            assignment.shift_id != shift.id
            and overlaps(
                wanted,
                (
                    staff.shifts[assignment.shift_id].starts_at,
                    staff.shifts[assignment.shift_id].ends_at,
                ),
            )
            for assignment in staff.active_assignments_of(person.user_id)
        )
        _, _, planned, _ = _hours_of(staff, person.user_id)
        score = 0
        if level is not None:
            score += _SKILL_POINTS + _LEVEL_POINTS * level
        if available is True:
            score += _AVAILABLE_POINTS
        elif available is False:
            score -= _UNAVAILABLE_PENALTY
        if busy:
            score -= _CONFLICT_PENALTY
        # Spread the work: each planned hour costs a point.
        score -= int(planned)
        candidates.append(
            ShiftCandidate(
                user_id=person.user_id,
                full_name=person.full_name,
                phone=person.phone,
                skill_level=level,
                is_available=available,
                has_conflict=busy,
                already_assigned=person.user_id in assigned,
                planned_hours=planned,
                score=score,
            )
        )
    candidates.sort(key=lambda c: (c.already_assigned, -c.score, c.full_name))
    return candidates
