import uuid
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import CheckConstraint, ForeignKey, String, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import COORDINATE, EMAIL, PHONE, Entity, enum_column
from app.models.enums import (
    AnnouncementAudience,
    AnnouncementResponseStatus,
    BookingStatus,
    Locale,
    LocalOfferType,
)
from app.models.mixins import AccessLinkMixin, access_link_check


class LocalOffer(Entity):
    __tablename__ = "local_offers"

    organization_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("organizations.id", ondelete="CASCADE"), index=True
    )
    # Null: shown for every fair of the organization.
    fair_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("fairs.id", ondelete="SET NULL"), index=True
    )
    type: Mapped[LocalOfferType] = enum_column(LocalOfferType, "type")
    name: Mapped[str] = mapped_column(String(200))
    description: Mapped[dict[str, str] | None] = mapped_column(JSONB)
    address: Mapped[str | None] = mapped_column(Text)
    phone: Mapped[str | None] = mapped_column(PHONE)
    url: Mapped[str | None] = mapped_column(String(255))
    latitude: Mapped[Decimal | None] = mapped_column(COORDINATE)
    longitude: Mapped[Decimal | None] = mapped_column(COORDINATE)

    __table_args__ = (
        CheckConstraint("latitude IS NULL OR latitude BETWEEN -90 AND 90", name="latitude_range"),
        CheckConstraint(
            "longitude IS NULL OR longitude BETWEEN -180 AND 180", name="longitude_range"
        ),
    )


class Announcement(Entity):
    __tablename__ = "announcements"

    fair_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("fairs.id", ondelete="CASCADE"), index=True
    )
    title: Mapped[dict[str, str]] = mapped_column(JSONB)
    body: Mapped[dict[str, str]] = mapped_column(JSONB)
    audience: Mapped[AnnouncementAudience] = enum_column(
        AnnouncementAudience, "audience", default=AnnouncementAudience.PUBLIC
    )
    # Null: draft, not visible yet.
    published_at: Mapped[datetime | None]


class AnnouncementResponse(Entity):
    __tablename__ = "announcement_responses"

    announcement_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("announcements.id", ondelete="CASCADE"), index=True
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    status: Mapped[AnnouncementResponseStatus] = enum_column(AnnouncementResponseStatus, "status")

    __table_args__ = (
        UniqueConstraint("announcement_id", "user_id", name="uq_announcement_responses_user"),
    )


class VisitorBooking(AccessLinkMixin, Entity):
    __tablename__ = "visitor_bookings"

    fair_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("fairs.id", ondelete="RESTRICT"), index=True
    )
    # Nullable: erased once anonymize_after is reached.
    full_name: Mapped[str | None] = mapped_column(String(200))
    email: Mapped[str | None] = mapped_column(EMAIL)
    quantity: Mapped[int]
    amount: Mapped[Decimal]
    status: Mapped[BookingStatus] = enum_column(
        BookingStatus, "status", default=BookingStatus.PENDING
    )
    locale: Mapped[Locale] = enum_column(Locale, "locale", default=Locale.FR)
    consent_at: Mapped[datetime | None]
    anonymize_after: Mapped[date]

    __table_args__ = (
        CheckConstraint("quantity >= 1", name="quantity_positive"),
        CheckConstraint("amount >= 0", name="amount_positive"),
        access_link_check(),
    )
