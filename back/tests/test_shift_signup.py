"""Volunteers take shifts that still need people, accepted at once."""

from collections.abc import Callable
from datetime import datetime, time, timedelta

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Fair, Organization, Shift, ShiftAssignment, Skill, User, VolunteerSkill
from app.models.enums import MemberRole, ShiftAssignmentStatus
from app.services.shift_suggestions import FAIR_TIME_ZONE
from tests.support import auth_header

API = "/api/v1"


def _shift(
    db: Session,
    fair: Fair,
    hour: int,
    required: int = 2,
    skill: Skill | None = None,
    day: int = 0,
) -> Shift:
    starts = datetime.combine(fair.start_date + timedelta(days=day), time(hour), FAIR_TIME_ZONE)
    shift = Shift(
        fair_id=fair.id,
        title={"fr": f"Créneau {hour}h"},
        starts_at=starts,
        ends_at=starts + timedelta(hours=4),
        required_count=required,
        required_skill_id=skill.id if skill else None,
    )
    db.add(shift)
    db.commit()
    return shift


def test_volunteer_sees_open_shifts_and_takes_one(
    client: TestClient,
    db: Session,
    make_user: Callable[..., User],
    make_organization: Callable[[str], Organization],
    make_fair: Callable[..., Fair],
) -> None:
    organization = make_organization("a-leva")
    fair = make_fair(organization, "foire")
    bar = Skill(organization_id=organization.id, code="bar", label={"fr": "Bar"})
    db.add(bar)
    db.commit()
    volunteer = make_user(organization=organization, role=MemberRole.VOLUNTEER)
    db.add(VolunteerSkill(user_id=volunteer.id, skill_id=bar.id, level=2))
    db.commit()
    morning = _shift(db, fair, 9, skill=bar)
    afternoon = _shift(db, fair, 14)
    headers = auth_header(volunteer)

    listed = client.get(f"{API}/me/open-shifts", headers=headers).json()
    taken = client.post(f"{API}/me/open-shifts/{morning.id}", headers=headers)
    after = client.get(f"{API}/me/open-shifts", headers=headers).json()
    mine = client.get(f"{API}/me/shifts", headers=headers).json()

    assert [item["shift_id"] for item in listed] == [str(morning.id), str(afternoon.id)]
    assert listed[0]["has_required_skill"] is True
    assert listed[0]["missing_count"] == 2
    assert listed[1]["has_required_skill"] is None
    assert taken.status_code == 201
    assert taken.json()["status"] == "accepted"
    assert [item["shift_id"] for item in after] == [str(afternoon.id)]
    assert [item["shift_id"] for item in mine] == [str(morning.id)]


def test_full_shift_cannot_be_taken(
    client: TestClient,
    db: Session,
    make_user: Callable[..., User],
    make_organization: Callable[[str], Organization],
    make_fair: Callable[..., Fair],
) -> None:
    organization = make_organization("a-leva")
    fair = make_fair(organization, "foire")
    shift = _shift(db, fair, 9, required=1)
    first = make_user(organization=organization, role=MemberRole.VOLUNTEER)
    second = make_user(organization=organization, role=MemberRole.VOLUNTEER)

    taken = client.post(f"{API}/me/open-shifts/{shift.id}", headers=auth_header(first))
    refused = client.post(f"{API}/me/open-shifts/{shift.id}", headers=auth_header(second))
    listed = client.get(f"{API}/me/open-shifts", headers=auth_header(second)).json()

    assert taken.status_code == 201
    assert refused.status_code == 409
    assert refused.json() == {"detail": "shift_full"}
    assert listed == []


def test_no_shift_at_the_same_time_nor_twice(
    client: TestClient,
    db: Session,
    make_user: Callable[..., User],
    make_organization: Callable[[str], Organization],
    make_fair: Callable[..., Fair],
) -> None:
    organization = make_organization("a-leva")
    fair = make_fair(organization, "foire")
    nine = _shift(db, fair, 9)
    eleven = _shift(db, fair, 11)
    volunteer = make_user(organization=organization, role=MemberRole.VOLUNTEER)
    headers = auth_header(volunteer)

    client.post(f"{API}/me/open-shifts/{nine.id}", headers=headers)
    again = client.post(f"{API}/me/open-shifts/{nine.id}", headers=headers)
    clash = client.post(f"{API}/me/open-shifts/{eleven.id}", headers=headers)
    listed = client.get(f"{API}/me/open-shifts", headers=headers).json()

    assert again.status_code == 409
    assert again.json() == {"detail": "already_signed_up"}
    assert clash.status_code == 409
    assert clash.json() == {"detail": "shift_conflict"}
    assert listed == []


def test_volunteer_who_declined_can_come_back(
    client: TestClient,
    db: Session,
    make_user: Callable[..., User],
    make_organization: Callable[[str], Organization],
    make_fair: Callable[..., Fair],
) -> None:
    organization = make_organization("a-leva")
    fair = make_fair(organization, "foire")
    shift = _shift(db, fair, 9)
    volunteer = make_user(organization=organization, role=MemberRole.VOLUNTEER)
    db.add(
        ShiftAssignment(
            shift_id=shift.id, user_id=volunteer.id, status=ShiftAssignmentStatus.DECLINED
        )
    )
    db.commit()

    taken = client.post(f"{API}/me/open-shifts/{shift.id}", headers=auth_header(volunteer))

    assert taken.status_code == 201
    statuses = db.scalars(
        select(ShiftAssignment.status).where(ShiftAssignment.user_id == volunteer.id)
    ).all()
    assert statuses == [ShiftAssignmentStatus.ACCEPTED]


def test_past_shifts_and_other_organizations_are_out_of_reach(
    client: TestClient,
    db: Session,
    make_user: Callable[..., User],
    make_organization: Callable[[str], Organization],
    make_fair: Callable[..., Fair],
) -> None:
    leva = make_organization("a-leva")
    other = make_organization("autre")
    other_shift = _shift(db, make_fair(other, "autre-foire"), 9)
    past = _shift(db, make_fair(leva, "foire"), 9, day=-60)
    volunteer = make_user(organization=leva, role=MemberRole.VOLUNTEER)
    headers = auth_header(volunteer)

    listed = client.get(f"{API}/me/open-shifts", headers=headers).json()
    foreign = client.post(f"{API}/me/open-shifts/{other_shift.id}", headers=headers)
    late = client.post(f"{API}/me/open-shifts/{past.id}", headers=headers)

    assert listed == []
    assert foreign.status_code == 404
    assert late.status_code == 404
