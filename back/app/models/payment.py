import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy import CheckConstraint, ForeignKey, Index, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Entity, enum_column
from app.models.enums import PayableType, PaymentMethod, PaymentStatus


class Payment(Entity):
    __tablename__ = "payments"

    organization_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("organizations.id", ondelete="RESTRICT"), index=True
    )
    # Polymorphic target: registration, sponsorship, booking or grant application.
    payable_type: Mapped[PayableType] = enum_column(PayableType, "payable_type")
    payable_id: Mapped[uuid.UUID]
    amount: Mapped[Decimal]
    method: Mapped[PaymentMethod] = enum_column(PaymentMethod, "method")
    # Cheque number or Klarna order id.
    reference: Mapped[str | None] = mapped_column(String(100))
    # Hosted payment page session at the provider (Klarna), used to confirm the payment.
    provider_session_id: Mapped[str | None] = mapped_column(String(100), unique=True)
    status: Mapped[PaymentStatus] = enum_column(
        PaymentStatus, "status", default=PaymentStatus.PENDING
    )
    received_at: Mapped[datetime | None]
    cashed_at: Mapped[datetime | None]

    __table_args__ = (
        CheckConstraint("amount >= 0", name="amount_positive"),
        Index("ix_payments_payable", "payable_type", "payable_id"),
    )
