"""Figures for grant applications, computed from the fair's modules so nobody retypes them."""

import uuid
from collections import Counter
from collections.abc import Iterable
from decimal import Decimal

from sqlalchemy import Select, func, select
from sqlalchemy.orm import Session

from app.models import (
    Announcement,
    Exhibitor,
    ExhibitorRegistration,
    Fair,
    GrantApplication,
    LocalOffer,
    Order,
    OrderLine,
    Payment,
    ProgramEvent,
    Shift,
    ShiftAssignment,
    Site,
    Sponsorship,
    Stand,
    Survey,
    SurveyResponse,
    VisitorBooking,
    Zone,
)
from app.models.enums import (
    BookingStatus,
    GrantApplicationStatus,
    OrderStatus,
    PayableType,
    PaymentStatus,
    RegistrationStatus,
    ShiftAssignmentStatus,
    SponsorshipStatus,
)
from app.schemas.report import (
    Activity,
    Budget,
    CategoryCount,
    ExpenseLine,
    GrantReport,
    IncomeLine,
    ReportFair,
    VolunteerValuation,
)

ZERO = Decimal(0)
_CENTS = Decimal("0.01")

_ACTIVE_REGISTRATIONS = (
    RegistrationStatus.SUBMITTED,
    RegistrationStatus.INCOMPLETE,
    RegistrationStatus.TO_CALL_BACK,
    RegistrationStatus.COMPLETE,
    RegistrationStatus.CONFIRMED,
)
_SPONSORSHIP_AGREED = (
    SponsorshipStatus.ACCEPTED,
    SponsorshipStatus.PAID,
    SponsorshipStatus.DISPLAYED,
)
_SPONSORSHIP_PAID = (SponsorshipStatus.PAID, SponsorshipStatus.DISPLAYED)
_GRANT_AWARDED = (
    GrantApplicationStatus.GRANTED,
    GrantApplicationStatus.PARTIALLY_GRANTED,
    GrantApplicationStatus.REPORT_DUE,
    GrantApplicationStatus.CLOSED,
)
_PLANNED_ASSIGNMENTS = (
    ShiftAssignmentStatus.PROPOSED,
    ShiftAssignmentStatus.ACCEPTED,
    ShiftAssignmentStatus.DONE,
)


def _total(values: Iterable[Decimal | None]) -> Decimal:
    return sum((value for value in values if value is not None), ZERO).quantize(_CENTS)


def _paid_payments(db: Session, payable_type: PayableType, ids: list[uuid.UUID]) -> Decimal:
    if not ids:
        return ZERO
    return _total(
        db.scalars(
            select(Payment.amount).where(
                Payment.payable_type == payable_type,
                Payment.payable_id.in_(ids),
                Payment.status == PaymentStatus.PAID,
            )
        )
    )


def _income(db: Session, fair_id: uuid.UUID) -> list[IncomeLine]:
    registrations = db.execute(
        select(ExhibitorRegistration.id, ExhibitorRegistration.fee_amount).where(
            ExhibitorRegistration.fair_id == fair_id,
            ExhibitorRegistration.status.in_(_ACTIVE_REGISTRATIONS),
        )
    ).all()
    sponsorships = db.scalars(
        select(Sponsorship).where(
            Sponsorship.fair_id == fair_id, Sponsorship.status.in_(_SPONSORSHIP_AGREED)
        )
    ).all()
    bookings = db.scalars(
        select(VisitorBooking).where(
            VisitorBooking.fair_id == fair_id, VisitorBooking.status != BookingStatus.CANCELLED
        )
    ).all()
    grants = db.scalars(
        select(GrantApplication).where(
            GrantApplication.fair_id == fair_id,
            GrantApplication.status != GrantApplicationStatus.REJECTED,
        )
    ).all()
    return [
        IncomeLine(
            key="exhibitor_fees",
            expected=_total(fee for _, fee in registrations),
            received=_paid_payments(
                db, PayableType.REGISTRATION, [row_id for row_id, _ in registrations]
            ),
        ),
        IncomeLine(
            key="sponsorships",
            expected=_total(s.amount or s.quote_amount for s in sponsorships),
            received=_total(
                s.amount or s.quote_amount for s in sponsorships if s.status in _SPONSORSHIP_PAID
            ),
        ),
        IncomeLine(
            key="entries",
            expected=_total(b.amount for b in bookings),
            received=_total(b.amount for b in bookings if b.status == BookingStatus.PAID),
        ),
        IncomeLine(
            key="grants",
            expected=_total(
                g.amount_granted if g.status in _GRANT_AWARDED else g.amount_requested
                for g in grants
            ),
            received=_total(g.amount_granted for g in grants if g.paid_at is not None),
        ),
    ]


