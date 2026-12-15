"""Members' skills and availability, the volunteer overview, "my shifts" and "my tasks"."""

from collections.abc import Callable
from datetime import datetime, time, timedelta

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models import Fair, Organization, Shift, ShiftAssignment, Skill, Task, User
from app.models.enums import ShiftAssignmentStatus
from app.services.shift_suggestions import FAIR_TIME_ZONE
from tests.support import auth_header

API = "/api/v1"


def _at(fair: Fair, hour: int, day: int = 0) -> datetime:
    return datetime.combine(fair.start_date + timedelta(days=day), time(hour), FAIR_TIME_ZONE)


def _skill(db: Session, organization: Organization, code: str) -> Skill:
    skill = Skill(organization_id=organization.id, code=code, label={"fr": code})
    db.add(skill)
    db.commit()
    return skill


def test_member_declares_skills_and_organizer_reads_them(
    client: TestClient,
    db: Session,
    make_user: Callable[..., User],
    make_organization: Callable[[str], Organization],
) -> None:
    organization = make_organization("a-leva")
    bar, kitchen = _skill(db, organization, "bar"), _skill(db, organization, "kitchen")
    volunteer = make_user(organization=organization)
    organizer = make_user(organization=organization)
    url = f"{API}/organizations/{organization.id}/members/{volunteer.id}/skills"

    saved = client.put(
        url,
        json={"skills": [{"skill_id": str(bar.id), "level": 3}, {"skill_id": str(kitchen.id)}]},
        headers=auth_header(volunteer),
    )
    replaced = client.put(
        url,
        json={"skills": [{"skill_id": str(kitchen.id), "level": 2}]},
        headers=auth_header(organizer),
    )
    read = client.get(url, headers=auth_header(organizer))

    assert saved.status_code == 200
    assert {item["level"] for item in saved.json()} == {1, 3}
    assert replaced.status_code == 200
    assert read.json() == [{"skill_id": str(kitchen.id), "level": 2}]


def test_skills_stay_inside_the_organization(
    client: TestClient,
    db: Session,
    make_user: Callable[..., User],
    make_organization: Callable[[str], Organization],
) -> None:
    organization = make_organization("a-leva")
    other = make_organization("other")
    foreign_skill = _skill(db, other, "bar")
    member = make_user(organization=organization)
    outsider = make_user(organization=other)
    headers = auth_header(member)

    foreign = client.put(
        f"{API}/organizations/{organization.id}/members/{member.id}/skills",
        json={"skills": [{"skill_id": str(foreign_skill.id)}]},
        headers=headers,
    )
    not_member = client.get(
        f"{API}/organizations/{organization.id}/members/{outsider.id}/skills", headers=headers
    )
    other_organization = client.get(
        f"{API}/organizations/{other.id}/members/{outsider.id}/skills", headers=headers
    )

    assert foreign.status_code == 422
    assert foreign.json()["detail"][0]["type"] == "invalid_reference"
    assert not_member.status_code == 404
    assert other_organization.status_code == 404


def test_availabilities_are_replaced_and_kept_near_the_fair(
    client: TestClient,
    make_user: Callable[..., User],
    make_organization: Callable[[str], Organization],
    make_fair: Callable[..., Fair],
) -> None:
    organization = make_organization("a-leva")
    fair = make_fair(organization, "fair")
    volunteer = make_user(organization=organization)
    url = f"{API}/fairs/{fair.id}/members/{volunteer.id}/availabilities"
    headers = auth_header(volunteer)
    morning = {"starts_at": _at(fair, 8).isoformat(), "ends_at": _at(fair, 13).isoformat()}
    evening = {"starts_at": _at(fair, 19).isoformat(), "ends_at": _at(fair, 23).isoformat()}

    client.put(url, json={"slots": [morning]}, headers=headers)
    replaced = client.put(url, json={"slots": [morning, evening]}, headers=headers)
    too_late = client.put(
        url,
        json={
            "slots": [
                {
                    "starts_at": _at(fair, 8, 10).isoformat(),
                    "ends_at": _at(fair, 12, 10).isoformat(),
                }
            ]
        },
        headers=headers,
    )

    assert replaced.status_code == 200
    assert len(replaced.json()) == 2
    assert too_late.status_code == 422
    assert too_late.json()["detail"][0]["type"] == "outside_fair_dates"
    assert len(client.get(url, headers=headers).json()) == 2


