import uuid
from datetime import datetime

from sqlalchemy import CheckConstraint, ForeignKey, String, Text, UniqueConstraint, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import EMAIL, PHONE, Entity, enum_column, flag
from app.models.enums import DocumentScope, LegalIdType, Locale, MemberRole


class Organization(Entity):
    __tablename__ = "organizations"

    name: Mapped[str] = mapped_column(String(200))
    slug: Mapped[str] = mapped_column(String(100), unique=True)
    country: Mapped[str] = mapped_column(String(2))
    default_locale: Mapped[Locale] = enum_column(Locale, "default_locale", default=Locale.FR)
    legal_id_type: Mapped[LegalIdType | None] = enum_column(LegalIdType, "legal_id_type")
    legal_id: Mapped[str | None] = mapped_column(String(50))
    federation: Mapped[str | None] = mapped_column(String(100))
    address: Mapped[str | None] = mapped_column(Text)
    logo_path: Mapped[str | None] = mapped_column(String(255))
    bank_iban: Mapped[str | None] = mapped_column(String(34))

    __table_args__ = (CheckConstraint("country ~ '^[A-Z]{2}$'", name="country_iso"),)


class User(Entity):
    __tablename__ = "users"

    # Stored lower-cased by the application so the unique constraint is case-insensitive.
    email: Mapped[str] = mapped_column(EMAIL, unique=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    full_name: Mapped[str] = mapped_column(String(200))
    phone: Mapped[str | None] = mapped_column(PHONE)
    locale: Mapped[Locale] = enum_column(Locale, "locale", default=Locale.FR)
    is_platform_admin: Mapped[bool] = flag(default=False)
    consent_at: Mapped[datetime | None]
    last_login_at: Mapped[datetime | None]
    # Set by a platform admin: the account can no longer log in, until it is reactivated.
    deactivated_at: Mapped[datetime | None]
    deleted_at: Mapped[datetime | None]

    __table_args__ = (CheckConstraint("email = lower(email)", name="email_lowercase"),)


class Membership(Entity):
    """A member of an organization: an organizer (who also volunteers) or a volunteer only."""

    __tablename__ = "memberships"

    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    organization_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("organizations.id", ondelete="CASCADE"), index=True
    )
    role: Mapped[MemberRole] = enum_column(MemberRole, "member_role", default=MemberRole.ORGANIZER)
    joined_at: Mapped[datetime] = mapped_column(server_default=func.now())

    __table_args__ = (UniqueConstraint("user_id", "organization_id"),)


class DocumentType(Entity):
    __tablename__ = "document_types"

    organization_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("organizations.id", ondelete="CASCADE")
    )
    code: Mapped[str] = mapped_column(String(50))
    label: Mapped[dict[str, str]] = mapped_column(JSONB)
    applies_to: Mapped[DocumentScope] = enum_column(DocumentScope, "applies_to")
    required: Mapped[bool] = flag(default=True)
    has_expiry: Mapped[bool] = flag(default=False)

    __table_args__ = (UniqueConstraint("organization_id", "code"),)


class Invitation(Entity):
    """Invites a volunteer or an organizer into an organization; only the token hash is stored."""

    __tablename__ = "invitations"

    organization_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("organizations.id", ondelete="CASCADE"), index=True
    )
    email: Mapped[str | None] = mapped_column(EMAIL, index=True)
    phone: Mapped[str | None] = mapped_column(PHONE)
    role: Mapped[MemberRole] = enum_column(MemberRole, "member_role", default=MemberRole.VOLUNTEER)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    expires_at: Mapped[datetime]
    sent_at: Mapped[datetime | None]
    accepted_at: Mapped[datetime | None]
    invited_by: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL")
    )

    __table_args__ = (
        CheckConstraint("email IS NOT NULL OR phone IS NOT NULL", name="has_contact"),
    )
