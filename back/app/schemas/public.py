"""Public pages and account-free flows (exhibitors, partners, visitors, survey)."""

import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import BaseModel, Field, StringConstraints

from app.models.enums import (
    ActivityCategory,
    AnnouncementAudience,
    BookingStatus,
    FairStatus,
    LegalIdType,
    Locale,
    LocalOfferType,
    ProgramCategory,
    QuestionType,
    RegistrationStatus,
    SponsorshipStatus,
    SponsorshipType,
    StandStatus,
    SurveyChannel,
    VisualStatus,
    ZoneType,
)
from app.models.survey import ANSWER_TEXT_MAX_LENGTH
from app.schemas.common import (
    Code,
    CountryCode,
    Email,
    Geometry,
    InputModel,
    LegalId,
    LongText,
    Meters,
    Name,
    Phone,
    Present,
    ReadModel,
    Slug,
    Url,
    file_flag,
)
from app.schemas.exhibitor import City, PostalCode, QualityLabel, Voltage

# Anti-spam trap: hidden in the forms, left empty by people, filled in by robots.
Honeypot = Annotated[str, StringConstraints(max_length=200)]


class Accepted(BaseModel):
    """Same answer whether or not anything was found, so the response reveals nothing."""

    detail: Literal["check_your_email"] = "check_your_email"


# --- Fairs -----------------------------------------------------------------------------


class PublicSite(ReadModel):
    id: uuid.UUID
    name: str
    address: str | None
    latitude: Decimal | None
    longitude: Decimal | None


class PublicFairSummary(ReadModel):
    slug: str
    name: dict[Locale, str]
    description: dict[Locale, str] | None
    edition: int | None
    start_date: date
    end_date: date
    status: FairStatus
    has_cover_image: Present = file_flag("cover_image_path")
    organization_name: str
    sites: list[PublicSite]


class PublicStand(ReadModel):
    id: uuid.UUID
    number: str
    length_m: Decimal
    has_electricity: bool
    map_geometry: Geometry | None
    # Shown only once the organizer has confirmed the exhibitor on this stand.
    exhibitor_name: str | None
    exhibitor_activity: ActivityCategory | None
    # Only an http(s) address: no contact details are published.
    exhibitor_website: str | None = None


class PublicZone(ReadModel):
    id: uuid.UUID
    site_id: uuid.UUID
    type: ZoneType
    name: dict[Locale, str]
    capacity: int | None
    parking_spots: int | None
    map_geometry: Geometry | None
    stands: list[PublicStand]


class PublicProgramEvent(ReadModel):
    id: uuid.UUID
    zone_id: uuid.UUID | None
    title: dict[Locale, str]
    description: dict[Locale, str] | None
    category: ProgramCategory
    starts_at: datetime
    ends_at: datetime


class PublicPartner(ReadModel):
    sponsorship_id: uuid.UUID
    company_name: str
    has_logo: bool
    zone_id: uuid.UUID | None
    stand_id: uuid.UUID | None
    shown_on_website: bool
    shown_on_map: bool


class PublicLocalOffer(ReadModel):
    id: uuid.UUID
    type: LocalOfferType
    name: str
    description: dict[Locale, str] | None
    address: str | None
    phone: str | None
    url: str | None
    latitude: Decimal | None
    longitude: Decimal | None


class PublicAnnouncement(ReadModel):
    id: uuid.UUID
    title: dict[Locale, str]
    body: dict[Locale, str]
    audience: AnnouncementAudience
    published_at: datetime | None


class PublicOffer(ReadModel):
    code: str
    name: dict[Locale, str]
    benefits: dict[Locale, str] | None
    price: Decimal
    shown_on_website: bool
    shown_on_map: bool


class PublicFairDetail(PublicFairSummary):
    entry_fee: Decimal | None
    registrations_open: bool
    zones: list[PublicZone]
    program: list[PublicProgramEvent]
    partners: list[PublicPartner]
    local_offers: list[PublicLocalOffer]
    announcements: list[PublicAnnouncement]
    partnership_offers: list[PublicOffer]


# --- Exhibitor registration ---------------------------------------------------------------


class PublicExhibitorFields(InputModel):
    contact_name: Name
    phone: Phone | None = None
    legal_id_type: LegalIdType | None = None
    legal_id: LegalId | None = None
    activity_category: ActivityCategory = ActivityCategory.OTHER
    activity_detail: LongText | None = None
    address: LongText | None = None
    postal_code: PostalCode | None = None
    city: City | None = None
    country: CountryCode | None = None
    website: Url | None = None


class PublicRegistrationFields(InputModel):
    products: LongText | None = None
    linear_meters: Meters
    needs_gazebo: bool = False
    needs_electricity: bool = False
    electricity_voltage: Voltage | None = None
    does_demonstration: bool = False
    demonstration_description: LongText | None = None


class PublicRegistrationCreate(PublicExhibitorFields, PublicRegistrationFields):
    company_name: Name
    email: Email
    quality_labels: Annotated[list[QualityLabel], Field(max_length=10)] = Field(
        default_factory=list
    )
    locale: Locale = Locale.FR
    consent: Literal[True]
    fax_number: Honeypot = ""


