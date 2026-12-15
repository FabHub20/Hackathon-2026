"""What a member declares about themselves: skills per organization, availability per fair."""

import uuid
from collections.abc import Sequence
from datetime import datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Availability, Fair, Membership, Organization, Skill, User, VolunteerSkill
from app.models.enums import FairStatus
from app.schemas.planning import (
    AvailabilitySlotRead,
    MemberSkillRead,
    MyFairAvailability,
    MyVolunteering,
)
from app.schemas.volunteer import SkillRead
from app.services.shift_suggestions import FAIR_TIME_ZONE


def member_skills(
    db: Session, organization_id: uuid.UUID, user_id: uuid.UUID
) -> list[MemberSkillRead]:
    rows = db.scalars(
        select(VolunteerSkill)
        .join(Skill, Skill.id == VolunteerSkill.skill_id)
        .where(VolunteerSkill.user_id == user_id, Skill.organization_id == organization_id)
        .order_by(Skill.code)
    )
    return [MemberSkillRead(skill_id=row.skill_id, level=row.level) for row in rows]


def member_slots(db: Session, fair_id: uuid.UUID, user_id: uuid.UUID) -> Sequence[Availability]:
    return db.scalars(
        select(Availability)
        .where(Availability.fair_id == fair_id, Availability.user_id == user_id)
        .order_by(Availability.starts_at)
    ).all()


def my_volunteering(db: Session, user: User, now: datetime | None = None) -> list[MyVolunteering]:
    """Per organization of the user: the skills to choose from and the fairs still to come.

    Volunteers reach nothing else of the organization: this is all their profile needs.
    """
    today = (now or datetime.now(FAIR_TIME_ZONE)).astimezone(FAIR_TIME_ZONE).date()
    rows = db.execute(
        select(Organization, Membership.role)
        .join(Membership, Membership.organization_id == Organization.id)
        .where(Membership.user_id == user.id)
        .order_by(Organization.name)
    ).all()
    result = []
    for organization, role in rows:
        skills = db.scalars(
            select(Skill).where(Skill.organization_id == organization.id).order_by(Skill.code)
        ).all()
        fairs = db.scalars(
            select(Fair)
            .where(
                Fair.organization_id == organization.id,
                Fair.end_date >= today,
                Fair.status != FairStatus.ARCHIVED,
            )
            .order_by(Fair.start_date)
        ).all()
        result.append(
            MyVolunteering(
                organization_id=organization.id,
                organization_name=organization.name,
                role=role,
                skills=[SkillRead.model_validate(skill) for skill in skills],
                my_skills=member_skills(db, organization.id, user.id),
                fairs=[
                    MyFairAvailability(
                        fair_id=fair.id,
                        name=fair.name,
                        start_date=fair.start_date,
                        end_date=fair.end_date,
                        slots=[
                            AvailabilitySlotRead.model_validate(slot)
                            for slot in member_slots(db, fair.id, user.id)
                        ],
                    )
                    for fair in fairs
                ],
            )
        )
    return result
