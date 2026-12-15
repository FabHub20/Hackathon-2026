import re
from collections.abc import Callable
from datetime import UTC, datetime
from decimal import Decimal

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Fair, Organization, PartnershipOffer, Sponsorship, VisitorBooking
from app.models.enums import SponsorshipStatus
from tests.support import Mailbox

API = "/api/v1/public"
EMAIL = "partner@example.com"
PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 32


def _token(mailbox: Mailbox, address: str, kind: str) -> str:
    [text] = mailbox.texts_to(address)
    match = re.search(rf"/access/{kind}#token=([\w-]+)", text)
    assert match is not None
    return match.group(1)


def _request_partnership(client: TestClient, offer_code: str | None = "quarter") -> int:
    body = {
        "company_name": "Scierie",
        "contact_name": "Contact",
        "email": EMAIL,
        "offer_code": offer_code,
        "consent": True,
    }
    return client.post(f"{API}/fairs/festa/sponsorships", json=body).status_code


def test_partner_follows_the_request_through_its_link(
    client: TestClient,
    db: Session,
    mailbox: Mailbox,
    make_organization: Callable[[str], Organization],
    make_fair: Callable[..., Fair],
) -> None:
    fair = make_fair(make_organization("a-leva"), "festa")
    db.add(
        PartnershipOffer(fair_id=fair.id, code="quarter", name={"fr": "Quart"}, price=Decimal(50))
    )
    db.commit()

    status = _request_partnership(client)
    headers = {"X-Access-Token": _token(mailbox, EMAIL, "sponsorship")}
    too_early = client.post(f"{API}/sponsorships/me/accept", headers=headers)
    sponsorship = db.scalars(select(Sponsorship)).one()
    sponsorship.status = SponsorshipStatus.QUOTED
    sponsorship.quote_amount = Decimal(50)
    sponsorship.is_displayed = True
    db.commit()
    accepted = client.post(f"{API}/sponsorships/me/accept", headers=headers)
    logo = client.put(
        f"{API}/sponsorships/me/logo",
        files={"file": ("logo.png", PNG, "image/png")},
        headers=headers,
    )

    assert status == 202
    assert too_early.status_code == 409
    assert accepted.json()["status"] == "accepted"
    assert accepted.json()["offer"]["code"] == "quarter"
    # A new logo must be validated again before it is shown.
    assert logo.json()["has_logo"] is True
    assert logo.json()["is_displayed"] is False


def test_unknown_offer_is_rejected(
    client: TestClient,
    make_organization: Callable[[str], Organization],
    make_fair: Callable[..., Fair],
) -> None:
    make_fair(make_organization("a-leva"), "festa")

    assert _request_partnership(client, offer_code="gold") == 422


def test_booking_is_priced_and_scheduled_for_anonymization(
    client: TestClient,
    db: Session,
    mailbox: Mailbox,
    make_organization: Callable[[str], Organization],
    make_fair: Callable[..., Fair],
) -> None:
    fair = make_fair(make_organization("a-leva"), "festa")
    body = {"full_name": "Visitor", "email": "visitor@example.com", "quantity": 3, "consent": True}

    response = client.post(f"{API}/fairs/festa/bookings", json=body)
    mine = client.get(
        f"{API}/bookings/me",
        headers={"X-Access-Token": _token(mailbox, "visitor@example.com", "booking")},
    )

    assert response.status_code == 202
    assert mine.json()["amount"] == "9.00"
    assert mine.json()["status"] == "pending"
    booking = db.scalars(select(VisitorBooking)).one()
    assert (booking.anonymize_after - fair.end_date).days == 90
    assert booking.consent_at is not None
    assert booking.consent_at <= datetime.now(UTC)
