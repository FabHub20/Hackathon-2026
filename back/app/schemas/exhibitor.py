import uuid
from datetime import datetime
from decimal import Decimal
from enum import StrEnum
from typing import Annotated

from pydantic import AwareDatetime, Field, StringConstraints

from app.models.enums import (
    ActivityCategory,
    LegalIdType,
    Locale,
    RegistrationStatus,
    StandStatus,
    ZoneType,
)
from app.schemas.common import (
    CountryCode,
    Email,
    EntityRead,
    InputModel,
    LegalId,
    LongText,
    Meters,
    Name,
    Phone,
    ReadModel,
    Url,
    partial_model,
)

Voltage = Annotated[int, Field(gt=0, le=1000)]
QualityLabel = Annotated[str, StringConstraints(min_length=1, max_length=100)]
PostalCode = Annotated[str, StringConstraints(max_length=20)]
City = Annotated[str, StringConstraints(max_length=100)]


class ExhibitorCreate(InputModel):
    company_name: Name
    contact_name: Name | None = None
    email: Email | None = None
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


class ExhibitorUpdate(InputModel):
    company_name: Name | None = None
    contact_name: Name | None = None
    email: Email | None = None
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


class ExhibitorRead(EntityRead):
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
    consent_at: datetime | None


class QualityLabelCreate(InputModel):
    label: QualityLabel


class QualityLabelRead(EntityRead):
    exhibitor_id: uuid.UUID
    label: str


class RegistrationFields(InputModel):
    status: RegistrationStatus = RegistrationStatus.DRAFT
    products: LongText | None = None
    linear_meters: Meters
    needs_gazebo: bool = False
    needs_electricity: bool = False
    electricity_voltage: Voltage | None = None
    does_demonstration: bool = False
    demonstration_description: LongText | None = None
    is_paid_partnership: bool = False
    notes: LongText | None = None


class RegistrationCreate(RegistrationFields):
    exhibitor_id: uuid.UUID


class RegistrationOrganizerFields(RegistrationFields):
    stand_id: uuid.UUID | None = None
    stand_status: StandStatus = StandStatus.UNASSIGNED


RegistrationUpdate = partial_model(RegistrationOrganizerFields, "RegistrationUpdate")


class RegistrationRead(EntityRead):
    exhibitor_id: uuid.UUID
    fair_id: uuid.UUID
    status: RegistrationStatus
    products: str | None
    linear_meters: Decimal
    needs_gazebo: bool
    needs_electricity: bool
    electricity_voltage: int | None
    does_demonstration: bool
    demonstration_description: str | None
    is_paid_partnership: bool
    fee_amount: Decimal | None
    submitted_at: datetime | None
    validated_by: uuid.UUID | None
    stand_id: uuid.UUID | None
    stand_status: StandStatus
    stand_assigned_by: uuid.UUID | None
    stand_assigned_at: datetime | None
    access_token_expires_at: datetime | None
    notes: str | None


class RegistrationDocumentUpdate(InputModel):
    validated_at: AwareDatetime | None = None
    expires_at: AwareDatetime | None = None


class RegistrationDocumentRead(EntityRead):
    registration_id: uuid.UUID
    document_type_id: uuid.UUID
    uploaded_at: datetime
    validated_at: datetime | None
    expires_at: datetime | None


class StandSuggestionReason(StrEnum):
    PREVIOUS_EDITION_STAND = "previous_edition_stand"
    PREVIOUS_EDITION_ZONE = "previous_edition_zone"
    SAME_ACTIVITY_ZONE = "same_activity_zone"
    EXACT_SIZE_FIT = "exact_size_fit"
    CLOSE_SIZE_FIT = "close_size_fit"
    ELECTRICITY_PROVIDED = "electricity_provided"
    PRESERVES_ELECTRIC_STAND = "preserves_electric_stand"
    STANDS_ZONE = "stands_zone"


class StandSuggestionRead(ReadModel):
    stand_id: uuid.UUID
    stand_number: str
    length_m: Decimal
    has_electricity: bool
    zone_id: uuid.UUID
    zone_name: dict[Locale, str]
    zone_type: ZoneType
    site_id: uuid.UUID
    site_name: str
    score: int
    reasons: list[StandSuggestionReason]


class RequestMissingBody(InputModel):
    missing_items: Annotated[str, StringConstraints(min_length=1, max_length=5000)]
    locale: Locale = Locale.FR


class RequestMissingResponse(ReadModel):
    registration: RegistrationRead
    email_sent: bool


class ConfirmStandBody(InputModel):
    stand_id: uuid.UUID | None = None
    notify_exhibitor: bool = True
    locale: Locale = Locale.FR


class ConfirmStandResponse(ReadModel):
    registration: RegistrationRead
    stand_number: str
    email_sent: bool
