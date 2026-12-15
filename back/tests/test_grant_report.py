from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from decimal import Decimal

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models import (
    Exhibitor,
    ExhibitorRegistration,
    Fair,
    Funder,
    GrantApplication,
    Order,
    OrderLine,
    Organization,
    Payment,
    Shift,
    ShiftAssignment,
    Site,
    Sponsor,
    Sponsorship,
    User,
    VisitorBooking,
)
from app.models.enums import (
    ActivityCategory,
    BookingStatus,
    FunderType,
    GrantApplicationStatus,
    OrderStatus,
    PayableType,
    PaymentMethod,
    PaymentStatus,
    RegistrationStatus,
    ShiftAssignmentStatus,
    SponsorshipStatus,
    SupplyCategory,
)
from tests.support import auth_header


def _seed(db: Session, organization: Organization, fair: Fair, volunteer: User) -> None:
    db.add(Site(fair_id=fair.id, name="Vezzani"))
    exhibitor = Exhibitor(company_name="Bois", activity_category=ActivityCategory.WOOD_CRAFT)
    db.add(exhibitor)
    db.flush()
    registration = ExhibitorRegistration(
        exhibitor_id=exhibitor.id,
        fair_id=fair.id,
        status=RegistrationStatus.CONFIRMED,
        linear_meters=Decimal(4),
        fee_amount=Decimal(60),
    )
    sponsor = Sponsor(organization_id=organization.id, company_name="Scierie")
    funder = Funder(organization_id=organization.id, name="Collectivité", type=FunderType.PUBLIC)
    db.add_all([registration, sponsor, funder])
    db.flush()
    start = datetime(2027, 7, 10, 9, tzinfo=UTC)
    shift = Shift(
        fair_id=fair.id, title={"fr": "Bar"}, starts_at=start, ends_at=start + timedelta(hours=4)
    )
    order = Order(
        fair_id=fair.id,
        category=SupplyCategory.DRINKS,
        title="Boissons",
        status=OrderStatus.ORDERED,
    )
    db.add_all(
        [
            shift,
            order,
            Order(
                fair_id=fair.id,
                category=SupplyCategory.TENT_RENTAL,
                title="Chapiteau",
                total_amount=Decimal(500),
            ),
            Order(
                fair_id=fair.id,
                category=SupplyCategory.TENT_RENTAL,
                title="Annulé",
                total_amount=Decimal(999),
                status=OrderStatus.CANCELLED,
            ),
            Sponsorship(
                sponsor_id=sponsor.id,
                fair_id=fair.id,
                status=SponsorshipStatus.PAID,
                amount=Decimal(100),
            ),
            VisitorBooking(
                fair_id=fair.id,
                quantity=2,
                amount=Decimal(6),
                status=BookingStatus.PAID,
                anonymize_after=fair.end_date,
            ),
            VisitorBooking(
                fair_id=fair.id, quantity=1, amount=Decimal(3), anonymize_after=fair.end_date
            ),
            GrantApplication(
                organization_id=organization.id,
                fair_id=fair.id,
                funder_id=funder.id,
                status=GrantApplicationStatus.GRANTED,
                amount_requested=Decimal(2000),
                amount_granted=Decimal(1500),
            ),
            Payment(
                organization_id=organization.id,
                payable_type=PayableType.REGISTRATION,
                payable_id=registration.id,
                amount=Decimal(60),
                method=PaymentMethod.CHEQUE,
                status=PaymentStatus.PAID,
            ),
        ]
    )
    db.flush()
    db.add_all(
        [
            OrderLine(order_id=order.id, label="Eau", quantity=Decimal(10), unit_price=Decimal(2)),
            ShiftAssignment(
                shift_id=shift.id, user_id=volunteer.id, status=ShiftAssignmentStatus.DONE
            ),
        ]
    )
    db.commit()


def test_report_is_generated_from_the_fair_modules(
    client: TestClient,
    db: Session,
    make_user: Callable[..., User],
    make_organization: Callable[[str], Organization],
    make_fair: Callable[..., Fair],
) -> None:
    organization = make_organization("a-leva")
    fair = make_fair(organization, "festa")
    volunteer = make_user(organization=organization)
    _seed(db, organization, fair, volunteer)

    response = client.get(
        f"/api/v1/fairs/{fair.id}/grant-report",
        params={"hourly_rate": "12.50"},
        headers=auth_header(volunteer),
    )

    assert response.status_code == 200
    report = response.json()
    assert report["fair"]["sites"] == ["Vezzani"]
    income = {
        line["key"]: (line["expected"], line["received"]) for line in report["budget"]["income"]
    }
    assert income == {
        "exhibitor_fees": ("60.00", "60.00"),
        "sponsorships": ("100.00", "100.00"),
        "entries": ("9.00", "6.00"),
        "grants": ("1500.00", "0.00"),
    }
    assert report["budget"]["expenses"] == [
        {"category": "drinks", "orders": 1, "amount": "20.00"},
        {"category": "tent_rental", "orders": 1, "amount": "500.00"},
    ]
    assert report["budget"]["balance"] == "1149.00"
    assert report["volunteers"] == {
        "volunteers": 1,
        "hours_planned": "4.00",
        "hours_done": "4.00",
        "hourly_rate": "12.50",
        "valuation": "50.00",
    }
    assert report["activity"]["exhibitors_by_activity"] == [{"key": "wood_craft", "count": 1}]
    assert report["activity"]["visitors_booked"] == 3
    assert report["activity"]["partners"] == 1


def test_report_of_another_organization_is_hidden(
    client: TestClient,
    make_user: Callable[..., User],
    make_organization: Callable[[str], Organization],
    make_fair: Callable[..., Fair],
) -> None:
    fair = make_fair(make_organization("other"), "fiera")
    headers = auth_header(make_user(organization=make_organization("a-leva")))

    assert client.get(f"/api/v1/fairs/{fair.id}/grant-report", headers=headers).status_code == 404
