import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Any

from sqlalchemy import CheckConstraint, ForeignKey, Index, String, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import COORDINATE, METERS, Entity, enum_column, flag
from app.models.enums import FairStatus, ProgramCategory, ZoneType


class Fair(Entity):
    __tablename__ = "fairs"

    organization_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("organizations.id", ondelete="RESTRICT"), index=True
    )
    name: Mapped[dict[str, str]] = mapped_column(JSONB)
    # Public URL shared on social networks.
    slug: Mapped[str] = mapped_column(String(120), unique=True)
    description: Mapped[dict[str, str] | None] = mapped_column(JSONB)
    cover_image_path: Mapped[str | None] = mapped_column(String(255))
    edition: Mapped[int | None]
    start_date: Mapped[date]
    end_date: Mapped[date]
    expected_attendance: Mapped[int | None]
    actual_attendance: Mapped[int | None]
    status: Mapped[FairStatus] = enum_column(FairStatus, "status", default=FairStatus.DRAFT)
    registration_deadline: Mapped[date | None]
    # Null: the programme is still being prepared and is not shown on the public page.
    program_published_at: Mapped[datetime | None]

    __table_args__ = (
        CheckConstraint("end_date >= start_date", name="dates_ordered"),
        CheckConstraint("edition IS NULL OR edition > 0", name="edition_positive"),
        CheckConstraint(
            "expected_attendance IS NULL OR expected_attendance >= 0",
            name="expected_attendance_positive",
        ),
        CheckConstraint(
            "actual_attendance IS NULL OR actual_attendance >= 0",
            name="actual_attendance_positive",
        ),
        Index("ix_fairs_status_start_date", "status", "start_date"),
    )


class FairPricing(Entity):
    __tablename__ = "fair_pricing"

    fair_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("fairs.id", ondelete="CASCADE"), unique=True
    )
    base_fee: Mapped[Decimal]
    base_meters: Mapped[Decimal] = mapped_column(METERS)
    extra_meter_fee: Mapped[Decimal]
    electricity_fee: Mapped[Decimal] = mapped_column(default=Decimal(0), server_default="0")
    entry_fee: Mapped[Decimal] = mapped_column(default=Decimal(0), server_default="0")
    payment_cashing_date: Mapped[date | None]

    __table_args__ = (
        CheckConstraint(
            "base_fee >= 0 AND base_meters >= 0 AND extra_meter_fee >= 0"
            " AND electricity_fee >= 0 AND entry_fee >= 0",
            name="amounts_positive",
        ),
    )


class Site(Entity):
    __tablename__ = "sites"

    fair_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("fairs.id", ondelete="CASCADE"), index=True
    )
    name: Mapped[str] = mapped_column(String(200))
    address: Mapped[str | None] = mapped_column(Text)
    latitude: Mapped[Decimal | None] = mapped_column(COORDINATE)
    longitude: Mapped[Decimal | None] = mapped_column(COORDINATE)

    __table_args__ = (
        CheckConstraint("latitude IS NULL OR latitude BETWEEN -90 AND 90", name="latitude_range"),
        CheckConstraint(
            "longitude IS NULL OR longitude BETWEEN -180 AND 180", name="longitude_range"
        ),
    )


class Zone(Entity):
    __tablename__ = "zones"

    site_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("sites.id", ondelete="CASCADE"), index=True
    )
    type: Mapped[ZoneType] = enum_column(ZoneType, "type")
    name: Mapped[dict[str, str]] = mapped_column(JSONB)
    capacity: Mapped[int | None]
    parking_spots: Mapped[int | None]
    map_geometry: Mapped[dict[str, Any] | None] = mapped_column(JSONB)

    __table_args__ = (
        CheckConstraint("capacity IS NULL OR capacity >= 0", name="capacity_positive"),
        CheckConstraint(
            "parking_spots IS NULL OR (type = 'parking' AND parking_spots >= 0)",
            name="parking_spots_on_parking",
        ),
    )


class Stand(Entity):
    __tablename__ = "stands"

    zone_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("zones.id", ondelete="CASCADE"))
    number: Mapped[str] = mapped_column(String(20))
    length_m: Mapped[Decimal] = mapped_column(METERS)
    has_electricity: Mapped[bool] = flag(default=False)
    map_geometry: Mapped[dict[str, Any] | None] = mapped_column(JSONB)

    __table_args__ = (
        UniqueConstraint("zone_id", "number"),
        CheckConstraint("length_m > 0", name="length_positive"),
    )


class ProgramEvent(Entity):
    __tablename__ = "program_events"

    fair_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("fairs.id", ondelete="CASCADE"), index=True
    )
    zone_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("zones.id", ondelete="SET NULL"))
    # A booked service, for example a kids' entertainment order.
    order_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("orders.id", ondelete="SET NULL"))
    title: Mapped[dict[str, str]] = mapped_column(JSONB)
    description: Mapped[dict[str, str] | None] = mapped_column(JSONB)
    category: Mapped[ProgramCategory] = enum_column(ProgramCategory, "category")
    starts_at: Mapped[datetime]
    ends_at: Mapped[datetime]
    is_public: Mapped[bool] = flag(default=True)

    __table_args__ = (CheckConstraint("ends_at > starts_at", name="times_ordered"),)


class MetricPlan(Entity):
    """One private working layout per site. Never included in public fair responses."""

    __tablename__ = "metric_plans"
    site_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("sites.id", ondelete="CASCADE"), unique=True
    )
    revision: Mapped[int]
    document: Mapped[dict[str, Any]] = mapped_column(JSONB)
