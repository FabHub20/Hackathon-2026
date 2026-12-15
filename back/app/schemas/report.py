"""Grant report generated from the other modules: budget, volunteer valuation, activity."""

import uuid
from datetime import date
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel

from app.models.enums import ActivityCategory, Locale, ProgramCategory, SupplyCategory

IncomeKey = Literal["exhibitor_fees", "sponsorships", "entries", "grants"]


class ReportFair(BaseModel):
    id: uuid.UUID
    name: dict[Locale, str]
    edition: int | None
    start_date: date
    end_date: date
    expected_attendance: int | None
    actual_attendance: int | None
    sites: list[str]


class IncomeLine(BaseModel):
    key: IncomeKey
    # Expected from what is accepted or requested; received from what is recorded as paid.
    expected: Decimal
    received: Decimal


class ExpenseLine(BaseModel):
    category: SupplyCategory
    orders: int
    amount: Decimal


class Budget(BaseModel):
    income: list[IncomeLine]
    expenses: list[ExpenseLine]
    total_expected_income: Decimal
    total_received_income: Decimal
    total_expenses: Decimal
    # Expected income minus expenses.
    balance: Decimal


class VolunteerValuation(BaseModel):
    volunteers: int
    hours_planned: Decimal
    hours_done: Decimal
    hourly_rate: Decimal
    # Contribution in kind: hours done times the hourly rate.
    valuation: Decimal


class CategoryCount[K](BaseModel):
    key: K
    count: int


class Activity(BaseModel):
    exhibitors_confirmed: int
    exhibitors_by_activity: list[CategoryCount[ActivityCategory]]
    stands: int
    program_events: int
    program_by_category: list[CategoryCount[ProgramCategory]]
    partners: int
    bookings: int
    visitors_booked: int
    survey_responses: int
    announcements_published: int
    local_offers: int


class GrantReport(BaseModel):
    fair: ReportFair
    budget: Budget
    volunteers: VolunteerValuation
    activity: Activity
