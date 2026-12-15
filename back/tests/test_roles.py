"""Organizers manage the association; volunteers only see and fill in what concerns them."""

import re
from collections.abc import Callable
from datetime import datetime, time, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Fair, Membership, Organization, Shift, ShiftAssignment, Skill, Task, User
from app.models.enums import MemberRole
from app.services.shift_suggestions import FAIR_TIME_ZONE
from tests.support import Mailbox, auth_header

API = "/api/v1"
PASSWORD = "correct horse battery staple"


def _shift(db: Session, fair: Fair, volunteer: User) -> Shift:
    starts = datetime.combine(fair.start_date, time(9), FAIR_TIME_ZONE)
    shift = Shift(
        fair_id=fair.id,
        title={"fr": "Buvette"},
        starts_at=starts,
        ends_at=starts + timedelta(hours=4),
    )
    db.add(shift)
    db.flush()
    db.add(ShiftAssignment(shift_id=shift.id, user_id=volunteer.id))
    db.commit()
    return shift


# Valid bodies, so that the refusal comes from the role and not from validation.
BODIES: dict[str, dict[str, object]] = {
    "/organizations/{organization}/invitations": {"email": "ami@example.com"},
    "/organizations/{organization}/fairs": {
        "name": {"fr": "Foire"},
        "slug": "foire-2",
        "start_date": "2027-07-10",
        "end_date": "2027-07-11",
    },
    "/organizations/{organization}/skills": {"code": "bar", "label": {"fr": "Bar"}},
    "/fairs/{fair}/shifts": {
        "title": {"fr": "Buvette"},
        "starts_at": "2027-07-10T09:00:00+02:00",
        "ends_at": "2027-07-10T13:00:00+02:00",
    },
}


@pytest.mark.parametrize(
    ("method", "path"),
    [
        ("GET", "/organizations/{organization}"),
        ("PATCH", "/organizations/{organization}"),
        ("GET", "/organizations/{organization}/members"),
        ("GET", "/organizations/{organization}/invitations"),
        ("POST", "/organizations/{organization}/invitations"),
        ("POST", "/organizations/{organization}/fairs"),
        ("GET", "/organizations/{organization}/fairs"),
        ("GET", "/organizations/{organization}/skills"),
        ("POST", "/organizations/{organization}/skills"),
        ("GET", "/organizations/{organization}/sponsors"),
        ("GET", "/organizations/{organization}/local-offers"),
        ("GET", "/organizations/{organization}/survey-templates"),
        ("GET", "/organizations/{organization}/survey-statistics"),
        ("GET", "/fairs/{fair}"),
        ("PATCH", "/fairs/{fair}"),
        ("GET", "/fairs/{fair}/pricing"),
        ("GET", "/fairs/{fair}/registrations"),
        ("GET", "/fairs/{fair}/sites"),
        ("GET", "/fairs/{fair}/shifts"),
        ("POST", "/fairs/{fair}/shifts"),
        ("GET", "/fairs/{fair}/tasks"),
        ("GET", "/fairs/{fair}/schedule"),
        ("GET", "/fairs/{fair}/volunteers"),
        ("GET", "/fairs/{fair}/volunteer-hours"),
        ("GET", "/fairs/{fair}/shift-suggestions"),
        ("GET", "/fairs/{fair}/program-events"),
        ("GET", "/fairs/{fair}/announcements"),
        ("GET", "/fairs/{fair}/sponsorships"),
        ("GET", "/fairs/{fair}/bookings"),
        ("GET", "/fairs/{fair}/bookings/export"),
        ("GET", "/fairs/{fair}/surveys"),
        ("GET", "/shifts/{shift}"),
        ("GET", "/shifts/{shift}/candidates"),
        ("GET", "/shifts/{shift}/shift-assignments"),
    ],
)
def test_volunteer_cannot_reach_management(
    client: TestClient,
    db: Session,
    make_user: Callable[..., User],
    make_organization: Callable[[str], Organization],
    make_fair: Callable[..., Fair],
    method: str,
    path: str,
) -> None:
    organization = make_organization("a-leva")
    fair = make_fair(organization, "foire")
    volunteer = make_user(organization=organization, role=MemberRole.VOLUNTEER)
    shift = _shift(db, fair, volunteer)
    url = API + path.format(organization=organization.id, fair=fair.id, shift=shift.id)

    body = BODIES.get(path, {}) if method == "POST" else {}
    response = client.request(method, url, json=body, headers=auth_header(volunteer))

    assert response.status_code == 404


