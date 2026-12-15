import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy import CheckConstraint, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import EMAIL, PHONE, Entity, enum_column
from app.models.enums import OrderDocumentType, OrderStatus, SupplyCategory


class Supplier(Entity):
    """Suppliers never log in: organizers maintain their records."""

    __tablename__ = "suppliers"

    organization_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("organizations.id", ondelete="RESTRICT"), index=True
    )
    name: Mapped[str] = mapped_column(String(200))
    category: Mapped[SupplyCategory] = enum_column(SupplyCategory, "category")
    contact_name: Mapped[str | None] = mapped_column(String(200))
    phone: Mapped[str | None] = mapped_column(PHONE)
    email: Mapped[str | None] = mapped_column(EMAIL)


class Order(Entity):
    __tablename__ = "orders"

    fair_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("fairs.id", ondelete="RESTRICT"), index=True
    )
    # Null while the order is still to be placed and no supplier is chosen.
    supplier_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("suppliers.id", ondelete="RESTRICT"), index=True
    )
    category: Mapped[SupplyCategory] = enum_column(SupplyCategory, "category")
    title: Mapped[str] = mapped_column(String(200))
    status: Mapped[OrderStatus] = enum_column(OrderStatus, "status", default=OrderStatus.TO_ORDER)
    ordered_at: Mapped[datetime | None]
    delivery_at: Mapped[datetime | None]
    return_at: Mapped[datetime | None]
    zone_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("zones.id", ondelete="SET NULL"))
    total_amount: Mapped[Decimal | None]
    responsible_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL")
    )

    __table_args__ = (
        CheckConstraint("total_amount IS NULL OR total_amount >= 0", name="total_positive"),
    )


class OrderLine(Entity):
    __tablename__ = "order_lines"

    order_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("orders.id", ondelete="CASCADE"), index=True
    )
    label: Mapped[str] = mapped_column(String(200))
    quantity: Mapped[Decimal]
    unit: Mapped[str | None] = mapped_column(String(20))
    unit_price: Mapped[Decimal]

    __table_args__ = (
        CheckConstraint("quantity > 0", name="quantity_positive"),
        CheckConstraint("unit_price >= 0", name="unit_price_positive"),
    )


class OrderDocument(Entity):
    __tablename__ = "order_documents"

    order_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("orders.id", ondelete="CASCADE"), index=True
    )
    type: Mapped[OrderDocumentType] = enum_column(OrderDocumentType, "type")
    file_path: Mapped[str] = mapped_column(String(255))
