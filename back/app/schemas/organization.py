import uuid
from datetime import datetime
from typing import Annotated, Literal, Self

from pydantic import BaseModel, StringConstraints, model_validator

from app.models.enums import DocumentScope, LegalIdType, Locale, MemberRole
from app.schemas.common import (
    Code,
    CountryCode,
    Email,
    EntityRead,
    InputModel,
    LegalId,
    LocalizedName,
    LongText,
    Name,
    Phone,
    Present,
    ReadModel,
    ShortText,
    Slug,
    file_flag,
    partial_model,
)

Iban = Annotated[str, StringConstraints(pattern=r"^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$")]
Password = Annotated[str, StringConstraints(min_length=10, max_length=128)]


class OrganizationCreate(InputModel):
    name: Name
    slug: Slug
    country: CountryCode
    default_locale: Locale = Locale.FR
    legal_id_type: LegalIdType | None = None
    legal_id: LegalId | None = None
    federation: ShortText | None = None
    address: LongText | None = None
    bank_iban: Iban | None = None


class OrganizationUpdate(InputModel):
    name: Name | None = None
    slug: Slug | None = None
    country: CountryCode | None = None
    default_locale: Locale | None = None
    legal_id_type: LegalIdType | None = None
    legal_id: LegalId | None = None
    federation: ShortText | None = None
    address: LongText | None = None
    bank_iban: Iban | None = None


class OrganizationRead(EntityRead):
    name: str
    slug: str
    country: str
    default_locale: Locale
    legal_id_type: LegalIdType | None
    legal_id: str | None
    federation: str | None
    address: str | None
    bank_iban: str | None
    has_logo: Present = file_flag("logo_path")


class UserRead(EntityRead):
    email: str
    full_name: str
    phone: str | None
    locale: Locale
    is_platform_admin: bool
    consent_at: datetime | None
    last_login_at: datetime | None
    deactivated_at: datetime | None


class UserCreate(InputModel):
    email: Email
    full_name: Name
    password: Password
    phone: Phone | None = None
    locale: Locale = Locale.FR
    is_platform_admin: bool = False


class UserAdminUpdate(InputModel):
    email: Email | None = None
    full_name: Name | None = None
    phone: Phone | None = None
    locale: Locale | None = None
    is_platform_admin: bool | None = None


class ProfileUpdate(InputModel):
    full_name: Name | None = None
    phone: Phone | None = None
    locale: Locale | None = None


class PasswordChange(InputModel):
    current_password: Annotated[str, StringConstraints(max_length=128)]
    new_password: Password


class MembershipCreate(InputModel):
    user_id: uuid.UUID
    role: MemberRole = MemberRole.ORGANIZER


class MembershipUpdate(InputModel):
    role: MemberRole


class MemberRead(ReadModel):
    """A co-member as seen by the other organizers of the organization."""

    membership_id: uuid.UUID
    user_id: uuid.UUID
    full_name: str
    email: str
    phone: str | None
    role: MemberRole
    joined_at: datetime


class UserMembershipRead(ReadModel):
    """An organization a user belongs to, as listed for platform admins."""

    membership_id: uuid.UUID
    organization_id: uuid.UUID
    organization_name: str
    joined_at: datetime


class OrganizationSummary(ReadModel):
    id: uuid.UUID
    name: str
    slug: str
    # What the user may do there: organizers manage, volunteers only see their own shifts.
    role: MemberRole


class MeRead(UserRead):
    organizations: list[OrganizationSummary]


class LoginRequest(InputModel):
    email: Email
    password: Annotated[str, StringConstraints(max_length=128)]


class TokenResponse(BaseModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"  # noqa: S105  # OAuth2 scheme name, not a secret
    expires_in: int


class DocumentTypeCreate(InputModel):
    code: Code
    label: LocalizedName
    applies_to: DocumentScope
    required: bool = True
    has_expiry: bool = False


DocumentTypeUpdate = partial_model(DocumentTypeCreate, "DocumentTypeUpdate")


class DocumentTypeRead(EntityRead):
    organization_id: uuid.UUID
    code: str
    label: dict[Locale, str]
    applies_to: DocumentScope
    required: bool
    has_expiry: bool


class InvitationCreate(InputModel):
    email: Email | None = None
    phone: Phone | None = None
    locale: Locale = Locale.FR
    role: MemberRole = MemberRole.VOLUNTEER

    @model_validator(mode="after")
    def _has_contact(self) -> Self:
        if self.email is None and self.phone is None:
            msg = "an e-mail address or a phone number is required"
            raise ValueError(msg)
        return self


class InvitationRead(EntityRead):
    organization_id: uuid.UUID
    email: str | None
    phone: str | None
    role: MemberRole
    expires_at: datetime
    sent_at: datetime | None
    accepted_at: datetime | None
    invited_by: uuid.UUID | None


class InvitationCreated(InvitationRead):
    # Shown once to the inviter, who can also pass it on by text message.
    link: str


InvitationToken = Annotated[str, StringConstraints(min_length=20, max_length=200)]


class InvitationAccept(InputModel):
    token: InvitationToken
    # Required when the invitation was sent by text message and carries no e-mail.
    email: Email | None = None
    full_name: Name
    password: Password
    consent: Literal[True]


class InvitationJoin(InputModel):
    """Accept an invitation with the account the user is logged in with."""

    token: InvitationToken