def test_volunteer_sees_no_exhibitor(
    client: TestClient,
    make_user: Callable[..., User],
    make_organization: Callable[[str], Organization],
) -> None:
    organization = make_organization("a-leva")
    volunteer = make_user(organization=organization, role=MemberRole.VOLUNTEER)

    listed = client.get(f"{API}/exhibitors", headers=auth_header(volunteer))
    created = client.post(
        f"{API}/exhibitors",
        json={"company_name": "Miel", "contact_name": "Ange", "email": "ange@example.com"},
        headers=auth_header(volunteer),
    )

    assert listed.json() == []
    assert created.status_code == 403


def test_volunteer_fills_in_only_their_own_profile(
    client: TestClient,
    db: Session,
    make_user: Callable[..., User],
    make_organization: Callable[[str], Organization],
    make_fair: Callable[..., Fair],
) -> None:
    organization = make_organization("a-leva")
    fair = make_fair(organization, "foire")
    skill = Skill(organization_id=organization.id, code="bar", label={"fr": "Bar"})
    db.add(skill)
    db.commit()
    volunteer = make_user(organization=organization, role=MemberRole.VOLUNTEER)
    other = make_user(organization=organization, role=MemberRole.VOLUNTEER)
    skills = {"skills": [{"skill_id": str(skill.id), "level": 2}]}
    starts = datetime.combine(fair.start_date, time(9), FAIR_TIME_ZONE)
    slots = {
        "slots": [
            {"starts_at": starts.isoformat(), "ends_at": (starts + timedelta(hours=4)).isoformat()}
        ]
    }
    headers = auth_header(volunteer)

    own_skills = client.put(
        f"{API}/organizations/{organization.id}/members/{volunteer.id}/skills",
        json=skills,
        headers=headers,
    )
    own_slots = client.put(
        f"{API}/fairs/{fair.id}/members/{volunteer.id}/availabilities", json=slots, headers=headers
    )
    other_skills = client.put(
        f"{API}/organizations/{organization.id}/members/{other.id}/skills",
        json=skills,
        headers=headers,
    )
    other_slots = client.get(
        f"{API}/fairs/{fair.id}/members/{other.id}/availabilities", headers=headers
    )
    profile = client.get(f"{API}/me/volunteering", headers=headers)

    assert own_skills.status_code == 200
    assert own_slots.status_code == 200
    assert other_skills.status_code == 404
    assert other_slots.status_code == 404
    [entry] = profile.json()
    assert entry["role"] == "volunteer"
    assert [item["code"] for item in entry["skills"]] == ["bar"]
    assert entry["my_skills"] == [{"skill_id": str(skill.id), "level": 2}]
    assert [len(item["slots"]) for item in entry["fairs"]] == [1]


def test_volunteer_answers_own_shifts_and_tasks(
    client: TestClient,
    db: Session,
    make_user: Callable[..., User],
    make_organization: Callable[[str], Organization],
    make_fair: Callable[..., Fair],
) -> None:
    organization = make_organization("a-leva")
    fair = make_fair(organization, "foire")
    volunteer = make_user(organization=organization, role=MemberRole.VOLUNTEER)
    _shift(db, fair, volunteer)
    task = Task(fair_id=fair.id, title="Appeler la mairie", assignee_id=volunteer.id)
    db.add(task)
    db.commit()
    headers = auth_header(volunteer)

    [shift] = client.get(f"{API}/me/shifts", headers=headers).json()
    answered = client.patch(
        f"{API}/me/shift-assignments/{shift['assignment_id']}",
        json={"status": "accepted"},
        headers=headers,
    )
    done = client.patch(f"{API}/me/tasks/{task.id}", json={"status": "done"}, headers=headers)
    direct = client.patch(f"{API}/tasks/{task.id}", json={"title": "Autre"}, headers=headers)

    assert answered.status_code == 200
    assert done.status_code == 200
    assert direct.status_code == 404


