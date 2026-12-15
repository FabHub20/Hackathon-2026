import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Annotated, Self

from pydantic import AwareDatetime, Field, model_validator

from app.models.enums import Locale, ShiftAssignmentStatus, TaskStatus
from app.schemas.common import (
    Code,
    EntityRead,
    Hours,
    InputModel,
    LocalizedName,
    LongText,
    Name,
    partial_model,
)


class SkillCreate(InputModel):
    code: Code
    label: LocalizedName


SkillUpdate = partial_model(SkillCreate, "SkillUpdate")


class SkillRead(EntityRead):
    organization_id: uuid.UUID
    code: str
    label: dict[Locale, str]


class VolunteerSkillCreate(InputModel):
    user_id: uuid.UUID
    level: Annotated[int, Field(ge=1, le=3)] = 1


class VolunteerSkillUpdate(InputModel):
    level: Annotated[int, Field(ge=1, le=3)] | None = None


class VolunteerSkillRead(EntityRead):
    user_id: uuid.UUID
    skill_id: uuid.UUID
    level: int


class AvailabilityCreate(InputModel):
    user_id: uuid.UUID
    starts_at: AwareDatetime
    ends_at: AwareDatetime

    @model_validator(mode="after")
    def _times_ordered(self) -> Self:
        if self.ends_at <= self.starts_at:
            msg = "ends_at must be after starts_at"
            raise ValueError(msg)
        return self


AvailabilityUpdate = partial_model(AvailabilityCreate, "AvailabilityUpdate")


class AvailabilityRead(EntityRead):
    user_id: uuid.UUID
    fair_id: uuid.UUID
    starts_at: datetime
    ends_at: datetime


class ShiftCreate(InputModel):
    zone_id: uuid.UUID | None = None
    program_event_id: uuid.UUID | None = None
    title: LocalizedName
    starts_at: AwareDatetime
    ends_at: AwareDatetime
    required_count: Annotated[int, Field(ge=1, le=1000)] = 1
    required_skill_id: uuid.UUID | None = None
    contact_id: uuid.UUID | None = None

    @model_validator(mode="after")
    def _times_ordered(self) -> Self:
        if self.ends_at <= self.starts_at:
            msg = "ends_at must be after starts_at"
            raise ValueError(msg)
        return self


ShiftUpdate = partial_model(ShiftCreate, "ShiftUpdate")


class ShiftRead(EntityRead):
    fair_id: uuid.UUID
    zone_id: uuid.UUID | None
    program_event_id: uuid.UUID | None
    title: dict[Locale, str]
    starts_at: datetime
    ends_at: datetime
    required_count: int
    required_skill_id: uuid.UUID | None
    contact_id: uuid.UUID | None


class ShiftAssignmentCreate(InputModel):
    user_id: uuid.UUID
    status: ShiftAssignmentStatus = ShiftAssignmentStatus.PROPOSED
    hours_done: Hours | None = None


class ShiftAssignmentUpdate(InputModel):
    status: ShiftAssignmentStatus | None = None
    hours_done: Hours | None = None


class ShiftAssignmentRead(EntityRead):
    shift_id: uuid.UUID
    user_id: uuid.UUID
    status: ShiftAssignmentStatus
    hours_done: Decimal | None


class TaskCreate(InputModel):
    title: Name
    description: LongText | None = None
    assignee_id: uuid.UUID | None = None
    due_date: date | None = None
    status: TaskStatus = TaskStatus.TODO


TaskUpdate = partial_model(TaskCreate, "TaskUpdate")


class TaskRead(EntityRead):
    fair_id: uuid.UUID
    title: str
    description: str | None
    assignee_id: uuid.UUID | None
    due_date: date | None
    status: TaskStatus
