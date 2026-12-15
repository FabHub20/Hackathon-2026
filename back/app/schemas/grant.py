import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Annotated

from pydantic import AwareDatetime, Field

from app.models.enums import FunderType, GrantApplicationStatus
from app.schemas.common import (
    EntityRead,
    InputModel,
    LongText,
    Money,
    Name,
    Present,
    Url,
    file_flag,
    partial_model,
)


class OrganizationDocumentUpdate(InputModel):
    document_type_id: uuid.UUID | None = None
    valid_from: date | None = None
    expires_at: AwareDatetime | None = None


class OrganizationDocumentRead(EntityRead):
    organization_id: uuid.UUID
    document_type_id: uuid.UUID
    valid_from: date | None
    expires_at: datetime | None


class FunderCreate(InputModel):
    name: Name
    type: FunderType
    contact: LongText | None = None
    portal_url: Url | None = None


FunderUpdate = partial_model(FunderCreate, "FunderUpdate")


class FunderRead(EntityRead):
    organization_id: uuid.UUID
    name: str
    type: FunderType
    contact: str | None
    portal_url: str | None


class GrantCallCreate(InputModel):
    title: Name
    opens_at: AwareDatetime | None = None
    deadline: date | None = None
    max_amount: Money | None = None
    required_document_type_ids: Annotated[list[uuid.UUID], Field(max_length=50)] = Field(
        default_factory=list
    )
    notes: LongText | None = None


GrantCallUpdate = partial_model(GrantCallCreate, "GrantCallUpdate")


class GrantCallRead(EntityRead):
    funder_id: uuid.UUID
    title: str
    opens_at: datetime | None
    deadline: date | None
    max_amount: Decimal | None
    required_document_type_ids: list[uuid.UUID]
    notes: str | None


class GrantApplicationCreate(InputModel):
    fair_id: uuid.UUID | None = None
    funder_id: uuid.UUID
    grant_call_id: uuid.UUID | None = None
    status: GrantApplicationStatus = GrantApplicationStatus.TO_PREPARE
    amount_requested: Money | None = None
    amount_granted: Money | None = None
    submitted_at: AwareDatetime | None = None
    decision_at: AwareDatetime | None = None
    paid_at: AwareDatetime | None = None
    report_due_at: AwareDatetime | None = None
    responsible_id: uuid.UUID | None = None


GrantApplicationUpdate = partial_model(GrantApplicationCreate, "GrantApplicationUpdate")


class GrantApplicationRead(EntityRead):
    organization_id: uuid.UUID
    fair_id: uuid.UUID | None
    funder_id: uuid.UUID
    grant_call_id: uuid.UUID | None
    status: GrantApplicationStatus
    amount_requested: Decimal | None
    amount_granted: Decimal | None
    submitted_at: datetime | None
    decision_at: datetime | None
    paid_at: datetime | None
    report_due_at: datetime | None
    responsible_id: uuid.UUID | None


class GrantApplicationDocumentCreate(InputModel):
    """Attach a reusable organization document; files specific to one application are uploaded."""

    organization_document_id: uuid.UUID
    document_type_id: uuid.UUID


class GrantApplicationDocumentRead(EntityRead):
    grant_application_id: uuid.UUID
    organization_document_id: uuid.UUID | None
    document_type_id: uuid.UUID
    has_file: Present = file_flag("file_path")