def test_me_tells_the_role_in_each_organization(
    client: TestClient,
    make_user: Callable[..., User],
    make_organization: Callable[[str], Organization],
    db: Session,
) -> None:
    leva = make_organization("a-leva")
    other = make_organization("autre")
    user = make_user(organization=leva, role=MemberRole.VOLUNTEER)
    db.add(Membership(user_id=user.id, organization_id=other.id, role=MemberRole.ORGANIZER))
    db.commit()

    me = client.get(f"{API}/auth/me", headers=auth_header(user)).json()

    assert {item["slug"]: item["role"] for item in me["organizations"]} == {
        "a-leva": "volunteer",
        "autre": "organizer",
    }


def test_invitation_gives_its_role_and_phone(
    client: TestClient,
    db: Session,
    make_user: Callable[..., User],
    make_organization: Callable[[str], Organization],
    mailbox: Mailbox,
) -> None:
    organization = make_organization("a-leva")
    organizer = make_user(organization=organization)
    invitations = f"{API}/organizations/{organization.id}/invitations"
    created = client.post(
        invitations,
        json={"email": "jeune@example.com", "phone": "+33611223344"},
        headers=auth_header(organizer),
    )
    client.post(
        invitations,
        json={"email": "orga@example.com", "role": "organizer"},
        headers=auth_header(organizer),
    )

    for address in ("jeune@example.com", "orga@example.com"):
        [text] = mailbox.texts_to(address)
        match = re.search(r"#token=([\w-]+)", text)
        assert match is not None
        accepted = client.post(
            f"{API}/auth/invitations/accept",
            json={
                "token": match.group(1),
                "full_name": "Nouveau",
                "password": PASSWORD,
                "consent": True,
            },
        )
        assert accepted.status_code == 200

    rows = db.execute(
        select(User.email, Membership.role).join(Membership, Membership.user_id == User.id)
    ).all()
    roles = {email: role for email, role in rows}
    assert created.json()["role"] == "volunteer"
    assert roles["jeune@example.com"] == MemberRole.VOLUNTEER
    assert roles["orga@example.com"] == MemberRole.ORGANIZER
    phone = db.scalar(select(User.phone).where(User.email == "jeune@example.com"))
    assert phone is not None


def test_organizer_changes_roles_but_not_their_own(
    client: TestClient,
    db: Session,
    make_user: Callable[..., User],
    make_organization: Callable[[str], Organization],
) -> None:
    organization = make_organization("a-leva")
    organizer = make_user(organization=organization)
    volunteer = make_user(organization=organization, role=MemberRole.VOLUNTEER)

    def membership_of(user: User) -> Membership:
        return db.scalars(select(Membership).where(Membership.user_id == user.id)).one()

    promoted = client.patch(
        f"{API}/memberships/{membership_of(volunteer).id}",
        json={"role": "organizer"},
        headers=auth_header(organizer),
    )
    own = client.patch(
        f"{API}/memberships/{membership_of(organizer).id}",
        json={"role": "volunteer"},
        headers=auth_header(organizer),
    )

    assert promoted.status_code == 200
    assert promoted.json()["role"] == "organizer"
    assert own.status_code == 409
    assert own.json() == {"detail": "cannot_change_own_role"}


def test_volunteer_cannot_change_roles(
    client: TestClient,
    db: Session,
    make_user: Callable[..., User],
    make_organization: Callable[[str], Organization],
) -> None:
    organization = make_organization("a-leva")
    volunteer = make_user(organization=organization, role=MemberRole.VOLUNTEER)
    membership = db.scalars(select(Membership).where(Membership.user_id == volunteer.id)).one()

    response = client.patch(
        f"{API}/memberships/{membership.id}",
        json={"role": "organizer"},
        headers=auth_header(volunteer),
    )

    assert response.status_code == 404
