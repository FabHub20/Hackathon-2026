import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Annotated

from pydantic import AwareDatetime, Field

from app.models.enums import (
    AnnouncementAudience,
    AnnouncementResponseStatus,
    BookingStatus,
    Locale,
    LocalOfferType,
)
from app.schemas.common import (
    Email,
    EntityRead,
    InputModel,
    Latitude,
    LocalizedName,
    LocalizedText,
    Longitude,
    LongText,
    Name,
    Phone,
    ReadModel,
    Url,
    partial_model,
)

TicketCount = Annotated[int, Field(ge=1, le=100)]


class LocalOfferCreate(InputModel):
    fair_id: uuid.UUID | None = None
    type: LocalOfferType
    name: Name
    description: LocalizedText | None = None
    address: LongText | None = None
    phone: Phone | None = None
    url: Url | None = None
    latitude: Latitude | None = None
    longitude: Longitude | None = None


LocalOfferUpdate = partial_model(LocalOfferCreate, "LocalOfferUpdate")


class LocalOfferRead(EntityRead):
    organization_id: uuid.UUID
    fair_id: uuid.UUID | None
    type: LocalOfferType
    name: str
    description: dict[Locale, str] | None
    address: str | None
    phone: str | None
    url: str | None
    latitude: Decimal | None
    longitude: Decimal | None


class AnnouncementCreate(InputModel):
    title: LocalizedName
    body: LocalizedText
    audience: AnnouncementAudience = AnnouncementAudience.PUBLIC
    published_at: AwareDatetime | None = None


AnnouncementUpdate = partial_model(AnnouncementCreate, "AnnouncementUpdate")


class AnnouncementRead(EntityRead):
    fair_id: uuid.UUID
    title: dict[Locale, str]
    body: dict[Locale, str]
    audience: AnnouncementAudience
    published_at: datetime | None


class AnnouncementRespondInput(InputModel):
    status: AnnouncementResponseStatus


class MyAnnouncementRead(ReadModel):
    id: uuid.UUID
    fair_id: uuid.UUID
    fair_name: dict[Locale, str]
    organization_name: str
    title: dict[Locale, str]
    body: dict[Locale, str]
    audience: AnnouncementAudience
    published_at: datetime
    my_response: AnnouncementResponseStatus | None
    available_count: int
    unavailable_count: int


class AnnouncementResponseItemRead(ReadModel):
    user_id: uuid.UUID
    full_name: str
    phone: str | None
    status: AnnouncementResponseStatus
    responded_at: datetime


class FairAnnouncementResponsesRead(ReadModel):
    announcement_id: uuid.UUID
    available_count: int
    unavailable_count: int
    responses: list[AnnouncementResponseItemRead]


class BookingCreate(InputModel):
    """Entry sold by an organizer, for example at the gate."""

    full_name: Name | None = None
    email: Email | None = None
    quantity: TicketCount
    status: BookingStatus = BookingStatus.PENDING
    locale: Locale = Locale.FR


BookingUpdate = partial_model(BookingCreate, "BookingUpdate")


class BookingRead(EntityRead):
    fair_id: uuid.UUID
    full_name: str | None
    email: str | None
    quantity: int
    amount: Decimal
    status: BookingStatus
    locale: Locale
    consent_at: datetime | None
    anonymize_after: date
    access_token_expires_at: datetime | None
