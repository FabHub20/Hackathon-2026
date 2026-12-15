"""Schedule coverage and conflicts, candidate ranking, suggested shifts and reminders."""

from collections.abc import Callable
from datetime import datetime, time, timedelta

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import (
    Availability,
    Fair,
    Organization,
    ProgramEvent,
    Shift,
    ShiftAssignment,
    Site,
    Skill,
    User,
    VolunteerSkill,
    Zone,
)
from app.models.enums import ProgramCategory, ShiftAssignmentStatus, ZoneType
from app.services.shift_reminders import send_shift_reminders
from app.services.shift_suggestions import FAIR_TIME_ZONE
from tests.support import Mailbox, auth_header

API = "/api/v1"


def _at(fair: Fair, hour: int, day: int = 0) -> datetime:
    return datetime.combine(fair.start_date + timedelta(days=day), time(hour), FAIR_TIME_ZONE)


def _shift(db: Session, fair: Fair, start: int, end: int, **values: object) -> Shift:
    shift = Shift(
        fair_id=fair.id,
        title={"fr": f"Créneau {start}h"},
        starts_at=_at(fair, start),
        ends_at=_at(fair, end),
        **values,
    )
    db.add(shift)
    db.flush()
    return shift


def _assign(db: Session, shift: Shift, user: User, **values: object) -> ShiftAssignment:
    assignment = ShiftAssignment(shift_id=shift.id, user_id=user.id, **values)
    db.add(assignment)
    db.flush()
    return assignment


def test_schedule_flags_missing_people_skills_and_double_bookings(
    client: TestClient,
    db: Session,
    make_user: Callable[..., User],
    make_organization: Callable[[str], Organization],
    make_fair: Callable[..., Fair],
) -> None:
    organization = make_organization("a-leva")
    fair = make_fair(organization, "fair")
    bar = Skill(organization_id=organization.id, code="bar", label={"fr": "Bar"})
    db.add(bar)
    db.flush()
    anna, marc = make_user(organization=organization), make_user(organization=organization)
    morning = _shift(db, fair, 9, 14, required_count=2, required_skill_id=bar.id)
    lunch = _shift(db, fair, 12, 15)
    _assign(db, morning, anna)
    _assign(db, lunch, anna)
    _assign(db, lunch, marc, status=ShiftAssignmentStatus.DECLINED)
    db.commit()

    response = client.get(f"{API}/fairs/{fair.id}/schedule", headers=auth_header(marc))

    assert response.status_code == 200
    schedule = response.json()
    by_id = {shift["id"]: shift for shift in schedule["shifts"]}
    assert by_id[str(morning.id)]["missing_count"] == 1
    assert by_id[str(morning.id)]["skill_gap"] is True
    assert by_id[str(morning.id)]["has_conflict"] is True
    assert by_id[str(lunch.id)]["active_count"] == 1
    assert schedule["conflicts"][0]["user_id"] == str(anna.id)
    assert set(schedule["conflicts"][0]["shift_ids"]) == {str(morning.id), str(lunch.id)}
    assert schedule["required_total"] == 3
    assert schedule["missing_total"] == 1


def test_candidates_prefer_skill_and_availability_and_avoid_overlaps(
    client: TestClient,
    db: Session,
    make_user: Callable[..., User],
    make_organization: Callable[[str], Organization],
    make_fair: Callable[..., Fair],
) -> None:
    organization = make_organization("a-leva")
    fair = make_fair(organization, "fair")
    bar = Skill(organization_id=organization.id, code="bar", label={"fr": "Bar"})
    db.add(bar)
    db.flush()
    skilled, available, busy = (make_user(organization=organization) for _ in range(3))
    db.add(VolunteerSkill(user_id=skilled.id, skill_id=bar.id, level=3))
    db.add_all(
        Availability(
            fair_id=fair.id, user_id=user.id, starts_at=_at(fair, 8), ends_at=_at(fair, 13)
        )
        for user in (available, skilled)
    )
    # Two touching slots cover a shift that straddles them.
    db.add(
        Availability(
            fair_id=fair.id, user_id=skilled.id, starts_at=_at(fair, 13), ends_at=_at(fair, 19)
        )
    )
    target = _shift(db, fair, 9, 14, required_skill_id=bar.id)
    _assign(db, _shift(db, fair, 10, 12), busy)
    db.commit()

    response = client.get(f"{API}/shifts/{target.id}/candidates", headers=auth_header(busy))

    assert response.status_code == 200
    ranked = response.json()
    assert [c["user_id"] for c in ranked] == [str(skilled.id), str(available.id), str(busy.id)]
    assert ranked[0]["skill_level"] == 3
    assert ranked[0]["is_available"] is True
    assert ranked[2]["has_conflict"] is True
    assert ranked[2]["is_available"] is None


