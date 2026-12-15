import uuid
from collections.abc import Sequence
from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, BackgroundTasks, Response, status
from sqlalchemy import select

from app.api.crud import reject_nulls
from app.api.deps import AdminUser, CurrentUser, DbSession
from app.api.scope import authorized_scope, is_organizer
from app.core.config import get_settings
from app.core.errors import conflict, field_error, not_found
from app.core.security import new_opaque_token
from app.models import Invitation, Membership, Organization, User
from app.schemas.organization import (
    InvitationCreate,
    InvitationCreated,
    InvitationRead,
    MemberRead,
    MembershipCreate,
    MembershipUpdate,
    OrganizationCreate,
    OrganizationRead,
    OrganizationUpdate,
)
from app.services.emails import LinkKind, personal_link, personal_link_email
from app.services.mailer import send_email

router = APIRouter(tags=["organizations"])


@router.get("/organizations")
def list_organizations(user: CurrentUser, db: DbSession) -> list[OrganizationRead]:
    statement = select(Organization).order_by(Organization.name)
    if not user.is_platform_admin:
        statement = statement.join(Membership, Membership.organization_id == Organization.id).where(
            Membership.user_id == user.id
        )
    return [OrganizationRead.model_validate(o) for o in db.scalars(statement).all()]


@router.post("/organizations", status_code=status.HTTP_201_CREATED)
def create_organization(body: OrganizationCreate, _: AdminUser, db: DbSession) -> OrganizationRead:
    organization = Organization(**body.model_dump())
    db.add(organization)
    db.commit()
    return OrganizationRead.model_validate(organization)


@router.get("/organizations/{organization_id}")
def read_organization(
    organization_id: uuid.UUID, user: CurrentUser, db: DbSession
) -> OrganizationRead:
    authorized_scope(db, user, Organization, organization_id)
    return OrganizationRead.model_validate(db.get_one(Organization, organization_id))


@router.patch("/organizations/{organization_id}", response_model=OrganizationRead)
def update_organization(
    organization_id: uuid.UUID, body: OrganizationUpdate, user: CurrentUser, db: DbSession
) -> Organization:
    authorized_scope(db, user, Organization, organization_id)
    organization = db.get_one(Organization, organization_id)
    changes = body.model_dump(exclude_unset=True)
    reject_nulls(Organization, changes)
    for name, value in changes.items():
        setattr(organization, name, value)
    db.commit()
    return organization


@router.delete("/organizations/{organization_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_organization(organization_id: uuid.UUID, _: AdminUser, db: DbSession) -> Response:
    organization = db.get(Organization, organization_id)
    if organization is None:
        raise not_found()
    # Fairs, sponsors, suppliers, payments and grant applications block the deletion (409).
    db.delete(organization)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/organizations/{organization_id}/members")
def list_members(organization_id: uuid.UUID, user: CurrentUser, db: DbSession) -> list[MemberRead]:
    authorized_scope(db, user, Organization, organization_id)
    rows = db.execute(
        select(Membership, User)
        .join(User, User.id == Membership.user_id)
        .where(Membership.organization_id == organization_id, User.deleted_at.is_(None))
        .order_by(User.full_name)
    ).all()
    return [
        MemberRead(
            membership_id=membership.id,
            user_id=member.id,
            full_name=member.full_name,
            email=member.email,
            phone=member.phone,
            role=membership.role,
            joined_at=membership.joined_at,
        )
        for membership, member in rows
    ]


@router.post("/organizations/{organization_id}/members", status_code=status.HTTP_201_CREATED)
def add_member(
    organization_id: uuid.UUID, body: MembershipCreate, _: AdminUser, db: DbSession
) -> MemberRead:
    if db.get(Organization, organization_id) is None:
        raise not_found()
    member = db.get(User, body.user_id)
    if member is None or member.deleted_at is not None:
        raise field_error("user_id", "invalid_reference")
    membership = Membership(user_id=member.id, organization_id=organization_id, role=body.role)
    db.add(membership)
    db.commit()
    return MemberRead(
        membership_id=membership.id,
        user_id=member.id,
        full_name=member.full_name,
        email=member.email,
        phone=member.phone,
        role=membership.role,
        joined_at=membership.joined_at,
    )


@router.patch("/memberships/{membership_id}")
def change_member_role(
    membership_id: uuid.UUID, body: MembershipUpdate, user: CurrentUser, db: DbSession
) -> MemberRead:
    """An organizer makes a volunteer an organizer, or the reverse.

    Nobody changes their own role, so an organization always keeps the organizer who acts.
    """
    membership = db.get(Membership, membership_id)
    if membership is None or not is_organizer(db, user, membership.organization_id):
        raise not_found()
    if membership.user_id == user.id:
        raise conflict("cannot_change_own_role")
    membership.role = body.role
    db.commit()
    member = db.get_one(User, membership.user_id)
    return MemberRead(
        membership_id=membership.id,
        user_id=member.id,
        full_name=member.full_name,
        email=member.email,
        phone=member.phone,
        role=membership.role,
        joined_at=membership.joined_at,
    )


@router.delete("/memberships/{membership_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_member(membership_id: uuid.UUID, user: CurrentUser, db: DbSession) -> Response:
    """An admin removes anyone; an organizer can only leave an organization themselves."""
    membership = db.get(Membership, membership_id)
    if membership is None or not (user.is_platform_admin or membership.user_id == user.id):
        raise not_found()
    db.delete(membership)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/organizations/{organization_id}/invitations", response_model=list[InvitationRead])
def list_invitations(
    organization_id: uuid.UUID, user: CurrentUser, db: DbSession
) -> Sequence[Invitation]:
    authorized_scope(db, user, Organization, organization_id)
    return db.scalars(
        select(Invitation)
        .where(Invitation.organization_id == organization_id)
        .order_by(Invitation.created_at.desc())
    ).all()


@router.post("/organizations/{organization_id}/invitations", status_code=status.HTTP_201_CREATED)
def create_invitation(
    organization_id: uuid.UUID,
    body: InvitationCreate,
    user: CurrentUser,
    db: DbSession,
    background: BackgroundTasks,
) -> InvitationCreated:
    authorized_scope(db, user, Organization, organization_id)
    organization = db.get_one(Organization, organization_id)
    token = new_opaque_token(timedelta(days=get_settings().invitation_ttl_days))
    invitation = Invitation(
        organization_id=organization_id,
        email=body.email,
        phone=body.phone,
        role=body.role,
        token_hash=token.hash,
        expires_at=token.expires_at,
        invited_by=user.id,
        sent_at=datetime.now(UTC) if body.email else None,
    )
    db.add(invitation)
    db.commit()
    if body.email is not None:
        background.add_task(
            send_email,
            personal_link_email(
                to=body.email,
                kind=LinkKind.INVITATION,
                locale=body.locale,
                event=organization.name,
                token=token,
            ),
        )
    return InvitationCreated(
        **InvitationRead.model_validate(invitation).model_dump(),
        link=personal_link(LinkKind.INVITATION, body.locale, token.value),
    )


@router.delete("/invitations/{invitation_id}", status_code=status.HTTP_204_NO_CONTENT)
def revoke_invitation(invitation_id: uuid.UUID, user: CurrentUser, db: DbSession) -> Response:
    authorized_scope(db, user, Invitation, invitation_id)
    db.delete(db.get_one(Invitation, invitation_id))
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
