import re
from collections.abc import Callable, Iterator
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.access_links import issue_link
from app.models import Fair, Organization, Payment, Sponsor, Sponsorship, VisitorBooking
from app.models.enums import (
    BookingStatus,
    Locale,
    PaymentMethod,
    PaymentStatus,
    SponsorshipStatus,
)
from app.services.klarna import (
    CheckoutOrder,
    HostedSession,
    MerchantUrls,
    PaymentProviderError,
    SessionOutcome,
    SessionState,
    get_payment_provider,
    hosted_session_body,
    minor_units,
    outcome_of,
    payments_session_body,
)
from tests.support import Mailbox

API = "/api/v1/public"
VISITOR = "visitor@example.com"


class FakeKlarna:
    """Stands in for Klarna: records the orders and answers with the outcome set by the test."""

    def __init__(self) -> None:
        self.orders: list[CheckoutOrder] = []
        self.outcome = SessionOutcome.PENDING
        self.fail = False

    def create_session(self, order: CheckoutOrder) -> HostedSession:
        if self.fail:
            raise PaymentProviderError("down")
        self.orders.append(order)
        number = len(self.orders)
        return HostedSession(f"hpp-{number}", f"https://pay.klarna.test/{number}")

    def read_session(self, session_id: str) -> SessionState:
        order_id = "order-42" if self.outcome is SessionOutcome.PAID else None
        return SessionState(self.outcome, order_id)


@pytest.fixture
def klarna(client: TestClient) -> Iterator[FakeKlarna]:
    fake = FakeKlarna()
    app = client.app
    app.dependency_overrides[get_payment_provider] = lambda: fake  # type: ignore[attr-defined]
    yield fake
    app.dependency_overrides.pop(get_payment_provider)  # type: ignore[attr-defined]


def _booking_token(client: TestClient, mailbox: Mailbox) -> dict[str, str]:
    body = {"full_name": "Visitor", "email": VISITOR, "quantity": 2, "consent": True}
    assert client.post(f"{API}/fairs/festa/bookings", json=body).status_code == 202
    [text] = mailbox.texts_to(VISITOR)
    match = re.search(r"/access/booking#token=([\w-]+)", text)
    assert match is not None
    return {"X-Access-Token": match.group(1)}


def test_visitor_pays_a_booking_through_the_hosted_page(
    client: TestClient,
    db: Session,
    mailbox: Mailbox,
    klarna: FakeKlarna,
    make_organization: Callable[[str], Organization],
    make_fair: Callable[..., Fair],
) -> None:
    make_fair(make_organization("a-leva"), "festa")
    headers = _booking_token(client, mailbox)

    before = client.get(f"{API}/bookings/me", headers=headers).json()["payment"]
    started = client.post(f"{API}/bookings/me/payment", json={"locale": "it"}, headers=headers)
    still_pending = client.post(f"{API}/bookings/me/payment/refresh", headers=headers).json()
    klarna.outcome = SessionOutcome.PAID
    done = client.post(f"{API}/bookings/me/payment/refresh", headers=headers).json()
    again = client.post(f"{API}/bookings/me/payment", json={}, headers=headers)

    assert before == {"enabled": False, "amount_due": "6.00", "paid": False}
    assert started.status_code == 200
    assert started.json() == {"redirect_url": "https://pay.klarna.test/1"}
    [order] = klarna.orders
    assert order.amount == Decimal("6.00")
    assert order.quantity == 2
    assert order.country == "FR"
    assert order.urls.success.endswith("/it/access/booking?payment=success")
    # Local development runs without HTTPS: no status callback is requested.
    assert order.urls.status_update is None
    assert still_pending == {"paid": False, "amount_due": "6.00"}
    assert done == {"paid": True, "amount_due": None}
    assert again.status_code == 409
    assert again.json()["detail"] == "nothing_to_pay"
    payment = db.scalars(select(Payment)).one()
    assert payment.method == PaymentMethod.KLARNA
    assert payment.status == PaymentStatus.PAID
    assert payment.reference == "order-42"
    assert payment.received_at is not None
    assert db.scalars(select(VisitorBooking)).one().status == BookingStatus.PAID


def test_notification_is_checked_with_klarna_before_recording_the_payment(
    client: TestClient,
    db: Session,
    mailbox: Mailbox,
    klarna: FakeKlarna,
    make_organization: Callable[[str], Organization],
    make_fair: Callable[..., Fair],
) -> None:
    make_fair(make_organization("a-leva"), "festa")
    headers = _booking_token(client, mailbox)
    client.post(f"{API}/bookings/me/payment", json={}, headers=headers)
    notification = {"event_id": "e1", "session": {"session_id": "hpp-1", "status": "COMPLETED"}}

    # The body claims COMPLETED, but Klarna still says pending: nothing is recorded.
    forged = client.post("/api/v1/public/payments/klarna/notifications", json=notification)
    pending = db.scalars(select(Payment)).one().status
    klarna.outcome = SessionOutcome.PAID
    genuine = client.post("/api/v1/public/payments/klarna/notifications", json=notification)
    unknown = client.post(
        "/api/v1/public/payments/klarna/notifications", json={"session": {"session_id": "nope"}}
    )

    assert forged.status_code == 204
    assert pending == PaymentStatus.PENDING
    assert genuine.status_code == 204
    assert db.scalars(select(Payment)).one().status == PaymentStatus.PAID
    assert unknown.status_code == 204


