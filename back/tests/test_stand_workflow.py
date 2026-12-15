from collections.abc import Callable
from datetime import date, timedelta
from decimal import Decimal

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models import (
    Exhibitor,
    ExhibitorRegistration,
    Fair,
    Organization,
    Site,
    Stand,
    User,
    Zone,
)
from app.models.enums import (
    ActivityCategory,
    FairStatus,
    RegistrationStatus,
    StandStatus,
    ZoneType,
)
from tests.support import Mailbox, auth_header


def _seed_layout(db: Session, fair: Fair) -> tuple[Site, Zone, Zone, Stand, Stand, Stand]:
    site = Site(
        fair_id=fair.id,
        name="Vezzani",
        latitude=Decimal("42.173600"),
        longitude=Decimal("9.246400"),
    )
    db.add(site)
    db.flush()
    zone_food = Zone(site_id=site.id, type=ZoneType.STANDS, name={"fr": "Halle gourmande"})
    zone_wood = Zone(site_id=site.id, type=ZoneType.STANDS, name={"fr": "Allée du bois"})
    db.add_all([zone_food, zone_wood])
    db.flush()

    stand_small = Stand(
        zone_id=zone_food.id, number="A1", length_m=Decimal(3), has_electricity=False
    )
    stand_elec = Stand(zone_id=zone_food.id, number="A2", length_m=Decimal(4), has_electricity=True)
    stand_wood = Stand(zone_id=zone_wood.id, number="B1", length_m=Decimal(6), has_electricity=True)
    db.add_all([stand_small, stand_elec, stand_wood])
    db.commit()
    return site, zone_food, zone_wood, stand_small, stand_elec, stand_wood


def test_stand_suggestion_uses_size_electricity_activity_and_history(
    client: TestClient,
    db: Session,
    make_organization: Callable[[str], Organization],
    make_user: Callable[..., User],
    make_fair: Callable[..., Fair],
) -> None:
    org = make_organization("a-leva-test")
    organizer = make_user(organization=org)
    headers = auth_header(organizer)

    # Previous edition where the exhibitor had stand B1.
    prev_fair = Fair(
        organization_id=org.id,
        name={"fr": "Foire 2026"},
        slug="foire-2026",
        start_date=date.today() - timedelta(days=365),
        end_date=date.today() - timedelta(days=364),
        status=FairStatus.ARCHIVED,
    )
    db.add(prev_fair)
    db.flush()
    prev_site = Site(fair_id=prev_fair.id, name="Vezzani")
    db.add(prev_site)
    db.flush()
    prev_zone = Zone(site_id=prev_site.id, type=ZoneType.STANDS, name={"fr": "Allée du bois"})
    db.add(prev_zone)
    db.flush()
    prev_stand = Stand(zone_id=prev_zone.id, number="B1", length_m=Decimal(6), has_electricity=True)
    db.add(prev_stand)
    db.flush()

    exhibitor_returning = Exhibitor(
        company_name="Atelier Castagnu",
        email="castagnu@example.com",
        activity_category=ActivityCategory.WOOD_CRAFT,
    )
    exhibitor_food_existing = Exhibitor(
        company_name="Fromagerie Demo",
        activity_category=ActivityCategory.FOOD,
    )
    exhibitor_food_new = Exhibitor(
        company_name="Miel Demo",
        email="miel@example.com",
        activity_category=ActivityCategory.FOOD,
    )
    db.add_all([exhibitor_returning, exhibitor_food_existing, exhibitor_food_new])
    db.flush()

    db.add(
        ExhibitorRegistration(
            exhibitor_id=exhibitor_returning.id,
            fair_id=prev_fair.id,
            status=RegistrationStatus.CONFIRMED,
            linear_meters=Decimal(6),
            needs_electricity=True,
            stand_id=prev_stand.id,
            stand_status=StandStatus.ASSIGNED,
        )
    )
    db.commit()

    fair = make_fair(org, "foire-2027")
    _, _, _, stand_small, stand_elec, stand_wood = _seed_layout(db, fair)

    # Place an existing food exhibitor in zone_food to test activity grouping.
    db.add(
        ExhibitorRegistration(
            exhibitor_id=exhibitor_food_existing.id,
            fair_id=fair.id,
            status=RegistrationStatus.CONFIRMED,
            linear_meters=Decimal(3),
            needs_electricity=False,
            stand_id=stand_small.id,
            stand_status=StandStatus.ASSIGNED,
        )
    )
    reg_returning = ExhibitorRegistration(
        exhibitor_id=exhibitor_returning.id,
        fair_id=fair.id,
        status=RegistrationStatus.COMPLETE,
        linear_meters=Decimal(4),
        needs_electricity=True,
    )
    reg_food = ExhibitorRegistration(
        exhibitor_id=exhibitor_food_new.id,
        fair_id=fair.id,
        status=RegistrationStatus.COMPLETE,
        linear_meters=Decimal(4),
        needs_electricity=True,
    )
    db.add_all([reg_returning, reg_food])
    db.commit()

    # Returning exhibitor gets previous stand B1 suggested first.
    res = client.post(f"/api/v1/registrations/{reg_returning.id}/suggest-stand", headers=headers)
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["stand_id"] == str(stand_wood.id)
    assert "previous_edition_stand" in body["reasons"]

    # Food exhibitor needing electricity gets A2 (same activity zone + exact size + electricity).
    res_food = client.post(f"/api/v1/registrations/{reg_food.id}/suggest-stand", headers=headers)
    assert res_food.status_code == 200, res_food.text
    body_food = res_food.json()
    assert body_food["stand_id"] == str(stand_elec.id)
    assert "same_activity_zone" in body_food["reasons"]
    assert "exact_size_fit" in body_food["reasons"]

    # Suggested stands stay hidden on the public fair map until confirmed.
    public_res = client.get(f"/api/v1/public/fairs/{fair.slug}")
    assert public_res.status_code == 200
    public_stands = {
        stand["number"]: stand["exhibitor_name"]
        for zone in public_res.json()["zones"]
        for stand in zone["stands"]
    }
    assert public_stands["A1"] == "Fromagerie Demo"
    assert public_stands["A2"] is None
    assert public_stands["B1"] is None


