import uuid
from datetime import datetime
from decimal import Decimal
from typing import Annotated

from pydantic import AwareDatetime, Field, StringConstraints

from app.models.enums import OrderDocumentType, OrderStatus, SupplyCategory
from app.schemas.common import (
    Email,
    EntityRead,
    InputModel,
    Money,
    Name,
    Phone,
    partial_model,
)


class SupplierCreate(InputModel):
    name: Name
    category: SupplyCategory
    contact_name: Name | None = None
    phone: Phone | None = None
    email: Email | None = None


SupplierUpdate = partial_model(SupplierCreate, "SupplierUpdate")


class SupplierRead(EntityRead):
    organization_id: uuid.UUID
    name: str
    category: SupplyCategory
    contact_name: str | None
    phone: str | None
    email: str | None


class OrderCreate(InputModel):
    supplier_id: uuid.UUID | None = None
    category: SupplyCategory
    title: Name
    status: OrderStatus = OrderStatus.TO_ORDER
    ordered_at: AwareDatetime | None = None
    delivery_at: AwareDatetime | None = None
    return_at: AwareDatetime | None = None
    zone_id: uuid.UUID | None = None
    total_amount: Money | None = None
    responsible_id: uuid.UUID | None = None


OrderUpdate = partial_model(OrderCreate, "OrderUpdate")


class OrderRead(EntityRead):
    fair_id: uuid.UUID
    supplier_id: uuid.UUID | None
    category: SupplyCategory
    title: str
    status: OrderStatus
    ordered_at: datetime | None
    delivery_at: datetime | None
    return_at: datetime | None
    zone_id: uuid.UUID | None
    total_amount: Decimal | None
    responsible_id: uuid.UUID | None


class OrderLineCreate(InputModel):
    label: Name
    quantity: Annotated[Decimal, Field(gt=0, max_digits=10, decimal_places=2)]
    unit: Annotated[str, StringConstraints(max_length=20)] | None = None
    unit_price: Money


OrderLineUpdate = partial_model(OrderLineCreate, "OrderLineUpdate")


class OrderLineRead(EntityRead):
    order_id: uuid.UUID
    label: str
    quantity: Decimal
    unit: str | None
    unit_price: Decimal


class OrderDocumentRead(EntityRead):
    order_id: uuid.UUID
    type: OrderDocumentType
