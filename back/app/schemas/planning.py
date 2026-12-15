"""Volunteer planning: skills and availability per member, schedule, suggestions, hours."""

import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Annotated, Literal, Self

from pydantic import AwareDatetime, Field, model_validator

from app.models.enums import Locale, MemberRole, ShiftAssignmentStatus, TaskStatus
from app.schemas.common import InputModel, ReadModel
from app.schemas.volunteer import ShiftRead, SkillRead

SkillLevel = Annotated[int, Field(ge=1, le=3)]


class MemberSkillInput(InputModel):
    skill_id: uuid.UUID
    level: SkillLevel = 1


class MemberSkillsUpdate(InputModel):
    """The complete list of a member's skills in one organization: it replaces the previous one."""

    skills: Annotated[list[MemberSkillInput], Field(max_length=100)]

    @model_validator(mode="after")
    def _unique_skills(self) -> Self:
        ids = [item.skill_id for item in self.skills]
        if len(ids) != len(set(ids)):
            msg = "each skill can be listed only once"
            raise ValueError(msg)
        return self


class MemberSkillRead(ReadModel):
    skill_id: uuid.UUID
    level: int


class TimeSlot(InputModel):
    starts_at: AwareDatetime
    ends_at: AwareDatetime

    @model_validator(mode="after")
    def _times_ordered(self) -> Self:
        if self.ends_at <= self.starts_at:
            msg = "ends_at must be after starts_at"
            raise ValueError(msg)
        return self


class MemberAvailabilitiesUpdate(InputModel):
    """Every time slot a member can help during one fair: it replaces the previous ones."""

    slots: Annotated[list[TimeSlot], Field(max_length=60)]


class AvailabilitySlotRead(ReadModel):
    id: uuid.UUID
    starts_at: datetime
    ends_at: datetime


class MyFairAvailability(ReadModel):
    fair_id: uuid.UUID
    name: dict[Locale, str]
    start_date: date
    end_date: date
    slots: list[AvailabilitySlotRead]


class MyVolunteering(ReadModel):
    """What a member fills in about themselves for one organization."""

    organization_id: uuid.UUID
    organization_name: str
    role: MemberRole
    skills: list[SkillRead]
    my_skills: list[MemberSkillRead]
    fairs: list[MyFairAvailability]


class VolunteerOverview(ReadModel):
    """A member of the organization as seen on a fair's volunteer screen."""

    user_id: uuid.UUID
    full_name: str
    email: str
    phone: str | None
    skills: list[MemberSkillRead]
    availabilities: list[AvailabilitySlotRead]
    shift_count: int
    planned_hours: Decimal
    done_hours: Decimal


class ShiftAssignmentPlan(ReadModel):
    id: uuid.UUID
    user_id: uuid.UUID
    full_name: str
    phone: str | None
    status: ShiftAssignmentStatus
    hours_done: Decimal | None
    # None when the shift asks for no skill.
    has_required_skill: bool | None
    # None when the volunteer declared no availability for this fair.
    is_available: bool | None
    # Other shifts of the same person at overlapping times.
    conflicting_shift_ids: list[uuid.UUID]


class ShiftPlan(ShiftRead):
    zone_name: dict[Locale, str] | None
    site_name: str | None
    program_event_title: dict[Locale, str] | None
    required_skill_label: dict[Locale, str] | None
    contact_name: str | None
    contact_phone: str | None
    assignments: list[ShiftAssignmentPlan]
    # Proposed, accepted or done: the people counted against the required headcount.
    active_count: int
    missing_count: int
    # A skill is required and nobody counted has it.
    skill_gap: bool
    has_conflict: bool


class ScheduleConflict(ReadModel):
    user_id: uuid.UUID
    full_name: str
    shift_ids: list[uuid.UUID]


class ScheduleRead(ReadModel):
    shifts: list[ShiftPlan]
    conflicts: list[ScheduleConflict]
    required_total: int
    assigned_total: int
    missing_total: int
    shifts_with_gaps: int


class ShiftCandidate(ReadModel):
    """A member ranked for one shift: skill first, then availability, then fewest hours."""

    user_id: uuid.UUID
    full_name: str
    phone: str | None
    skill_level: int | None
    is_available: bool | None
    has_conflict: bool
    already_assigned: bool
    planned_hours: Decimal
    score: int


SuggestionKind = Literal["zone", "event", "setup", "teardown"]


class ShiftSuggestion(ReadModel):
    # Stable while the fair, its zones and its programme stay the same.
    key: str
    kind: SuggestionKind
    zone_id: uuid.UUID | None
    zone_name: dict[Locale, str] | None
    program_event_id: uuid.UUID | None
    title: dict[Locale, str]
    starts_at: datetime
    ends_at: datetime
    required_count: int
    required_skill_id: uuid.UUID | None


class ShiftSuggestionsRead(ReadModel):
    daily_visitors: int
    # True when the fair has no expected attendance and a default was used.
    attendance_assumed: bool
    suggestions: list[ShiftSuggestion]


class ShiftSuggestionsApply(InputModel):
    keys: Annotated[
        list[Annotated[str, Field(max_length=200)]], Field(min_length=1, max_length=300)
    ]


class ShiftSuggestionsApplied(ReadModel):
    created: list[ShiftRead]
    # Keys that no longer match a suggestion, for example a shift created meanwhile.
    skipped: list[str]


class VolunteerHoursRow(ReadModel):
    user_id: uuid.UUID
    full_name: str
    shift_count: int
    done_shifts: int
    planned_hours: Decimal
    done_hours: Decimal


class VolunteerHoursRead(ReadModel):
    """Hours per volunteer for one fair; done hours feed the volunteer valuation of grants."""

    rows: list[VolunteerHoursRow]
    volunteer_count: int
    planned_hours: Decimal
    done_hours: Decimal


class MyShiftRead(ReadModel):
    assignment_id: uuid.UUID
    status: ShiftAssignmentStatus
    hours_done: Decimal | None
    shift_id: uuid.UUID
    title: dict[Locale, str]
    starts_at: datetime
    ends_at: datetime
    fair_id: uuid.UUID
    fair_name: dict[Locale, str]
    organization_name: str
    zone_name: dict[Locale, str] | None
    site_name: str | None
    site_address: str | None
    contact_name: str | None
    contact_phone: str | None


class OpenShiftRead(ReadModel):
    """A shift that still needs people, which the volunteer can take on their own."""

    shift_id: uuid.UUID
    title: dict[Locale, str]
    starts_at: datetime
    ends_at: datetime
    fair_id: uuid.UUID
    fair_name: dict[Locale, str]
    organization_name: str
    zone_name: dict[Locale, str] | None
    site_name: str | None
    required_skill_label: dict[Locale, str] | None
    missing_count: int
    # None when no skill is asked for.
    has_required_skill: bool | None


class MyAssignmentUpdate(InputModel):
    status: Literal[ShiftAssignmentStatus.ACCEPTED, ShiftAssignmentStatus.DECLINED]


class MyTaskRead(ReadModel):
    id: uuid.UUID
    fair_id: uuid.UUID
    fair_name: dict[Locale, str]
    title: str
    description: str | None
    due_date: date | None
    status: TaskStatus


class MyTaskUpdate(InputModel):
    status: TaskStatus
