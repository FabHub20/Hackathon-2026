"""The logged-in volunteer's own shifts and preparation tasks, across their organizations."""

import uuid
from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Query, status
from sqlalchemy import Select, select

from app.api.deps import CurrentUser, DbSession
from app.core.errors import conflict, not_found
from app.models import (
    Fair,
    Membership,
    Organization,
    Shift,
    ShiftAssignment,
    Site,
    Task,
    User,
    Zone,
)
from app.models.enums import ShiftAssignmentStatus, TaskStatus
from app.schemas.planning import (
    MyAssignmentUpdate,
    MyShiftRead,
    MyTaskRead,
    MyTaskUpdate,
    MyVolunteering,
    OpenShiftRead,
)
from app.services.shift_signup import open_shifts, sign_up
from app.services.volunteer_profile import my_volunteering

router = APIRouter(prefix="/me", tags=["volunteers"])

# Once the shift is over, only organizers change the outcome.
_CLOSED_STATUSES = (ShiftAssignmentStatus.DONE, ShiftAssignmentStatus.NO_SHOW)


def _my_assignments(user: User) -> Select[ShiftAssignment, Shift, Fair, Organization]:
    """The user's assignments in the fairs of organizations they still belong to."""
    return (
        select(ShiftAssignment, Shift, Fair, Organization)
        .join(Shift, Shift.id == ShiftAssignment.shift_id)
        .join(Fair, Fair.id == Shift.fair_id)
        .join(Organization, Organization.id == Fair.organization_id)
        .join(
            Membership,
            (Membership.organization_id == Organization.id) & (Membership.user_id == user.id),
        )
        .where(ShiftAssignment.user_id == user.id)
    )


def _my_shift(
    db: DbSession,
    assignment: ShiftAssignment,
    shift: Shift,
    fair: Fair,
    organization: Organization,
) -> MyShiftRead:
    zone = db.get(Zone, shift.zone_id) if shift.zone_id else None
    site = db.get(Site, zone.site_id) if zone else None
    contact = db.get(User, shift.contact_id) if shift.contact_id else None
    if contact is not None and contact.deleted_at is not None:
        contact = None
    return MyShiftRead(
        assignment_id=assignment.id,
        status=assignment.status,
        hours_done=assignment.hours_done,
        shift_id=shift.id,
        title=shift.title,
        starts_at=shift.starts_at,
        ends_at=shift.ends_at,
        fair_id=fair.id,
        fair_name=fair.name,
        organization_name=organization.name,
        zone_name=zone.name if zone else None,
        site_name=site.name if site else None,
        site_address=site.address if site else None,
        contact_name=contact.full_name if contact else None,
        contact_phone=contact.phone if contact else None,
    )


@router.get("/shifts")
def list_my_shifts(
    user: CurrentUser,
    db: DbSession,
    include_past: Annotated[bool, Query()] = False,
) -> list[MyShiftRead]:
    statement = _my_assignments(user).order_by(Shift.starts_at)
    if not include_past:
        statement = statement.where(Shift.ends_at >= datetime.now(UTC))
    return [_my_shift(db, *row) for row in db.execute(statement)]


@router.get("/open-shifts")
def list_open_shifts(user: CurrentUser, db: DbSession) -> list[OpenShiftRead]:
    """Shifts still missing people that the user can take, soonest first."""
    return open_shifts(db, user, datetime.now(UTC))


@router.post("/open-shifts/{shift_id}", status_code=status.HTTP_201_CREATED)
def take_open_shift(shift_id: uuid.UUID, user: CurrentUser, db: DbSession) -> MyShiftRead:
    """The volunteer takes the shift: accepted at once, the organizers see it in the schedule."""
    assignment = sign_up(db, user, shift_id, datetime.now(UTC))
    row = db.execute(_my_assignments(user).where(ShiftAssignment.id == assignment.id)).one()
    return _my_shift(db, *row)


@router.patch("/shift-assignments/{assignment_id}")
def answer_my_shift(
    assignment_id: uuid.UUID, body: MyAssignmentUpdate, user: CurrentUser, db: DbSession
) -> MyShiftRead:
    """The volunteer accepts or declines a shift they were given."""
    row = db.execute(_my_assignments(user).where(ShiftAssignment.id == assignment_id)).first()
    if row is None:
        raise not_found()
    assignment = row[0]
    if assignment.status in _CLOSED_STATUSES:
        raise conflict("assignment_closed")
    assignment.status = body.status
    db.commit()
    return _my_shift(db, *row)


def _my_tasks(user: User) -> Select[Task, Fair]:
    return (
        select(Task, Fair)
        .join(Fair, Fair.id == Task.fair_id)
        .join(
            Membership,
            (Membership.organization_id == Fair.organization_id) & (Membership.user_id == user.id),
        )
        .where(Task.assignee_id == user.id)
    )


def _my_task(task: Task, fair: Fair) -> MyTaskRead:
    return MyTaskRead(
        id=task.id,
        fair_id=fair.id,
        fair_name=fair.name,
        title=task.title,
        description=task.description,
        due_date=task.due_date,
        status=task.status,
    )


@router.get("/tasks")
def list_my_tasks(
    user: CurrentUser,
    db: DbSession,
    include_done: Annotated[bool, Query()] = False,
) -> list[MyTaskRead]:
    statement = _my_tasks(user).order_by(Task.due_date.asc().nulls_last(), Task.created_at)
    if not include_done:
        statement = statement.where(Task.status != TaskStatus.DONE)
    return [_my_task(task, fair) for task, fair in db.execute(statement)]


@router.patch("/tasks/{task_id}")
def update_my_task(
    task_id: uuid.UUID, body: MyTaskUpdate, user: CurrentUser, db: DbSession
) -> MyTaskRead:
    row = db.execute(_my_tasks(user).where(Task.id == task_id)).first()
    if row is None:
        raise not_found()
    task, fair = row
    task.status = body.status
    db.commit()
    return _my_task(task, fair)


@router.get("/volunteering")
def read_my_volunteering(user: CurrentUser, db: DbSession) -> list[MyVolunteering]:
    """Skills to choose from and upcoming fairs, per organization, for the user's profile."""
    return my_volunteering(db, user)
