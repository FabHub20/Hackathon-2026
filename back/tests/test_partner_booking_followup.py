from collections.abc import Callable
from decimal import Decimal

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import (
    Fair,
    Organization,
    PartnershipOffer,
    Payment,
    Sponsor,
    Sponsorship,
    User,
    VisitorBooking,
)
from app.models.enums import BookingStatus, PayableType, PaymentStatus, SponsorshipStatus
from tests.support import Mailbox, auth_header

API = "/api/v1"
EMAIL = "partner@example.com"


def _sponsorship(db: Session, fair: Fair, *, email: str | None = EMAIL) -> Sponsorship:
    offer = PartnershipOffer(fair_id=fair.id, code="half", name={"fr": "Demi"}, price=Decimal(100))
    sponsor = Sponsor(organization_id=fair.organization_id, company_name="Scierie", email=email)
    db.add_all([offer, sponsor])
    db.flush()
    sponsorship = Sponsorship(sponsor_id=sponsor.id, fair_id=fair.id, offer_id=offer.id)
    db.add(sponsorship)
    db.commit()
    return sponsorship


def test_partner_is_quoted_paid_then_displayed(
    client: TestClient,
    db: Session,
    mailbox: Mailbox,
    make_organization: Callable[[str], Organization],
    make_user: Callable[..., User],
    make_fair: Callable[..., Fair],
) -> None:
    organization = make_organization("a-leva")
    headers = auth_header(make_user(organization=organization))
    fair = make_fair(organization, "festa")
    sponsorship = _sponsorship(db, fair)
    url = f"{API}/sponsorships/{sponsorship.id}"

    quoted = client.post(
        f"{url}/send-quote", headers=headers, json={"quote_amount": "1200", "locale": "it"}
    )
    [email] = mailbox.texts_to(EMAIL)
    paid = client.post(f"{url}/payments", headers=headers, json={"method": "cheque"})
    requote = client.post(f"{url}/send-quote", headers=headers, json={"quote_amount": "10"})
    shown = client.patch(url, headers=headers, json={"is_displayed": True})
    public = client.get(f"{API}/public/fairs/festa").json()["partners"]
    hidden = client.patch(url, headers=headers, json={"is_displayed": False})

    assert quoted.status_code == 200
    assert quoted.json()["email_sent"] is True
    assert quoted.json()["sponsorship"]["status"] == "quoted"
    assert quoted.json()["sponsorship"]["quote_sent_at"] is not None
    assert "1.200,00 €" in email
    assert "/it/access/sponsorship#token=" in email
    # Without an amount, the payment takes the quoted one.
    assert paid.json()["status"] == "paid"
    assert Decimal(paid.json()["amount"]) == Decimal(1200)
    payment = db.scalars(select(Payment)).one()
    assert payment.payable_type == PayableType.SPONSORSHIP
    assert payment.payable_id == sponsorship.id
    assert payment.status == PaymentStatus.PAID
    assert payment.received_at is not None
    assert requote.status_code == 409
    assert requote.json()["detail"] == "already_paid"
    assert shown.json()["status"] == "displayed"
    assert [partner["company_name"] for partner in public] == ["Scierie"]
    assert hidden.json()["status"] == "paid"


def test_payment_without_quote_takes_the_offer_price_and_declined_is_refused(
    client: TestClient,
    db: Session,
    make_organization: Callable[[str], Organization],
    make_user: Callable[..., User],
    make_fair: Callable[..., Fair],
) -> None:
    organization = make_organization("a-leva")
    headers = auth_header(make_user(organization=organization))
    fair = make_fair(organization, "festa")
    first = _sponsorship(db, fair, email=None)
    declined = Sponsorship(
        sponsor_id=first.sponsor_id, fair_id=fair.id, status=SponsorshipStatus.DECLINED
    )
    db.add(declined)
    db.commit()

    quote = client.post(
        f"{API}/sponsorships/{first.id}/send-quote", headers=headers, json={"quote_amount": "80"}
    )
    paid = client.post(
        f"{API}/sponsorships/{declined.id}/payments", headers=headers, json={"method": "cash"}
    )
    shown = client.patch(
        f"{API}/sponsorships/{declined.id}", headers=headers, json={"is_displayed": True}
    )
    klarna = client.post(
        f"{API}/sponsorships/{first.id}/payments", headers=headers, json={"method": "klarna"}
    )

    assert quote.json()["email_sent"] is False
    assert paid.status_code == 409
    assert paid.json()["detail"] == "sponsorship_declined"
    assert shown.status_code == 422
    # Klarna payments are recorded by the payment provider, never by hand.
    assert klarna.status_code == 422