def test_suggestions_follow_zones_programme_and_attendance(
    client: TestClient,
    db: Session,
    make_user: Callable[..., User],
    make_organization: Callable[[str], Organization],
    make_fair: Callable[..., Fair],
) -> None:
    organization = make_organization("a-leva")
    fair = make_fair(organization, "fair")
    fair.expected_attendance = 4000
    db.add(Skill(organization_id=organization.id, code="bar", label={"fr": "Bar"}))
    site = Site(fair_id=fair.id, name="VEZZANI")
    db.add(site)
    db.flush()
    bar = Zone(site_id=site.id, type=ZoneType.BAR, name={"fr": "Buvette"})
    stage = Zone(site_id=site.id, type=ZoneType.STAGE, name={"fr": "Scène"})
    db.add_all([bar, stage])
    db.flush()
    concert = ProgramEvent(
        fair_id=fair.id,
        zone_id=stage.id,
        title={"fr": "Concert"},
        category=ProgramCategory.CONCERT,
        starts_at=_at(fair, 21),
        ends_at=_at(fair, 23),
    )
    db.add(concert)
    db.commit()
    headers = auth_header(make_user(organization=organization))
    url = f"{API}/fairs/{fair.id}/shift-suggestions"

    suggested = client.get(url, headers=headers).json()

    # 4,000 visitors over two days: 2,000 a day, so the bar gets 2 + 2000 // 400 = 7 people.
    assert suggested["daily_visitors"] == 2000
    assert suggested["attendance_assumed"] is False
    kinds = [s["kind"] for s in suggested["suggestions"]]
    assert kinds.count("zone") == 4  # bar only (the stage is staffed by events): 2 days x 2 blocks
    assert kinds.count("event") == 1
    assert kinds.count("setup") == kinds.count("teardown") == 1
    bar_shift = next(s for s in suggested["suggestions"] if s["kind"] == "zone")
    assert bar_shift["required_count"] == 7
    assert bar_shift["required_skill_id"] is not None
    event_shift = next(s for s in suggested["suggestions"] if s["kind"] == "event")
    # Volunteers arrive half an hour before the concert.
    assert datetime.fromisoformat(event_shift["starts_at"]) == _at(fair, 21) - timedelta(minutes=30)

    keys = [bar_shift["key"], event_shift["key"], "zone:unknown"]
    applied = client.post(url, json={"keys": keys}, headers=headers)

    assert applied.status_code == 201
    assert len(applied.json()["created"]) == 2
    assert applied.json()["skipped"] == ["zone:unknown"]
    assert len(client.get(url, headers=headers).json()["suggestions"]) == len(kinds) - 2
    assert db.scalars(select(Shift).where(Shift.fair_id == fair.id)).all()


def test_suggestions_are_hidden_from_other_organizations(
    client: TestClient,
    make_user: Callable[..., User],
    make_organization: Callable[[str], Organization],
    make_fair: Callable[..., Fair],
) -> None:
    fair = make_fair(make_organization("a-leva"), "fair")
    outsider = auth_header(make_user(organization=make_organization("other")))

    assert (
        client.get(f"{API}/fairs/{fair.id}/shift-suggestions", headers=outsider).status_code == 404
    )
    assert client.get(f"{API}/fairs/{fair.id}/schedule", headers=outsider).status_code == 404


def test_reminders_are_sent_once_the_day_before(
    db: Session,
    mailbox: Mailbox,
    make_user: Callable[..., User],
    make_organization: Callable[[str], Organization],
    make_fair: Callable[..., Fair],
) -> None:
    organization = make_organization("a-leva")
    fair = make_fair(organization, "fair")
    volunteer, declined = make_user(organization=organization), make_user(organization=organization)
    shift = _shift(db, fair, 9, 14)
    _assign(db, shift, volunteer, status=ShiftAssignmentStatus.ACCEPTED)
    _assign(db, shift, declined, status=ShiftAssignmentStatus.DECLINED)
    db.commit()
    the_day_before = _at(fair, 18, -1)

    first = send_shift_reminders(db, now=the_day_before)
    second = send_shift_reminders(db, now=the_day_before)
    too_early = send_shift_reminders(db, now=_at(fair, 18, -3))

    assert first.sent == 1
    assert second.sent == 0
    assert too_early.sent == 0
    texts = mailbox.texts_to(volunteer.email)
    assert len(texts) == 1
    assert "09:00" in texts[0]
    assert mailbox.texts_to(declined.email) == []