def test_volunteer_overview_lists_members_with_hours(
    client: TestClient,
    db: Session,
    make_user: Callable[..., User],
    make_organization: Callable[[str], Organization],
    make_fair: Callable[..., Fair],
) -> None:
    organization = make_organization("a-leva")
    fair = make_fair(organization, "fair")
    volunteer = make_user(organization=organization)
    shift = Shift(
        fair_id=fair.id, title={"fr": "Bar"}, starts_at=_at(fair, 9), ends_at=_at(fair, 14)
    )
    db.add(shift)
    db.flush()
    db.add(
        ShiftAssignment(shift_id=shift.id, user_id=volunteer.id, status=ShiftAssignmentStatus.DONE)
    )
    db.commit()

    overview = client.get(f"{API}/fairs/{fair.id}/volunteers", headers=auth_header(volunteer))
    hours = client.get(f"{API}/fairs/{fair.id}/volunteer-hours", headers=auth_header(volunteer))

    assert overview.status_code == 200
    row = overview.json()[0]
    assert row["shift_count"] == 1
    assert row["done_hours"] == "5.00"
    assert hours.json()["done_hours"] == "5.00"
    assert hours.json()["volunteer_count"] == 1


def test_my_shifts_show_place_and_contact_and_can_be_answered(
    client: TestClient,
    db: Session,
    make_user: Callable[..., User],
    make_organization: Callable[[str], Organization],
    make_fair: Callable[..., Fair],
) -> None:
    organization = make_organization("a-leva")
    fair = make_fair(organization, "fair")
    volunteer = make_user(organization=organization)
    contact = make_user(organization=organization)
    contact.phone = "06 12 34 56 78"
    shift = Shift(
        fair_id=fair.id,
        title={"fr": "Accueil"},
        starts_at=_at(fair, 9),
        ends_at=_at(fair, 14),
        contact_id=contact.id,
    )
    db.add(shift)
    db.flush()
    assignment = ShiftAssignment(shift_id=shift.id, user_id=volunteer.id)
    db.add(assignment)
    db.commit()
    headers = auth_header(volunteer)

    listed = client.get(f"{API}/me/shifts", headers=headers)
    accepted = client.patch(
        f"{API}/me/shift-assignments/{assignment.id}", json={"status": "accepted"}, headers=headers
    )
    by_someone_else = client.patch(
        f"{API}/me/shift-assignments/{assignment.id}",
        json={"status": "declined"},
        headers=auth_header(contact),
    )
    not_allowed = client.patch(
        f"{API}/me/shift-assignments/{assignment.id}", json={"status": "done"}, headers=headers
    )

    assert listed.status_code == 200
    mine = listed.json()[0]
    assert mine["contact_name"] == contact.full_name
    assert mine["contact_phone"] == "06 12 34 56 78"
    assert accepted.json()["status"] == "accepted"
    assert by_someone_else.status_code == 404
    assert not_allowed.status_code == 422


def test_closed_shift_cannot_be_declined(
    client: TestClient,
    db: Session,
    make_user: Callable[..., User],
    make_organization: Callable[[str], Organization],
    make_fair: Callable[..., Fair],
) -> None:
    organization = make_organization("a-leva")
    fair = make_fair(organization, "fair")
    volunteer = make_user(organization=organization)
    shift = Shift(
        fair_id=fair.id, title={"fr": "Bar"}, starts_at=_at(fair, 9), ends_at=_at(fair, 14)
    )
    db.add(shift)
    db.flush()
    assignment = ShiftAssignment(
        shift_id=shift.id, user_id=volunteer.id, status=ShiftAssignmentStatus.DONE
    )
    db.add(assignment)
    db.commit()

    response = client.patch(
        f"{API}/me/shift-assignments/{assignment.id}",
        json={"status": "declined"},
        headers=auth_header(volunteer),
    )

    assert response.status_code == 409
    assert response.json()["detail"] == "assignment_closed"


def test_my_tasks_list_and_update_only_my_own(
    client: TestClient,
    db: Session,
    make_user: Callable[..., User],
    make_organization: Callable[[str], Organization],
    make_fair: Callable[..., Fair],
) -> None:
    organization = make_organization("a-leva")
    fair = make_fair(organization, "fair")
    volunteer = make_user(organization=organization)
    colleague = make_user(organization=organization)
    mine = Task(fair_id=fair.id, title="Appeler l'exposant", assignee_id=volunteer.id)
    theirs = Task(fair_id=fair.id, title="Démarcher un partenaire", assignee_id=colleague.id)
    db.add_all([mine, theirs])
    db.commit()
    headers = auth_header(volunteer)

    listed = client.get(f"{API}/me/tasks", headers=headers)
    done = client.patch(f"{API}/me/tasks/{mine.id}", json={"status": "done"}, headers=headers)
    other = client.patch(f"{API}/me/tasks/{theirs.id}", json={"status": "done"}, headers=headers)

    assert [task["title"] for task in listed.json()] == ["Appeler l'exposant"]
    assert done.json()["status"] == "done"
    assert other.status_code == 404
    assert client.get(f"{API}/me/tasks", headers=headers).json() == []
