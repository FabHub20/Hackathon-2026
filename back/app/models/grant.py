import uuid
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import CheckConstraint, ForeignKey, String, Text, Uuid
from sqlalchemy.dialects.postgresql import ARRAY
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Entity, enum_column
from app.models.enums import FunderType, GrantApplicationStatus


class OrganizationDocument(Entity):
    """Administrative documents uploaded once and reused in every grant application."""

    __tablename__ = "organization_documents"

    organization_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("organizations.id", ondelete="CASCADE"), index=True
    )
    document_type_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("document_types.id", ondelete="RESTRICT")
    )
    file_path: Mapped[str] = mapped_column(String(255))
    valid_from: Mapped[date | None]
    expires_at: Mapped[datetime | None]


class Funder(Entity):
    __tablename__ = "funders"

    organization_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("organizations.id", ondelete="CASCADE"), index=True
    )
    name: Mapped[str] = mapped_column(String(200))
    type: Mapped[FunderType] = enum_column(FunderType, "type")
    contact: Mapped[str | None] = mapped_column(Text)
    portal_url: Mapped[str | None] = mapped_column(String(255))


class GrantCall(Entity):
    __tablename__ = "grant_calls"

    funder_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("funders.id", ondelete="CASCADE"), index=True
    )
    title: Mapped[str] = mapped_column(String(200))
    opens_at: Mapped[datetime | None]
    deadline: Mapped[date | None]
    max_amount: Mapped[Decimal | None]
    required_document_type_ids: Mapped[list[uuid.UUID]] = mapped_column(
        ARRAY(Uuid), default=list, server_default="{}"
    )
    notes: Mapped[str | None] = mapped_column(Text)

    __table_args__ = (
        CheckConstraint("max_amount IS NULL OR max_amount >= 0", name="max_amount_positive"),
    )


class GrantApplication(Entity):
    __tablename__ = "grant_applications"

    organization_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("organizations.id", ondelete="RESTRICT"), index=True
    )
    # Null: application for the organization's whole activity rather than one fair.
    fair_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("fairs.id", ondelete="RESTRICT"), index=True
    )
    funder_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("funders.id", ondelete="RESTRICT"))
    grant_call_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("grant_calls.id", ondelete="SET NULL")
    )
    status: Mapped[GrantApplicationStatus] = enum_column(
        GrantApplicationStatus, "status", default=GrantApplicationStatus.TO_PREPARE
    )
    amount_requested: Mapped[Decimal | None]
    amount_granted: Mapped[Decimal | None]
    submitted_at: Mapped[datetime | None]
    decision_at: Mapped[datetime | None]
    paid_at: Mapped[datetime | None]
    report_due_at: Mapped[datetime | None]
    responsible_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL")
    )

    __table_args__ = (
        CheckConstraint(
            "(amount_requested IS NULL OR amount_requested >= 0)"
            " AND (amount_granted IS NULL OR amount_granted >= 0)",
            name="amounts_positive",
        ),
    )


class GrantApplicationDocument(Entity):
    __tablename__ = "grant_application_documents"

    grant_application_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("grant_applications.id", ondelete="CASCADE"), index=True
    )
    # Either a reusable organization document or a file specific to this application.
    organization_document_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("organization_documents.id", ondelete="SET NULL")
    )
    file_path: Mapped[str | None] = mapped_column(String(255))
    document_type_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("document_types.id", ondelete="RESTRICT")
    )

    __table_args__ = (
        CheckConstraint(
            "organization_document_id IS NOT NULL OR file_path IS NOT NULL", name="has_source"
        ),
    )
