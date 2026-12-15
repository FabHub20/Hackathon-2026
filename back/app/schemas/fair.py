import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Annotated, Self

from pydantic import AwareDatetime, Field, StringConstraints, model_validator

from app.models.enums import FairStatus, Locale, ProgramCategory, ZoneType
from app.schemas.common import (
    Count,
    EntityRead,
    Geometry,
    InputModel,
    Latitude,
    LocalizedName,
    LocalizedText,
    Longitude,
    LongText,
    Meters,
    Money,
    Name,
    Present,
    Slug,
    file_flag,
    partial_model,
)


class FairCreate(InputModel):
    name: LocalizedName
    slug: Slug
    description: LocalizedText | None = None
    edition: Annotated[int, Field(gt=0, le=10_000)] | None = None
    start_date: date
    end_date: date
    expected_attendance: Count | None = None
    actual_attendance: Count | None = None
    status: FairStatus = FairStatus.DRAFT
    registration_deadline: date | None = None
    program_published_at: AwareDatetime | None = None

    @model_validator(mode="after")
    def _dates_ordered(self) -> Self:
        if self.end_date < self.start_date:
            msg = "end_date must not be before start_date"
            raise ValueError(msg)
        return self


FairUpdate = partial_model(FairCreate, "FairUpdate")


class FairRead(EntityRead):
    organization_id: uuid.UUID
    name: dict[Locale, str]
    slug: str
    description: dict[Locale, str] | None
    edition: int | None
    start_date: date
    end_date: date
    expected_attendance: int | None
    actual_attendance: int | None
    status: FairStatus
    registration_deadline: date | None
    program_published_at: datetime | None
    has_cover_image: Present = file_flag("cover_image_path")


class AdminFairRead(FairRead):
    organization_name: str


class FairPricingWrite(InputModel):
    base_fee: Money
    base_meters: Meters
    extra_meter_fee: Money
    electricity_fee: Money = Decimal(0)
    entry_fee: Money = Decimal(0)
    payment_cashing_date: date | None = None


class FairPricingRead(EntityRead):
    fair_id: uuid.UUID
    base_fee: Decimal
    base_meters: Decimal
    extra_meter_fee: Decimal
    electricity_fee: Decimal
    entry_fee: Decimal
    payment_cashing_date: date | None


class SiteCreate(InputModel):
    name: Name
    address: LongText | None = None
    latitude: Latitude | None = None
    longitude: Longitude | None = None


SiteUpdate = partial_model(SiteCreate, "SiteUpdate")


class SiteRead(EntityRead):
    fair_id: uuid.UUID
    name: str
    address: str | None
    latitude: Decimal | None
    longitude: Decimal | None


class ZoneCreate(InputModel):
    type: ZoneType
    name: LocalizedName
    capacity: Count | None = None
    parking_spots: Count | None = None
    map_geometry: Geometry | None = None

    @model_validator(mode="after")
    def _parking_spots_on_parking(self) -> Self:
        if self.parking_spots is not None and self.type != ZoneType.PARKING:
            msg = "parking_spots is only allowed on parking zones"
            raise ValueError(msg)
        return self


ZoneUpdate = partial_model(ZoneCreate, "ZoneUpdate")


class ZoneRead(EntityRead):
    site_id: uuid.UUID
    type: ZoneType
    name: dict[Locale, str]
    capacity: int | None
    parking_spots: int | None
    map_geometry: Geometry | None


class StandCreate(InputModel):
    number: Annotated[str, StringConstraints(min_length=1, max_length=20)]
    length_m: Meters
    has_electricity: bool = False
    map_geometry: Geometry | None = None


StandUpdate = partial_model(StandCreate, "StandUpdate")


class StandRead(EntityRead):
    zone_id: uuid.UUID
    number: str
    length_m: Decimal
    has_electricity: bool
    map_geometry: Geometry | None


class ProgramEventCreate(InputModel):
    zone_id: uuid.UUID | None = None
    order_id: uuid.UUID | None = None
    title: LocalizedName
    description: LocalizedText | None = None
    category: ProgramCategory
    starts_at: AwareDatetime
    ends_at: AwareDatetime
    is_public: bool = True

    @model_validator(mode="after")
    def _times_ordered(self) -> Self:
        if self.ends_at <= self.starts_at:
            msg = "ends_at must be after starts_at"
            raise ValueError(msg)
        return self


ProgramEventUpdate = partial_model(ProgramEventCreate, "ProgramEventUpdate")


class ProgramEventRead(EntityRead):
    fair_id: uuid.UUID
    zone_id: uuid.UUID | None
    order_id: uuid.UUID | None
    title: dict[Locale, str]
    description: dict[Locale, str] | None
    category: ProgramCategory
    starts_at: datetime
    ends_at: datetime
    is_public: bool