def test_failed_session_marks_the_payment_failed(
    client: TestClient,
    db: Session,
    mailbox: Mailbox,
    klarna: FakeKlarna,
    make_organization: Callable[[str], Organization],
    make_fair: Callable[..., Fair],
) -> None:
    make_fair(make_organization("a-leva"), "festa")
    headers = _booking_token(client, mailbox)
    client.post(f"{API}/bookings/me/payment", json={}, headers=headers)
    klarna.outcome = SessionOutcome.FAILED

    state = client.post(f"{API}/bookings/me/payment/refresh", headers=headers).json()

    assert state == {"paid": False, "amount_due": "6.00"}
    assert db.scalars(select(Payment)).one().status == PaymentStatus.FAILED


def test_payment_is_refused_while_payments_are_off_or_klarna_is_down(
    client: TestClient,
    db: Session,
    mailbox: Mailbox,
    make_organization: Callable[[str], Organization],
    make_fair: Callable[..., Fair],
) -> None:
    make_fair(make_organization("a-leva"), "festa")
    headers = _booking_token(client, mailbox)

    off = client.post(f"{API}/bookings/me/payment", json={}, headers=headers)
    fake = FakeKlarna()
    fake.fail = True
    client.app.dependency_overrides[get_payment_provider] = lambda: fake  # type: ignore[attr-defined]
    down = client.post(f"{API}/bookings/me/payment", json={}, headers=headers)

    assert off.status_code == 503
    assert off.json()["detail"] == "payments_unavailable"
    assert down.status_code == 502
    # The pending payment of the failed attempt is not kept.
    assert db.scalars(select(Payment)).all() == []


def test_sponsorship_is_payable_once_the_quote_is_accepted(
    client: TestClient,
    db: Session,
    klarna: FakeKlarna,
    make_organization: Callable[[str], Organization],
    make_fair: Callable[..., Fair],
) -> None:
    organization = make_organization("a-leva")
    fair = make_fair(organization, "festa")
    sponsor = Sponsor(organization_id=organization.id, company_name="Scierie")
    db.add(sponsor)
    db.flush()
    sponsorship = Sponsorship(
        sponsor_id=sponsor.id,
        fair_id=fair.id,
        status=SponsorshipStatus.QUOTED,
        quote_amount=Decimal(100),
    )
    token = issue_link(sponsorship)
    db.add(sponsorship)
    db.commit()
    headers = {"X-Access-Token": token.value}

    too_early = client.post(f"{API}/sponsorships/me/payment", json={}, headers=headers)
    client.post(f"{API}/sponsorships/me/accept", headers=headers)
    started = client.post(f"{API}/sponsorships/me/payment", json={}, headers=headers)
    klarna.outcome = SessionOutcome.PAID
    client.post(f"{API}/sponsorships/me/payment/refresh", headers=headers)

    assert too_early.status_code == 409
    assert started.status_code == 200
    db.refresh(sponsorship)
    assert sponsorship.status == SponsorshipStatus.PAID
    assert sponsorship.amount == Decimal(100)


def test_klarna_request_bodies() -> None:
    order = CheckoutOrder(
        amount=Decimal("9.00"),
        currency="EUR",
        country="FR",
        locale=Locale.CO,
        description="Entrée - Festa",
        quantity=3,
        reference="ref",
        urls=MerchantUrls("https://s", "https://c", "https://f", "https://u"),
    )

    payments = payments_session_body(order)
    hosted = hosted_session_body(order, "https://api/payments/v1/sessions/x")

    assert minor_units(Decimal("12.345")) == 1235
    assert payments["order_amount"] == 900
    assert payments["locale"] == "fr-FR"
    [line] = payments["order_lines"]
    assert line["unit_price"] * line["quantity"] - line["total_discount_amount"] == 900
    assert hosted["options"] == {"place_order_mode": "CAPTURE_ORDER"}
    assert hosted["merchant_urls"]["status_update"] == "https://u"
    assert hosted["merchant_urls"]["back"] == "https://c"
    assert outcome_of("completed") is SessionOutcome.PAID
    assert outcome_of("TIMEOUT") is SessionOutcome.FAILED
    assert outcome_of("IN_PROGRESS") is SessionOutcome.PENDING
    assert outcome_of(None) is SessionOutcome.PENDING