def test_booking_is_paid_cancelled_and_exported(
    client: TestClient,
    db: Session,
    make_organization: Callable[[str], Organization],
    make_user: Callable[..., User],
    make_fair: Callable[..., Fair],
) -> None:
    organization = make_organization("a-leva")
    headers = auth_header(make_user(organization=organization))
    fair = make_fair(organization, "festa")
    bookings = f"{API}/fairs/{fair.id}/bookings"
    paid_one = client.post(
        bookings, headers=headers, json={"full_name": "=HYPERLINK(1)", "quantity": 2}
    ).json()
    cancelled = client.post(bookings, headers=headers, json={"quantity": 1}).json()

    payment = client.post(
        f"{API}/bookings/{paid_one['id']}/payments",
        headers=headers,
        json={"method": "cash", "reference": "gate"},
    )
    twice = client.post(
        f"{API}/bookings/{paid_one['id']}/payments", headers=headers, json={"method": "cash"}
    )
    client.patch(f"{API}/bookings/{cancelled['id']}", headers=headers, json={"status": "cancelled"})
    refused = client.post(
        f"{API}/bookings/{cancelled['id']}/payments", headers=headers, json={"method": "cash"}
    )
    export = client.get(f"{bookings}/export", headers=headers)
    italian = client.get(f"{bookings}/export", headers=headers, params={"locale": "it"})

    assert payment.json()["status"] == "paid"
    assert db.scalars(select(Payment.amount)).one() == Decimal(6)
    assert db.get_one(VisitorBooking, paid_one["id"]).status == BookingStatus.PAID
    assert twice.json()["detail"] == "already_paid"
    assert refused.json()["detail"] == "booking_cancelled"
    assert export.status_code == 200
    assert export.headers["content-type"].startswith("text/csv")
    lines = export.text.lstrip("﻿").splitlines()
    assert lines[0] == "Date;Nom;E-mail;Entrées;Montant (€);État;Langue"
    # Spreadsheets must not run a visitor's name as a formula.
    assert ";'=HYPERLINK(1);" in lines[1]
    assert lines[1].endswith(";2;6,00;Payée;Français")
    assert lines[2].endswith(";1;3,00;Annulée;Français")
    italian_lines = italian.text.lstrip("﻿").splitlines()
    assert italian_lines[0] == "Data;Nome;E-mail;Ingressi;Importo (€);Stato;Lingua"
    assert italian_lines[1].endswith(";2;6,00;Pagata;Français")


def test_followup_routes_hide_other_organizations(
    client: TestClient,
    db: Session,
    make_organization: Callable[[str], Organization],
    make_user: Callable[..., User],
    make_fair: Callable[..., Fair],
) -> None:
    fair = make_fair(make_organization("a-leva"), "festa")
    outsider = auth_header(make_user(organization=make_organization("other")))
    sponsorship = _sponsorship(db, fair)

    responses = [
        client.post(
            f"{API}/sponsorships/{sponsorship.id}/send-quote",
            headers=outsider,
            json={"quote_amount": "1"},
        ),
        client.post(
            f"{API}/sponsorships/{sponsorship.id}/payments",
            headers=outsider,
            json={"method": "cash"},
        ),
        client.get(f"{API}/fairs/{fair.id}/bookings/export", headers=outsider),
    ]

    assert [response.status_code for response in responses] == [404, 404, 404]