class PublicRegistrationUpdate(InputModel):
    """Allowed while the registration is a draft or incomplete; the e-mail cannot change."""

    contact_name: Name | None = None
    phone: Phone | None = None
    legal_id_type: LegalIdType | None = None
    legal_id: LegalId | None = None
    activity_category: ActivityCategory | None = None
    activity_detail: LongText | None = None
    address: LongText | None = None
    postal_code: PostalCode | None = None
    city: City | None = None
    country: CountryCode | None = None
    website: Url | None = None
    products: LongText | None = None
    linear_meters: Meters | None = None
    needs_gazebo: bool | None = None
    needs_electricity: bool | None = None
    electricity_voltage: Voltage | None = None
    does_demonstration: bool | None = None
    demonstration_description: LongText | None = None


class PublicExhibitor(ReadModel):
    company_name: str
    contact_name: str | None
    email: str | None
    phone: str | None
    legal_id_type: LegalIdType | None
    legal_id: str | None
    legal_id_valid: bool
    activity_category: ActivityCategory
    activity_detail: str | None
    address: str | None
    postal_code: str | None
    city: str | None
    country: str | None
    website: str | None


class PublicDocumentType(ReadModel):
    id: uuid.UUID
    code: str
    label: dict[Locale, str]
    required: bool
    has_expiry: bool


class PublicDocument(ReadModel):
    id: uuid.UUID
    document_type_id: uuid.UUID
    uploaded_at: datetime
    validated_at: datetime | None
    expires_at: datetime | None


class PublicFairRef(ReadModel):
    slug: str
    name: dict[Locale, str]
    start_date: date
    end_date: date


class PublicPayment(ReadModel):
    """Online payment from the personal link: whether it is possible, due, or done."""

    enabled: bool
    amount_due: Decimal | None
    paid: bool


class PublicRegistrationRead(ReadModel):
    fair: PublicFairRef
    exhibitor: PublicExhibitor
    status: RegistrationStatus
    editable: bool
    products: str | None
    linear_meters: Decimal
    needs_gazebo: bool
    needs_electricity: bool
    electricity_voltage: int | None
    does_demonstration: bool
    demonstration_description: str | None
    fee_amount: Decimal | None
    submitted_at: datetime | None
    stand_status: StandStatus
    # Sent only once the organizer has confirmed the stand.
    stand_number: str | None
    documents: list[PublicDocument]
    document_types: list[PublicDocumentType]
    payment: PublicPayment


# --- Partnership --------------------------------------------------------------------------


class PublicSponsorshipCreate(InputModel):
    company_name: Name
    contact_name: Name
    email: Email
    phone: Phone | None = None
    address: LongText | None = None
    is_institution: bool = False
    offer_code: Code | None = None
    type: SponsorshipType = SponsorshipType.BOOKLET_AD
    message: LongText | None = None
    locale: Locale = Locale.FR
    consent: Literal[True]
    fax_number: Honeypot = ""


class PublicSponsorshipRead(ReadModel):
    fair: PublicFairRef
    company_name: str
    contact_name: str | None
    offer: PublicOffer | None
    type: SponsorshipType
    message: str | None
    status: SponsorshipStatus
    quote_amount: Decimal | None
    amount: Decimal | None
    visual_status: VisualStatus
    has_logo: bool
    has_visual: bool
    is_displayed: bool
    payment: PublicPayment


# --- Visitor booking ----------------------------------------------------------------------


class PublicBookingCreate(InputModel):
    full_name: Name
    email: Email
    quantity: Annotated[int, Field(ge=1, le=20)]
    locale: Locale = Locale.FR
    consent: Literal[True]
    fax_number: Honeypot = ""


class PublicBookingRead(ReadModel):
    fair: PublicFairRef
    full_name: str | None
    quantity: int
    amount: Decimal
    status: BookingStatus
    created_at: datetime
    payment: PublicPayment


# --- Personal link ------------------------------------------------------------------------


class AccessLinkResend(InputModel):
    kind: Literal["registration", "sponsorship", "booking"]
    fair_slug: Slug
    email: Email
    locale: Locale = Locale.FR
    fax_number: Honeypot = ""


# --- Survey -------------------------------------------------------------------------------


class PublicSurveyOption(ReadModel):
    id: uuid.UUID
    position: int
    code: str
    label: dict[Locale, str]


class PublicSurveyQuestion(ReadModel):
    id: uuid.UUID
    position: int
    type: QuestionType
    label: dict[Locale, str]
    help_text: dict[Locale, str] | None
    required: bool
    options: list[PublicSurveyOption]


class PublicSurvey(ReadModel):
    public_slug: str
    title: dict[Locale, str]
    fair: PublicFairRef
    questions: list[PublicSurveyQuestion]


class SurveyAnswerInput(InputModel):
    question_id: uuid.UUID
    option_ids: Annotated[list[uuid.UUID], Field(max_length=20)] = Field(default_factory=list)
    value_number: Annotated[Decimal, Field(max_digits=10, decimal_places=2)] | None = None
    value_text: Annotated[str, StringConstraints(max_length=ANSWER_TEXT_MAX_LENGTH)] | None = None


class SurveyResponseCreate(InputModel):
    locale: Locale = Locale.FR
    channel: SurveyChannel = SurveyChannel.LINK
    answers: Annotated[list[SurveyAnswerInput], Field(max_length=50)]
    fax_number: Honeypot = ""