def test_confirm_stand_and_request_missing_send_emails(
    client: TestClient,
    db: Session,
    mailbox: Mailbox,
    make_organization: Callable[[str], Organization],
    make_user: Callable[..., User],
    make_fair: Callable[..., Fair],
) -> None:
    org = make_organization("org-workflow")
    other_org = make_organization("org-other")
    organizer = make_user(organization=org)
    outsider = make_user(organization=other_org)
    fair = make_fair(org, "fair-workflow")
    _, _, _, _, stand_elec, _ = _seed_layout(db, fair)

    exhibitor = Exhibitor(
        company_name="Couteaux Demo",
        email="couteaux@example.com",
        activity_category=ActivityCategory.MISC_CRAFT,
    )
    db.add(exhibitor)
    db.flush()
    reg = ExhibitorRegistration(
        exhibitor_id=exhibitor.id,
        fair_id=fair.id,
        status=RegistrationStatus.SUBMITTED,
        linear_meters=Decimal(3),
        needs_electricity=True,
    )
    db.add(reg)
    db.commit()

    # Outsider cannot touch this registration.
    assert (
        client.post(
            f"/api/v1/registrations/{reg.id}/request-missing",
            headers=auth_header(outsider),
            json={"missing_items": "Attestation assurance"},
        ).status_code
        == 404
    )

    # Mark incomplete and send e-mail listing missing items.
    missing_res = client.post(
        f"/api/v1/registrations/{reg.id}/request-missing",
        headers=auth_header(organizer),
        json={"missing_items": "Extrait Kbis et attestation RC Pro", "locale": "fr"},
    )
    assert missing_res.status_code == 200, missing_res.text
    assert missing_res.json()["registration"]["status"] == "incomplete"
    assert missing_res.json()["email_sent"] is True
    texts = mailbox.texts_to("couteaux@example.com")
    assert any("Extrait Kbis et attestation RC Pro" in text for text in texts)

    # Confirm and assign stand -> sends stand number by e-mail and publishes on public map.
    confirm_res = client.post(
        f"/api/v1/registrations/{reg.id}/confirm-stand",
        headers=auth_header(organizer),
        json={"stand_id": str(stand_elec.id), "locale": "fr"},
    )
    assert confirm_res.status_code == 200, confirm_res.text
    assert confirm_res.json()["stand_number"] == "A2"
    assert confirm_res.json()["registration"]["status"] == "confirmed"
    assert confirm_res.json()["registration"]["stand_status"] == "assigned"
    assert confirm_res.json()["email_sent"] is True

    texts_after = mailbox.texts_to("couteaux@example.com")
    assert any("A2" in text for text in texts_after)

    public_res = client.get(f"/api/v1/public/fairs/{fair.slug}")
    public_stands = {
        stand["number"]: stand["exhibitor_name"]
        for zone in public_res.json()["zones"]
        for stand in zone["stands"]
    }
    assert public_stands["A2"] == "Couteaux Demo"


def test_public_map_links_only_a_web_address_of_the_stand_holder(
    client: TestClient,
    db: Session,
    make_organization: Callable[[str], Organization],
    make_fair: Callable[..., Fair],
) -> None:
    org = make_organization("org-websites")
    fair = make_fair(org, "fair-websites")
    _, _, _, stand_small, stand_elec, _ = _seed_layout(db, fair)
    holders = [
        (stand_small, "Scierie Site", "https://scierie.example.org"),
        # Imported spreadsheets can hold anything: never turn it into a link.
        (stand_elec, "Scierie Script", "javascript:alert(1)"),
    ]
    for stand, name, website in holders:
        exhibitor = Exhibitor(
            company_name=name,
            email=f"{name.split()[1].lower()}@example.com",
            phone="06 00 00 00 00",
            website=website,
            activity_category=ActivityCategory.FORESTRY,
        )
        db.add(exhibitor)
        db.flush()
        db.add(
            ExhibitorRegistration(
                exhibitor_id=exhibitor.id,
                fair_id=fair.id,
                status=RegistrationStatus.CONFIRMED,
                stand_id=stand.id,
                stand_status=StandStatus.ASSIGNED,
                linear_meters=Decimal(3),
                needs_electricity=False,
            )
        )
    db.commit()

    response = client.get(f"/api/v1/public/fairs/{fair.slug}")
    assert response.status_code == 200
    stands = {
        stand["number"]: stand for zone in response.json()["zones"] for stand in zone["stands"]
    }
    assert stands["A1"]["exhibitor_name"] == "Scierie Site"
    assert stands["A1"]["exhibitor_website"] == "https://scierie.example.org"
    assert stands["A2"]["exhibitor_website"] is None
    assert stands["B1"]["exhibitor_website"] is None
    # Contact details never reach the public map.
    assert "example.com" not in response.text
    assert "06 00 00 00 00" not in response.text
