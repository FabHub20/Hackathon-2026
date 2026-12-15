import uuid
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import (
    CheckConstraint,
    ForeignKey,
    Numeric,
    SmallInteger,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Entity, enum_column
from app.models.enums import ShiftAssignmentStatus, TaskStatus


class Skill(Entity):
    __tablename__ = "skills"

    organization_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("organizations.id", ondelete="CASCADE")
    )
    code: Mapped[str] = mapped_column(String(50))
    label: Mapped[dict[str, str]] = mapped_column(JSONB)

    __table_args__ = (UniqueConstraint("organization_id", "code"),)


class VolunteerSkill(Entity):
    __tablename__ = "volunteer_skills"

    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    skill_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("skills.id", ondelete="CASCADE"), index=True
    )
    level: Mapped[int] = mapped_column(SmallInteger, default=1, server_default="1")

    __table_args__ = (
        UniqueConstraint("user_id", "skill_id"),
        CheckConstraint("level BETWEEN 1 AND 3", name="level_range"),
    )


class Availability(Entity):
    __tablename__ = "availabilities"

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    fair_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("fairs.id", ondelete="CASCADE"), index=True
    )
    starts_at: Mapped[datetime]
    ends_at: Mapped[datetime]

    __table_args__ = (CheckConstraint("ends_at > starts_at", name="times_ordered"),)


class Shift(Entity):
    __tablename__ = "shifts"

    fair_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("fairs.id", ondelete="CASCADE"), index=True
    )
    zone_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("zones.id", ondelete="SET NULL"))
    program_event_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("program_events.id", ondelete="SET NULL")
    )
    title: Mapped[dict[str, str]] = mapped_column(JSONB)
    starts_at: Mapped[datetime]
    ends_at: Mapped[datetime]
    required_count: Mapped[int] = mapped_column(default=1, server_default="1")
    required_skill_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("skills.id", ondelete="SET NULL")
    )
    # The organizer volunteers call on the day: shown on their "My shifts" page.
    contact_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL")
    )

    __table_args__ = (
        CheckConstraint("ends_at > starts_at", name="times_ordered"),
        CheckConstraint("required_count >= 1", name="required_count_positive"),
    )


class ShiftAssignment(Entity):
    __tablename__ = "shift_assignments"

    shift_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("shifts.id", ondelete="CASCADE"))
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    status: Mapped[ShiftAssignmentStatus] = enum_column(
        ShiftAssignmentStatus, "status", default=ShiftAssignmentStatus.PROPOSED
    )
    # Also feeds the volunteer valuation in grant applications.
    hours_done: Mapped[Decimal | None] = mapped_column(Numeric(5, 2))
    # The e-mail sent the day before the shift, so it goes out only once.
    reminder_sent_at: Mapped[datetime | None]

    __table_args__ = (
        UniqueConstraint("shift_id", "user_id"),
        CheckConstraint("hours_done IS NULL OR hours_done >= 0", name="hours_positive"),
    )


class Task(Entity):
    """Preparation work outside shifts: canvass a partner, call back an exhibitor..."""

    __tablename__ = "tasks"

    fair_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("fairs.id", ondelete="CASCADE"), index=True
    )
    title: Mapped[str] = mapped_column(String(200))
    description: Mapped[str | None] = mapped_column(Text)
    assignee_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), index=True
    )
    due_date: Mapped[date | None]
    status: Mapped[TaskStatus] = enum_column(TaskStatus, "status", default=TaskStatus.TODO)
