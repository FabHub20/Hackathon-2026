import uuid
from datetime import datetime
from decimal import Decimal
from typing import Annotated

from pydantic import AwareDatetime, Field, StringConstraints

from app.models.enums import (
    BookletFormat,
    Locale,
    SponsorshipStatus,
    SponsorshipType,
    VisualStatus,
)
from app.schemas.common import (
    Code,
    Email,
    EntityRead,
    InputModel,
    LocalizedName,
    LocalizedText,
    LongText,
    Money,
    Name,
    Phone,
    Present,
    ReadModel,
    file_flag,
    partial_model,
)

PageCount = Annotated[Decimal, Field(gt=0, max_digits=4, decimal_places=2)]


class SponsorCreate(InputModel):
    company_name: Name
    contact_name: Name | None = None
    email: Email | None = None
    phone: Phone | None = None
    address: LongText | None = None
    is_institution: bool = False


SponsorUpdate = partial_model(SponsorCreate, "SponsorUpdate")


class SponsorRead(EntityRead):
    organization_id: uuid.UUID
    company_name: str
    contact_name: str | None
    email: str | None
    phone: str | None
    address: str | None
    is_institution: bool
    consent_at: datetime | None


class PartnershipOfferCreate(InputModel):
    code: Code
    name: LocalizedName
    benefits: LocalizedText | None = None
    price: Money
    booklet_format: BookletFormat | None = None
    booklet_page_fraction: (
        Annotated[Decimal, Field(gt=0, le=1, max_digits=3, decimal_places=2)] | None
    ) = None
    shown_on_website: bool = False
    shown_on_map: bool = False
    sort_order: Annotated[int, Field(ge=0, le=10_000)] = 0


PartnershipOfferUpdate = partial_model(PartnershipOfferCreate, "PartnershipOfferUpdate")


class PartnershipOfferRead(EntityRead):
    fair_id: uuid.UUID
    code: str
    name: dict[Locale, str]
    benefits: dict[Locale, str] | None
    price: Decimal
    booklet_format: BookletFormat | None
    booklet_page_fraction: Decimal | None
    shown_on_website: bool
    shown_on_map: bool
    sort_order: int


class SponsorshipFields(InputModel):
    offer_id: uuid.UUID | None = None
    type: SponsorshipType = SponsorshipType.BOOKLET_AD
    pages: PageCount | None = None
    message: LongText | None = None
    visual_status: VisualStatus = VisualStatus.MISSING
    quote_amount: Money | None = None
    amount: Money | None = None
    canvassed_by: uuid.UUID | None = None
    zone_id: uuid.UUID | None = None
    stand_id: uuid.UUID | None = None
    is_displayed: bool = False
    invoice_number: Annotated[str, StringConstraints(max_length=50)] | None = None
    invoice_sent_at: AwareDatetime | None = None
    booklet_delivered_at: AwareDatetime | None = None
    status: SponsorshipStatus = SponsorshipStatus.REQUESTED


class SponsorshipCreate(SponsorshipFields):
    sponsor_id: uuid.UUID


SponsorshipUpdate = partial_model(SponsorshipFields, "SponsorshipUpdate")


class SponsorshipRead(EntityRead):
    sponsor_id: uuid.UUID
    fair_id: uuid.UUID
    offer_id: uuid.UUID | None
    type: SponsorshipType
    pages: Decimal | None
    message: str | None
    has_logo: Present = file_flag("logo_path")
    visual_status: VisualStatus
    has_visual: Present = file_flag("visual_path")
    quote_amount: Decimal | None
    quote_sent_at: datetime | None
    amount: Decimal | None
    canvassed_by: uuid.UUID | None
    zone_id: uuid.UUID | None
    stand_id: uuid.UUID | None
    is_displayed: bool
    invoice_number: str | None
    invoice_sent_at: datetime | None
    booklet_delivered_at: datetime | None
    status: SponsorshipStatus
    access_token_expires_at: datetime | None


class SendQuoteBody(InputModel):
    quote_amount: Money
    locale: Locale = Locale.FR


class SendQuoteResponse(ReadModel):
    sponsorship: SponsorshipRead
    email_sent: bool
