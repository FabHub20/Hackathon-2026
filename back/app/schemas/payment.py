import uuid
from datetime import datetime
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import AwareDatetime, StringConstraints

from app.models.enums import PayableType, PaymentMethod, PaymentStatus
from app.schemas.common import EntityRead, InputModel, Money, partial_model


class PaymentCreate(InputModel):
    payable_type: PayableType
    payable_id: uuid.UUID
    amount: Money
    method: PaymentMethod
    reference: Annotated[str, StringConstraints(max_length=100)] | None = None
    status: PaymentStatus = PaymentStatus.PENDING
    received_at: AwareDatetime | None = None
    cashed_at: AwareDatetime | None = None


PaymentUpdate = partial_model(PaymentCreate, "PaymentUpdate")


class PaymentRead(EntityRead):
    organization_id: uuid.UUID
    payable_type: PayableType
    payable_id: uuid.UUID
    amount: Decimal
    method: PaymentMethod
    reference: str | None
    status: PaymentStatus
    received_at: datetime | None
    cashed_at: datetime | None


class ReceivedPaymentCreate(InputModel):
    """Cheque, transfer or cash handed to an organizer; Klarna payments arrive by webhook."""

    method: Literal[PaymentMethod.CHEQUE, PaymentMethod.TRANSFER, PaymentMethod.CASH]
    reference: Annotated[str, StringConstraints(max_length=100)] | None = None
    # Defaults to the amount due.
    amount: Money | None = None
