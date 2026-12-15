import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy import (
    CheckConstraint,
    ForeignKey,
    Index,
    SmallInteger,
    String,
    Text,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import EMAIL, METERS, PHONE, Entity, enum_column, flag
from app.models.enums import ActivityCategory, LegalIdType, RegistrationStatus, StandStatus
from app.models.mixins import AccessLinkMixin, access_link_check


class Exhibitor(Entity):
    """One row per exhibitor across all fairs and organizations; each edition is a registration."""

    __tablename__ = "exhibitors"

    company_name: Mapped[str] = mapped_column(String(200))
    contact_name: Mapped[str | None] = mapped_column(String(200))
    email: Mapped[str | None] = mapped_column(EMAIL, index=True)
    phone: Mapped[str | None] = mapped_column(PHONE)
    legal_id_type: Mapped[LegalIdType | None] = enum_column(LegalIdType, "legal_id_type")
    legal_id: Mapped[str | None] = mapped_column(String(50), index=True)
    # Format check only: invalid identifiers from the legacy files are kept for correction.
    legal_id_valid: Mapped[bool] = flag(default=False)
    activity_category: Mapped[ActivityCategory] = enum_column(
        ActivityCategory, "activity_category", default=ActivityCategory.OTHER
    )
    activity_detail: Mapped[str | None] = mapped_column(Text)
    address: Mapped[str | None] = mapped_column(Text)
    postal_code: Mapped[str | None] = mapped_column(String(20))
    city: Mapped[str | None] = mapped_column(String(100))
    country: Mapped[str | None] = mapped_column(String(2))
    website: Mapped[str | None] = mapped_column(String(255))
    consent_at: Mapped[datetime | None]
    deleted_at: Mapped[datetime | None]

    __table_args__ = (
        CheckConstraint("country IS NULL OR country ~ '^[A-Z]{2}$'", name="country_iso"),
    )


class ExhibitorQualityLabel(Entity):
    __tablename__ = "exhibitor_quality_labels"

    exhibitor_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("exhibitors.id", ondelete="CASCADE"))
    label: Mapped[str] = mapped_column(String(100))

    __table_args__ = (UniqueConstraint("exhibitor_id", "label"),)


class ExhibitorRegistration(AccessLinkMixin, Entity):
    __tablename__ = "exhibitor_registrations"

    exhibitor_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("exhibitors.id", ondelete="RESTRICT")
    )
    fair_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("fairs.id", ondelete="RESTRICT"), index=True
    )
    status: Mapped[RegistrationStatus] = enum_column(
        RegistrationStatus, "status", default=RegistrationStatus.DRAFT
    )
    products: Mapped[str | None] = mapped_column(Text)
    linear_meters: Mapped[Decimal] = mapped_column(METERS)
    needs_gazebo: Mapped[bool] = flag(default=False)
    needs_electricity: Mapped[bool] = flag(default=False)
    electricity_voltage: Mapped[int | None] = mapped_column(SmallInteger)
    does_demonstration: Mapped[bool] = flag(default=False)
    demonstration_description: Mapped[str | None] = mapped_column(Text)
    is_paid_partnership: Mapped[bool] = flag(default=False)
    # Computed from fair_pricing when the registration is created or its size changes.
    fee_amount: Mapped[Decimal | None]
    submitted_at: Mapped[datetime | None]
    validated_by: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL")
    )
    # RESTRICT: a stand holding an exhibitor cannot disappear silently.
    stand_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("stands.id", ondelete="RESTRICT"))
    stand_status: Mapped[StandStatus] = enum_column(
        StandStatus, "stand_status", default=StandStatus.UNASSIGNED
    )
    stand_assigned_by: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL")
    )
    stand_assigned_at: Mapped[datetime | None]
    notes: Mapped[str | None] = mapped_column(Text)

    __table_args__ = (
        UniqueConstraint("exhibitor_id", "fair_id"),
        CheckConstraint("linear_meters > 0", name="linear_meters_positive"),
        CheckConstraint("fee_amount IS NULL OR fee_amount >= 0", name="fee_positive"),
        CheckConstraint(
            "electricity_voltage IS NULL OR electricity_voltage > 0", name="voltage_positive"
        ),
        CheckConstraint(
            "(stand_status = 'unassigned') = (stand_id IS NULL)", name="stand_status_consistent"
        ),
        access_link_check(),
        # A stand holds one active registration at most.
        Index(
            "uq_exhibitor_registrations_active_stand",
            "stand_id",
            unique=True,
            postgresql_where=text(
                "stand_id IS NOT NULL AND status NOT IN ('rejected', 'cancelled')"
            ),
        ),
    )


class RegistrationDocument(Entity):
    __tablename__ = "registration_documents"

    registration_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("exhibitor_registrations.id", ondelete="CASCADE"), index=True
    )
    document_type_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("document_types.id", ondelete="RESTRICT")
    )
    file_path: Mapped[str] = mapped_column(String(255))
    uploaded_at: Mapped[datetime] = mapped_column(server_default=func.now())
    validated_at: Mapped[datetime | None]
    expires_at: Mapped[datetime | None]
