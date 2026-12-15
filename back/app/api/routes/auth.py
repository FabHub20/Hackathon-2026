from datetime import UTC, datetime

from fastapi import APIRouter, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.crud import reject_nulls
from app.api.deps import CurrentUser, DbSession, PublicFormGuard
from app.core.config import get_settings
from app.core.errors import conflict, field_error
from app.core.security import (
    burn_password_check,
    create_access_token,
    hash_opaque_token,
    hash_password,
    verify_password,
)
from app.models import Invitation, Membership, Organization, User
from app.schemas.organization import (
    InvitationAccept,
    InvitationJoin,
    LoginRequest,
    MeRead,
    OrganizationSummary,
    PasswordChange,
    ProfileUpdate,
    TokenResponse,
    UserRead,
)

router = APIRouter(prefix="/auth", tags=["auth"])


def _token_response(user: User) -> TokenResponse:
    return TokenResponse(
        access_token=create_access_token(str(user.id)),
        expires_in=get_settings().access_token_expire_minutes * 60,
    )


def _pending_invitation(db: Session, token: str) -> Invitation:
    invitation = db.scalars(
        select(Invitation).where(Invitation.token_hash == hash_opaque_token(token))
    ).one_or_none()
    if (
        invitation is None
        or invitation.accepted_at is not None
        or invitation.expires_at <= datetime.now(UTC)
    ):
        raise field_error("token", "invalid_or_expired")
    return invitation


@router.post("/login", dependencies=[PublicFormGuard])
def login(body: LoginRequest, db: DbSession) -> TokenResponse:
    user = db.scalars(
        select(User).where(User.email == body.email, User.deleted_at.is_(None))
    ).one_or_none()
    if user is None:
        burn_password_check(body.password)
    if user is None or not verify_password(body.password, user.password_hash):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, detail="invalid_credentials")
    # Said only to someone who knows the password, so it reveals nothing to others.
    if user.deactivated_at is not None:
        raise HTTPException(status.HTTP_403_FORBIDDEN, detail="account_deactivated")
    user.last_login_at = datetime.now(UTC)
    db.commit()
    return _token_response(user)


@router.get("/me")
def read_me(user: CurrentUser, db: DbSession) -> MeRead:
    rows = db.execute(
        select(Organization, Membership.role)
        .join(Membership, Membership.organization_id == Organization.id)
        .where(Membership.user_id == user.id)
        .order_by(Organization.name)
    ).all()
    return MeRead(
        **UserRead.model_validate(user).model_dump(),
        organizations=[
            OrganizationSummary(
                id=organization.id, name=organization.name, slug=organization.slug, role=role
            )
            for organization, role in rows
        ],
    )


@router.patch("/me")
def update_me(body: ProfileUpdate, user: CurrentUser, db: DbSession) -> MeRead:
    changes = body.model_dump(exclude_unset=True)
    reject_nulls(User, changes)
    for name, value in changes.items():
        setattr(user, name, value)
    db.commit()
    return read_me(user, db)


@router.post("/me/password", status_code=status.HTTP_204_NO_CONTENT)
def change_password(body: PasswordChange, user: CurrentUser, db: DbSession) -> Response:
    if not verify_password(body.current_password, user.password_hash):
        raise field_error("current_password", "invalid_credentials")
    user.password_hash = hash_password(body.new_password)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/invitations/accept", dependencies=[PublicFormGuard])
def accept_invitation(body: InvitationAccept, db: DbSession) -> TokenResponse:
    """Create the account of an invited member, with the invited role, and log them in."""
    invitation = _pending_invitation(db, body.token)
    if invitation.email is not None and body.email not in (None, invitation.email):
        raise field_error("email", "must_match_invitation")
    email = invitation.email or body.email
    if email is None:
        raise field_error("email", "missing")
    # An existing account joins through /auth/invitations/join once logged in, so nobody can
    # attach an account they do not control.
    if db.scalars(select(User.id).where(User.email == email)).first() is not None:
        raise conflict("account_exists_login_required")

    now = datetime.now(UTC)
    user = User(
        email=email,
        full_name=body.full_name,
        # The inviter typed it to send the link: it is how the team reaches the new member.
        phone=invitation.phone,
        password_hash=hash_password(body.password),
        consent_at=now,
        last_login_at=now,
    )
    db.add(user)
    db.flush()
    db.add(
        Membership(
            user_id=user.id, organization_id=invitation.organization_id, role=invitation.role
        )
    )
    invitation.accepted_at = now
    db.commit()
    return _token_response(user)


@router.post("/invitations/join")
def join_with_invitation(body: InvitationJoin, user: CurrentUser, db: DbSession) -> MeRead:
    invitation = _pending_invitation(db, body.token)
    if invitation.email is not None and invitation.email != user.email:
        raise field_error("token", "invitation_for_another_email")
    already_member = db.scalars(
        select(Membership.id).where(
            Membership.user_id == user.id,
            Membership.organization_id == invitation.organization_id,
        )
    ).first()
    # An existing member keeps their role: an invitation never demotes an organizer.
    if already_member is None:
        db.add(
            Membership(
                user_id=user.id, organization_id=invitation.organization_id, role=invitation.role
            )
        )
    invitation.accepted_at = datetime.now(UTC)
    db.commit()
    return read_me(user, db)
