"""Volunteer live announcements feed and organizer response tracking."""

import uuid
from collections import defaultdict

from fastapi import APIRouter
from sqlalchemy import Select, select

from app.api.deps import CurrentUser, DbSession
from app.api.scope import authorized_scope
from app.core.errors import not_found
from app.models import Announcement, AnnouncementResponse, Fair, Membership, Organization, User
from app.models.enums import AnnouncementResponseStatus
from app.schemas.communication import (
    AnnouncementRespondInput,
    AnnouncementResponseItemRead,
    FairAnnouncementResponsesRead,
    MyAnnouncementRead,
)

router = APIRouter(tags=["communication"])


def _member_announcements(user: User) -> Select[Announcement, Fair, Organization]:
    """Published announcements from fairs of organizations the user belongs to."""
    return (
        select(Announcement, Fair, Organization)
        .join(Fair, Fair.id == Announcement.fair_id)
        .join(Organization, Organization.id == Fair.organization_id)
        .join(
            Membership,
            (Membership.organization_id == Organization.id) & (Membership.user_id == user.id),
        )
        .where(Announcement.published_at.is_not(None))
    )


def _response_counts(
    db: DbSession, announcement_ids: list[uuid.UUID], user_id: uuid.UUID
) -> tuple[
    dict[uuid.UUID, int],
    dict[uuid.UUID, int],
    dict[uuid.UUID, AnnouncementResponseStatus],
]:
    available: dict[uuid.UUID, int] = defaultdict(int)
    unavailable: dict[uuid.UUID, int] = defaultdict(int)
    mine: dict[uuid.UUID, AnnouncementResponseStatus] = {}
    if not announcement_ids:
        return available, unavailable, mine
    rows = db.scalars(
        select(AnnouncementResponse).where(
            AnnouncementResponse.announcement_id.in_(announcement_ids)
        )
    )
    for row in rows:
        if row.status == AnnouncementResponseStatus.AVAILABLE:
            available[row.announcement_id] += 1
        else:
            unavailable[row.announcement_id] += 1
        if row.user_id == user_id:
            mine[row.announcement_id] = row.status
    return available, unavailable, mine


def _to_my_announcement(
    announcement: Announcement,
    fair: Fair,
    organization: Organization,
    my_response: AnnouncementResponseStatus | None,
    available_count: int,
    unavailable_count: int,
) -> MyAnnouncementRead:
    assert announcement.published_at is not None  # noqa: S101  # query keeps published rows only
    return MyAnnouncementRead(
        id=announcement.id,
        fair_id=fair.id,
        fair_name=fair.name,
        organization_name=organization.name,
        title=announcement.title,
        body=announcement.body,
        audience=announcement.audience,
        published_at=announcement.published_at,
        my_response=my_response,
        available_count=available_count,
        unavailable_count=unavailable_count,
    )


@router.get("/me/announcements")
def list_my_announcements(user: CurrentUser, db: DbSession) -> list[MyAnnouncementRead]:
    """Published announcements across the volunteer's associations, newest first."""
    rows = list(
        db.execute(_member_announcements(user).order_by(Announcement.published_at.desc()).limit(30))
    )
    ids = [announcement.id for announcement, _, _ in rows]
    available, unavailable, mine = _response_counts(db, ids, user.id)
    return [
        _to_my_announcement(
            announcement,
            fair,
            organization,
            mine.get(announcement.id),
            available[announcement.id],
            unavailable[announcement.id],
        )
        for announcement, fair, organization in rows
    ]


@router.post("/me/announcements/{announcement_id}/respond")
def respond_to_announcement(
    announcement_id: uuid.UUID,
    body: AnnouncementRespondInput,
    user: CurrentUser,
    db: DbSession,
) -> MyAnnouncementRead:
    """Volunteer confirms whether they are available for an organizer's call."""
    row = db.execute(_member_announcements(user).where(Announcement.id == announcement_id)).first()
    if row is None:
        raise not_found()
    announcement, fair, organization = row
    existing = db.scalar(
        select(AnnouncementResponse).where(
            AnnouncementResponse.announcement_id == announcement_id,
            AnnouncementResponse.user_id == user.id,
        )
    )
    if existing is None:
        db.add(
            AnnouncementResponse(
                announcement_id=announcement_id, user_id=user.id, status=body.status
            )
        )
    else:
        existing.status = body.status
    db.commit()
    available, unavailable, mine = _response_counts(db, [announcement_id], user.id)
    return _to_my_announcement(
        announcement,
        fair,
        organization,
        mine.get(announcement_id),
        available[announcement_id],
        unavailable[announcement_id],
    )


@router.get("/fairs/{fair_id}/announcements/responses")
def list_fair_announcement_responses(
    fair_id: uuid.UUID, user: CurrentUser, db: DbSession
) -> list[FairAnnouncementResponsesRead]:
    """Organizers see who answered 'available' or 'unavailable' to each fair announcement."""
    authorized_scope(db, user, Fair, fair_id)
    announcement_ids = list(
        db.scalars(
            select(Announcement.id)
            .where(Announcement.fair_id == fair_id, Announcement.published_at.is_not(None))
            .order_by(Announcement.published_at.desc())
        )
    )
    if not announcement_ids:
        return []
    rows = db.execute(
        select(AnnouncementResponse, User)
        .join(User, User.id == AnnouncementResponse.user_id)
        .where(
            AnnouncementResponse.announcement_id.in_(announcement_ids),
            User.deleted_at.is_(None),
        )
        .order_by(AnnouncementResponse.updated_at.desc())
    )
    grouped: dict[uuid.UUID, list[AnnouncementResponseItemRead]] = defaultdict(list)
    for response, responder in rows:
        grouped[response.announcement_id].append(
            AnnouncementResponseItemRead(
                user_id=responder.id,
                full_name=responder.full_name,
                phone=responder.phone,
                status=response.status,
                responded_at=response.updated_at,
            )
        )
    result: list[FairAnnouncementResponsesRead] = []
    for aid in announcement_ids:
        items = grouped[aid]
        result.append(
            FairAnnouncementResponsesRead(
                announcement_id=aid,
                available_count=sum(
                    1 for i in items if i.status == AnnouncementResponseStatus.AVAILABLE
                ),
                unavailable_count=sum(
                    1 for i in items if i.status == AnnouncementResponseStatus.UNAVAILABLE
                ),
                responses=items,
            )
        )
    return result
