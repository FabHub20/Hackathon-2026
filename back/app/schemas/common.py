import uuid
from copy import copy
from datetime import datetime
from decimal import Decimal
from types import NoneType
from typing import Annotated, Any

from pydantic import (
    AfterValidator,
    BaseModel,
    BeforeValidator,
    ConfigDict,
    EmailStr,
    Field,
    StringConstraints,
    create_model,
)

from app.models.enums import Locale


class InputModel(BaseModel):
    """Request bodies: unknown fields are rejected so server-managed columns cannot be set."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class ReadModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class EntityRead(ReadModel):
    id: uuid.UUID
    created_at: datetime
    updated_at: datetime


# Stored file paths stay internal: responses only say whether a file exists.
Present = Annotated[bool, BeforeValidator(lambda value: value is not None)]


def file_flag(column: str) -> Any:
    """Field reading the `column` file path and exposing only its presence."""
    return Field(validation_alias=column)


def _require_translation(value: dict[Locale, str]) -> dict[Locale, str]:
    cleaned = {locale: text.strip() for locale, text in value.items() if text.strip()}
    if not cleaned:
        raise ValueError("at least one translation is required")
    return cleaned


# {"fr": "...", "it": "...", "co": "..."}: at least one non-blank translation.
LocalizedName = Annotated[
    dict[Locale, Annotated[str, StringConstraints(max_length=200)]],
    AfterValidator(_require_translation),
]
LocalizedText = Annotated[
    dict[Locale, Annotated[str, StringConstraints(max_length=5000)]],
    AfterValidator(_require_translation),
]

Name = Annotated[str, StringConstraints(min_length=1, max_length=200)]
ShortText = Annotated[str, StringConstraints(max_length=200)]
LongText = Annotated[str, StringConstraints(max_length=5000)]
Code = Annotated[str, StringConstraints(pattern=r"^[a-z0-9][a-z0-9_-]*$", max_length=50)]
Slug = Annotated[str, StringConstraints(pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$", max_length=120)]
CountryCode = Annotated[str, StringConstraints(pattern=r"^[A-Z]{2}$")]
Phone = Annotated[str, StringConstraints(pattern=r"^\+?[0-9 .()-]{6,32}$")]
Url = Annotated[str, StringConstraints(pattern=r"^https?://\S+$", max_length=255)]
LegalId = Annotated[str, StringConstraints(min_length=1, max_length=50)]
Email = Annotated[EmailStr, AfterValidator(str.lower)]

Money = Annotated[Decimal, Field(ge=0, max_digits=10, decimal_places=2)]
Meters = Annotated[Decimal, Field(gt=0, max_digits=6, decimal_places=2)]
Hours = Annotated[Decimal, Field(ge=0, max_digits=5, decimal_places=2)]
Latitude = Annotated[Decimal, Field(ge=-90, le=90, max_digits=9, decimal_places=6)]
Longitude = Annotated[Decimal, Field(ge=-180, le=180, max_digits=9, decimal_places=6)]
Count = Annotated[int, Field(ge=0, le=10_000_000)]
# GeoJSON-like drawing data for the interactive map.
Geometry = dict[str, Any]


def partial_model(model: type[BaseModel], name: str) -> type[BaseModel]:
    """Copy of `model` where every field is optional and defaults to None (for PATCH bodies).

    Field constraints are kept; whether null is acceptable for a column is checked against
    the database model when the update is applied.
    """
    fields: dict[str, Any] = {}
    for field_name, info in model.model_fields.items():
        if info.annotation is None:
            msg = f"{model.__name__}.{field_name} has no type annotation"
            raise TypeError(msg)
        optional = copy(info)
        optional.default = None
        optional.default_factory = None
        fields[field_name] = (info.annotation | NoneType, optional)
    return create_model(name, __config__=model.model_config, **fields)
