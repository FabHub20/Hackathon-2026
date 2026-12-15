import uuid
from datetime import date, datetime
from decimal import Decimal
from enum import StrEnum
from typing import Any

from sqlalchemy import Date, DateTime, Enum, MetaData, Numeric, String, Uuid, false, func, true
from sqlalchemy.orm import DeclarativeBase, Mapped, MappedColumn, mapped_column

# Deterministic constraint names so Alembic autogenerate produces stable migrations.
NAMING_CONVENTION = {
    "ix": "ix_%(column_0_label)s",
    "uq": "uq_%(table_name)s_%(column_0_name)s",
    "ck": "ck_%(table_name)s_%(constraint_name)s",
    "fk": "fk_%(table_name)s_%(column_0_name)s",
    "pk": "pk_%(table_name)s",
}


class Base(DeclarativeBase):
    metadata = MetaData(naming_convention=NAMING_CONVENTION)
    # Column naming rule: "*_at" is a timestamp with time zone, "*_date" and deadlines are dates.
    type_annotation_map = {  # noqa: RUF012  # SQLAlchemy reads this class attribute as-is
        uuid.UUID: Uuid,
        datetime: DateTime(timezone=True),
        date: Date,
        Decimal: Numeric(10, 2),
        str: String(),
    }


class Entity(Base):
    """Every table except the anonymous survey answers: UUID key and audit timestamps."""

    __abstract__ = True
    # Fetch server-generated values (timestamps, defaults) with RETURNING on insert and update.
    __mapper_args__ = {"eager_defaults": True}  # noqa: RUF012  # read once by the mapper

    # sort_order puts the key first and the audit columns last in the generated tables.
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4, sort_order=-1)
    created_at: Mapped[datetime] = mapped_column(server_default=func.now(), sort_order=1)
    updated_at: Mapped[datetime] = mapped_column(
        server_default=func.now(), onupdate=func.now(), sort_order=1
    )


class AnonymousEntity(Base):
    """UUID key only: no timestamp that could help re-identify an anonymous respondent."""

    __abstract__ = True

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4, sort_order=-1)


def enum_type(enum_class: type[StrEnum], name: str) -> Enum:
    """Store the enum value in a VARCHAR guarded by a CHECK constraint named after `name`.

    A CHECK constraint is easier to evolve through migrations than a native PostgreSQL enum.
    """
    return Enum(
        enum_class,
        name=name,
        native_enum=False,
        create_constraint=True,
        validate_strings=True,
        values_callable=lambda members: [member.value for member in members],
    )


def enum_column[E: StrEnum](
    enum_class: type[E], name: str, *, default: E | None = None
) -> MappedColumn[Any]:
    """Enum column; nullability follows the Mapped annotation, the default is set on both sides."""
    if default is None:
        return mapped_column(enum_type(enum_class, name))
    return mapped_column(enum_type(enum_class, name), default=default, server_default=default.value)


def flag(default: bool) -> MappedColumn[bool]:
    """Boolean column with the same default in Python and in the database."""
    return mapped_column(default=default, server_default=true() if default else false())


METERS = Numeric(6, 2)
COORDINATE = Numeric(9, 6)
EMAIL = String(320)
PHONE = String(32)
