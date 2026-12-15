from collections.abc import Callable

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models import Exhibitor, Fair, Organization, Site, User, Zone
from app.models.enums import ZoneType
from tests.support import auth_header

API = "/api/v1"


def _zone(db: Session, fair: Fair) -> Zone:
    site = Site(fair_id=fair.id, name="VEZZANI")
    db.add(site)
    db.flush()
    zone = Zone(site_id=site.id, type=ZoneType.STAGE, name={"fr": "Scène"})
    db.add(zone)
    db.commit()
    return zone


def test_other_organizations_data_is_hidden(
    client: TestClient,
    make_user: Callable[..., User],
    make_organization: Callable[[str], Organization],
    make_fair: Callable[..., Fair],
) -> None:
    own = make_organization("a-leva")
    other_fair = make_fair(make_organization("other"), "other-fair")
    headers = auth_header(make_user(organization=own))

    assert client.get(f"{API}/fairs/{other_fair.id}", headers=headers).status_code == 404
    assert client.get(f"{API}/fairs/{other_fair.id}/sites", headers=headers).status_code == 404
    assert (
        client.patch(
            f"{API}/fairs/{other_fair.id}", json={"edition": 2}, headers=headers
        ).status_code
        == 404
    )
    assert client.get(f"{API}/fairs/{other_fair.id}/pricing", headers=headers).status_code == 404


def test_platform_admin_reads_every_organization(
    client: TestClient,
    make_user: Callable[..., User],
    make_organization: Callable[[str], Organization],
    make_fair: Callable[..., Fair],
) -> None:
    fair = make_fair(make_organization("a-leva"), "fair")

    response = client.get(f"{API}/fairs/{fair.id}", headers=auth_header(make_user(admin=True)))

    assert response.status_code == 200
    assert response.json()["slug"] == "fair"


def test_member_creates_and_lists_children_of_own_fair(
    client: TestClient,
    make_user: Callable[..., User],
    make_organization: Callable[[str], Organization],
    make_fair: Callable[..., Fair],
) -> None:
    organization = make_organization("a-leva")
    fair = make_fair(organization, "fair")
    headers = auth_header(make_user(organization=organization))

    created = client.post(f"{API}/fairs/{fair.id}/sites", json={"name": "PADULA"}, headers=headers)
    listed = client.get(f"{API}/fairs/{fair.id}/sites", headers=headers)

    assert created.status_code == 201
    assert created.json()["fair_id"] == str(fair.id)
    assert [site["name"] for site in listed.json()] == ["PADULA"]


def test_reference_to_another_fair_is_rejected(
    client: TestClient,
    db: Session,
    make_user: Callable[..., User],
    make_organization: Callable[[str], Organization],
    make_fair: Callable[..., Fair],
) -> None:
    organization = make_organization("a-leva")
    fair = make_fair(organization, "fair-2027")
    previous_zone = _zone(db, make_fair(organization, "fair-2026"))
    body = {
        "zone_id": str(previous_zone.id),
        "title": {"fr": "Concert"},
        "category": "concert",
        "starts_at": "2027-07-10T18:00:00+02:00",
        "ends_at": "2027-07-10T20:00:00+02:00",
    }

    response = client.post(
        f"{API}/fairs/{fair.id}/program-events",
        json=body,
        headers=auth_header(make_user(organization=organization)),
    )

    assert response.status_code == 422
    assert response.json()["detail"][0]["loc"] == ["body", "zone_id"]
    assert response.json()["detail"][0]["type"] == "invalid_reference"


def test_registration_fee_follows_the_fair_pricing(
    client: TestClient,
    db: Session,
    make_user: Callable[..., User],
    make_organization: Callable[[str], Organization],
    make_fair: Callable[..., Fair],
) -> None:
    organization = make_organization("a-leva")
    fair = make_fair(organization, "fair")
    exhibitor = Exhibitor(company_name="Scierie")
    db.add(exhibitor)
    db.commit()
    headers = auth_header(make_user(organization=organization))

    created = client.post(
        f"{API}/fairs/{fair.id}/registrations",
        json={"exhibitor_id": str(exhibitor.id), "linear_meters": "5", "needs_electricity": True},
        headers=headers,
    )
    updated = client.patch(
        f"{API}/registrations/{created.json()['id']}",
        json={"linear_meters": "2", "needs_electricity": False},
        headers=headers,
    )

    assert created.status_code == 201
    # 50 for 3 m, 2 extra metres at 10, electricity 30.
    assert created.json()["fee_amount"] == "100.00"
    assert updated.json()["fee_amount"] == "50.00"


def test_assigning_a_stand_requires_the_stand(
    client: TestClient,
    db: Session,
    make_user: Callable[..., User],
    make_organization: Callable[[str], Organization],
    make_fair: Callable[..., Fair],
) -> None:
    organization = make_organization("a-leva")
    fair = make_fair(organization, "fair")
    exhibitor = Exhibitor(company_name="Scierie")
    db.add(exhibitor)
    db.commit()
    headers = auth_header(make_user(organization=organization))
    registration = client.post(
        f"{API}/fairs/{fair.id}/registrations",
        json={"exhibitor_id": str(exhibitor.id), "linear_meters": "3"},
        headers=headers,
    ).json()

    response = client.patch(
        f"{API}/registrations/{registration['id']}",
        json={"stand_status": "assigned"},
        headers=headers,
    )

    assert response.status_code == 422
    assert response.json()["detail"][0]["loc"] == ["body", "stand_id"]


def test_duplicate_slug_is_a_conflict_naming_the_constraint(
    client: TestClient,
    make_user: Callable[..., User],
    make_organization: Callable[[str], Organization],
    make_fair: Callable[..., Fair],
) -> None:
    organization = make_organization("a-leva")
    make_fair(organization, "taken")
    body = {
        "name": {"fr": "Foire"},
        "slug": "taken",
        "start_date": "2027-07-10",
        "end_date": "2027-07-11",
    }

    response = client.post(
        f"{API}/organizations/{organization.id}/fairs",
        json=body,
        headers=auth_header(make_user(organization=organization)),
    )

    assert response.status_code == 409
    assert response.json() == {"detail": "already_exists", "constraint": "uq_fairs_slug"}
