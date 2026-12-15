"""Business rules applied by the generic CRUD before a row is written."""

import uuid
from datetime import UTC, datetime

from app.api.crud import WriteContext
from app.api.scope import resolve_scope
from app.core.errors import field_error
from app.db.base import Entity
from app.models import (
    DocumentType,
    ExhibitorRegistration,
    GrantApplication,
    Sponsorship,
    VisitorBooking,
)
from app.models.enums import (
    PayableType,
    RegistrationStatus,
    SponsorshipStatus,
    StandStatus,
)
from app.services.pricing import booking_amount, booking_anonymize_after, registration_fee
from app.services.surveys import copy_template_questions

_VALIDATED_STATUSES = {RegistrationStatus.COMPLETE, RegistrationStatus.CONFIRMED}

_PAYABLES: dict[PayableType, type[Entity]] = {
    PayableType.REGISTRATION: ExhibitorRegistration,
    PayableType.SPONSORSHIP: Sponsorship,
    PayableType.BOOKING: VisitorBooking,
    PayableType.GRANT: GrantApplication,
}


def registration_before_write(context: WriteContext) -> None:
    registration: ExhibitorRegistration = context.obj
    changes = context.changes
    now = datetime.now(UTC)

    if context.is_new or {"linear_meters", "needs_electricity"} & changes.keys():
        registration.fee_amount = registration_fee(
            context.db,
            registration.fair_id,
            registration.linear_meters,
            registration.needs_electricity,
        )

    if "status" in changes:
        if (
            registration.status == RegistrationStatus.SUBMITTED
            and registration.submitted_at is None
        ):
            registration.submitted_at = now
        if registration.status in _VALIDATED_STATUSES:
            registration.validated_by = context.user.id

    if {"stand_id", "stand_status"} & changes.keys():
        if registration.stand_status == StandStatus.UNASSIGNED:
            registration.stand_id = None
        elif registration.stand_id is None:
            raise field_error("stand_id", "missing")
        if registration.stand_status == StandStatus.ASSIGNED:
            registration.stand_assigned_by = context.user.id
            registration.stand_assigned_at = now
        else:
            registration.stand_assigned_by = None
            registration.stand_assigned_at = None


def booking_before_write(context: WriteContext) -> None:
    booking: VisitorBooking = context.obj
    if context.is_new:
        booking.anonymize_after = booking_anonymize_after(context.db, booking.fair_id)
    if context.is_new or "quantity" in context.changes:
        booking.amount = booking_amount(context.db, booking.fair_id, booking.quantity)


def sponsorship_before_write(context: WriteContext) -> None:
    sponsorship: Sponsorship = context.obj
    if (
        "status" in context.changes
        and sponsorship.status == SponsorshipStatus.QUOTED
        and sponsorship.quote_sent_at is None
    ):
        sponsorship.quote_sent_at = datetime.now(UTC)
    # Validating the logo and visual puts the partner on display; hiding it steps back.
    if "is_displayed" in context.changes:
        if sponsorship.is_displayed:
            if sponsorship.status == SponsorshipStatus.DECLINED:
                raise field_error("is_displayed", "sponsorship_declined")
            sponsorship.status = SponsorshipStatus.DISPLAYED
        elif sponsorship.status == SponsorshipStatus.DISPLAYED:
            sponsorship.status = (
                SponsorshipStatus.PAID
                if sponsorship.amount is not None
                else SponsorshipStatus.ACCEPTED
            )


def grant_call_before_write(context: WriteContext) -> None:
    for document_type_id in context.changes.get("required_document_type_ids") or []:
        scope = resolve_scope(context.db, DocumentType, document_type_id)
        if scope is None or scope.organization_id != context.scope.organization_id:
            raise field_error("required_document_type_ids", "invalid_reference")


def payment_before_write(context: WriteContext) -> None:
    payable_type = context.obj.payable_type
    payable_id: uuid.UUID = context.obj.payable_id
    scope = resolve_scope(context.db, _PAYABLES[payable_type], payable_id)
    if scope is None or scope.organization_id != context.scope.organization_id:
        raise field_error("payable_id", "invalid_reference")


def survey_after_create(context: WriteContext) -> None:
    template_id = context.obj.template_id
    if template_id is not None:
        copy_template_questions(context.db, context.obj.id, template_id)