def _expenses(db: Session, fair_id: uuid.UUID) -> list[ExpenseLine]:
    orders = db.scalars(
        select(Order).where(Order.fair_id == fair_id, Order.status != OrderStatus.CANCELLED)
    ).all()
    line_totals = dict(
        db.execute(
            select(OrderLine.order_id, func.sum(OrderLine.quantity * OrderLine.unit_price))
            .where(OrderLine.order_id.in_([order.id for order in orders]))
            .group_by(OrderLine.order_id)
        ).all()
    )
    amounts: dict[str, Decimal] = {}
    counts: Counter[str] = Counter()
    for order in orders:
        # The agreed total when known, otherwise the sum of the order lines.
        amount = order.total_amount
        if amount is None:
            amount = Decimal(line_totals.get(order.id) or 0)
        amounts[order.category] = amounts.get(order.category, ZERO) + amount
        counts[order.category] += 1
    return [
        ExpenseLine(category=category, orders=counts[category], amount=amount.quantize(_CENTS))
        for category, amount in sorted(amounts.items())
    ]


def _volunteers(db: Session, fair_id: uuid.UUID, hourly_rate: Decimal) -> VolunteerValuation:
    rows = db.execute(
        select(ShiftAssignment, Shift.starts_at, Shift.ends_at)
        .join(Shift, Shift.id == ShiftAssignment.shift_id)
        .where(Shift.fair_id == fair_id, ShiftAssignment.status.in_(_PLANNED_ASSIGNMENTS))
    ).all()
    planned = ZERO
    done = ZERO
    for assignment, starts_at, ends_at in rows:
        duration = Decimal((ends_at - starts_at).total_seconds()) / 3600
        planned += duration
        if assignment.hours_done is not None:
            done += assignment.hours_done
        elif assignment.status == ShiftAssignmentStatus.DONE:
            done += duration
    return VolunteerValuation(
        volunteers=len({assignment.user_id for assignment, _, _ in rows}),
        hours_planned=planned.quantize(_CENTS),
        hours_done=done.quantize(_CENTS),
        hourly_rate=hourly_rate,
        valuation=(done * hourly_rate).quantize(_CENTS),
    )


def _count(db: Session, statement: Select[int]) -> int:
    return db.scalar(statement) or 0


def _activity(db: Session, fair: Fair) -> Activity:
    activities = Counter(
        db.scalars(
            select(Exhibitor.activity_category)
            .join(ExhibitorRegistration, ExhibitorRegistration.exhibitor_id == Exhibitor.id)
            .where(
                ExhibitorRegistration.fair_id == fair.id,
                ExhibitorRegistration.status == RegistrationStatus.CONFIRMED,
            )
        )
    )
    program = Counter(
        db.scalars(select(ProgramEvent.category).where(ProgramEvent.fair_id == fair.id))
    )
    bookings = db.execute(
        select(
            func.count(VisitorBooking.id), func.coalesce(func.sum(VisitorBooking.quantity), 0)
        ).where(VisitorBooking.fair_id == fair.id, VisitorBooking.status != BookingStatus.CANCELLED)
    ).one()
    return Activity(
        exhibitors_confirmed=sum(activities.values()),
        exhibitors_by_activity=[
            CategoryCount(key=key, count=count) for key, count in sorted(activities.items())
        ],
        stands=_count(
            db,
            select(func.count(Stand.id))
            .join(Zone, Zone.id == Stand.zone_id)
            .join(Site, Site.id == Zone.site_id)
            .where(Site.fair_id == fair.id),
        ),
        program_events=sum(program.values()),
        program_by_category=[
            CategoryCount(key=key, count=count) for key, count in sorted(program.items())
        ],
        partners=_count(
            db,
            select(func.count(Sponsorship.id)).where(
                Sponsorship.fair_id == fair.id, Sponsorship.status.in_(_SPONSORSHIP_AGREED)
            ),
        ),
        bookings=int(bookings[0]),
        visitors_booked=int(bookings[1]),
        survey_responses=_count(
            db,
            select(func.count(SurveyResponse.id))
            .join(Survey, Survey.id == SurveyResponse.survey_id)
            .where(Survey.fair_id == fair.id),
        ),
        announcements_published=_count(
            db,
            select(func.count(Announcement.id)).where(
                Announcement.fair_id == fair.id, Announcement.published_at.is_not(None)
            ),
        ),
        local_offers=_count(
            db,
            select(func.count(LocalOffer.id)).where(
                LocalOffer.organization_id == fair.organization_id,
                (LocalOffer.fair_id == fair.id) | LocalOffer.fair_id.is_(None),
            ),
        ),
    )


def grant_report(db: Session, fair: Fair, hourly_rate: Decimal) -> GrantReport:
    income = _income(db, fair.id)
    expenses = _expenses(db, fair.id)
    expected = _total(line.expected for line in income)
    spent = _total(line.amount for line in expenses)
    sites = db.scalars(select(Site.name).where(Site.fair_id == fair.id).order_by(Site.name)).all()
    return GrantReport(
        fair=ReportFair(
            id=fair.id,
            name=fair.name,
            edition=fair.edition,
            start_date=fair.start_date,
            end_date=fair.end_date,
            expected_attendance=fair.expected_attendance,
            actual_attendance=fair.actual_attendance,
            sites=list(sites),
        ),
        budget=Budget(
            income=income,
            expenses=expenses,
            total_expected_income=expected,
            total_received_income=_total(line.received for line in income),
            total_expenses=spent,
            balance=expected - spent,
        ),
        volunteers=_volunteers(db, fair.id, hourly_rate),
        activity=_activity(db, fair),
    )
