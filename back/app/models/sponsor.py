import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy import CheckConstraint, ForeignKey, Numeric, String, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import EMAIL, PHONE, Entity, enum_column, flag
from app.models.enums import BookletFormat, SponsorshipStatus, SponsorshipType, VisualStatus
from app.models.mixins import AccessLinkMixin, access_link_check


class Sponsor(Entity):
    __tablename__ = "sponsors"

    organization_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("organizations.id", ondelete="RESTRICT"), index=True
    )
    company_name: Mapped[str] = mapped_column(String(200))
    contact_name: Mapped[str | None] = mapped_column(String(200))
    email: Mapped[str | None] = mapped_column(EMAIL, index=True)
    phone: Mapped[str | None] = mapped_column(PHONE)
    address: Mapped[str | None] = mapped_column(Text)
    is_institution: Mapped[bool] = flag(default=False)
    consent_at: Mapped[datetime | None]
    deleted_at: Mapped[datetime | None]


class PartnershipOffer(Entity):
    __tablename__ = "partnership_offers"

    fair_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("fairs.id", ondelete="CASCADE"))
    code: Mapped[str] = mapped_column(String(50))
    name: Mapped[dict[str, str]] = mapped_column(JSONB)
    # Benefits shown on the "Become a partner" page.
    benefits: Mapped[dict[str, str] | None] = mapped_column(JSONB)
    price: Mapped[Decimal]
    booklet_format: Mapped[BookletFormat | None] = enum_column(BookletFormat, "booklet_format")
    booklet_page_fraction: Mapped[Decimal | None] = mapped_column(Numeric(3, 2))
    shown_on_website: Mapped[bool] = flag(default=False)
    shown_on_map: Mapped[bool] = flag(default=False)
    sort_order: Mapped[int] = mapped_column(default=0, server_default="0")

    __table_args__ = (
        UniqueConstraint("fair_id", "code"),
        CheckConstraint("price >= 0", name="price_positive"),
        CheckConstraint(
            "booklet_page_fraction IS NULL OR (booklet_page_fraction > 0"
            " AND booklet_page_fraction <= 1)",
            name="page_fraction_range",
        ),
    )


class Sponsorship(AccessLinkMixin, Entity):
    __tablename__ = "sponsorships"

    sponsor_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("sponsors.id", ondelete="RESTRICT"), index=True
    )
    fair_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("fairs.id", ondelete="RESTRICT"), index=True
    )
    offer_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("partnership_offers.id", ondelete="SET NULL")
    )
    type: Mapped[SponsorshipType] = enum_column(
        SponsorshipType, "type", default=SponsorshipType.BOOKLET_AD
    )
    # Institutions may take several pages.
    pages: Mapped[Decimal | None] = mapped_column(Numeric(4, 2))
    message: Mapped[str | None] = mapped_column(Text)
    logo_path: Mapped[str | None] = mapped_column(String(255))
    visual_status: Mapped[VisualStatus] = enum_column(
        VisualStatus, "visual_status", default=VisualStatus.MISSING
    )
    visual_path: Mapped[str | None] = mapped_column(String(255))
    quote_amount: Mapped[Decimal | None]
    quote_sent_at: Mapped[datetime | None]
    amount: Mapped[Decimal | None]
    # Null: the request came from the public form.
    canvassed_by: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL")
    )
    zone_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("zones.id", ondelete="SET NULL"))
    stand_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("stands.id", ondelete="SET NULL"))
    is_displayed: Mapped[bool] = flag(default=False)
    invoice_number: Mapped[str | None] = mapped_column(String(50))
    invoice_sent_at: Mapped[datetime | None]
    booklet_delivered_at: Mapped[datetime | None]
    status: Mapped[SponsorshipStatus] = enum_column(
        SponsorshipStatus, "status", default=SponsorshipStatus.REQUESTED
    )

    __table_args__ = (
        CheckConstraint("pages IS NULL OR pages > 0", name="pages_positive"),
        CheckConstraint(
            "(quote_amount IS NULL OR quote_amount >= 0) AND (amount IS NULL OR amount >= 0)",
            name="amounts_positive",
        ),
        access_link_check(),
    )
