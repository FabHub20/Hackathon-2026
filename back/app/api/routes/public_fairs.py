"""Public fair pages: only content validated by organizers is shown."""

import re
import uuid
from collections import defaultdict
from datetime import UTC, date, datetime

from fastapi import APIRouter
from fastapi.responses import FileResponse
from sqlalchemy import and_, or_, select
from sqlalchemy.orm import Session

from app.api.deps import DbSession
from app.api.files import file_response
from app.core.errors import not_found
from app.models import (
    Announcement,
    Exhibitor,
    ExhibitorRegistration,
    Fair,
    FairPricing,
    LocalOffer,
    Organization,
    PartnershipOffer,
    ProgramEvent,
    Site,
    Sponsor,
    Sponsorship,
    Stand,
    Zone,
)
from app.models.enums import AnnouncementAudience, FairStatus, RegistrationStatus, StandStatus
from app.schemas.public import (
    PublicAnnouncement,
    PublicFairDetail,
    PublicFairRef,
    PublicFairSummary,
    PublicLocalOffer,
    PublicOffer,
    PublicPartner,
    PublicProgramEvent,
    PublicSite,
    PublicStand,
    PublicZone,
)

router = APIRouter(prefix="/public", tags=["public"])

_LISTED_STATUSES = (
    FairStatus.REGISTRATIONS_OPEN,
    FairStatus.REGISTRATIONS_CLOSED,
    FairStatus.LIVE,
)
# Same rule as the Url type of the input schemas.
_WEB_ADDRESS = re.compile(r"https?://\S+")


def get_public_fair(db: Session, slug: str) -> Fair:
    """A fair reachable by its public URL: anything but a draft."""
    fair = db.scalars(
        select(Fair).where(Fair.slug == slug, Fair.status != FairStatus.DRAFT)
    ).one_or_none()
    if fair is None:
        raise not_found()
    return fair


def fair_ref(fair: Fair) -> PublicFairRef:
    return PublicFairRef.model_validate(fair)


def registrations_open(fair: Fair, today: date) -> bool:
    return fair.status == FairStatus.REGISTRATIONS_OPEN and (
        fair.registration_deadline is None or today <= fair.registration_deadline
    )


def _sites_by_fair(db: Session, fair_ids: list[uuid.UUID]) -> dict[uuid.UUID, list[PublicSite]]:
    sites: dict[uuid.UUID, list[PublicSite]] = defaultdict(list)
    for site in db.scalars(select(Site).where(Site.fair_id.in_(fair_ids)).order_by(Site.name)):
        sites[site.fair_id].append(PublicSite.model_validate(site))
    return sites


def _summary(fair: Fair, organization_name: str, sites: list[PublicSite]) -> dict[str, object]:
    """Fields of PublicFairSummary, validated once by the response model."""
    return {
        "slug": fair.slug,
        "name": fair.name,
        "description": fair.description,
        "edition": fair.edition,
        "start_date": fair.start_date,
        "end_date": fair.end_date,
        "status": fair.status,
        "cover_image_path": fair.cover_image_path,
        "organization_name": organization_name,
        "sites": sites,
    }


@router.get("/fairs")
def list_fairs(db: DbSession) -> list[PublicFairSummary]:
    """Current and upcoming fairs, soonest first."""
    today = datetime.now(UTC).date()
    rows = db.execute(
        select(Fair, Organization.name)
        .join(Organization, Organization.id == Fair.organization_id)
        .where(Fair.status.in_(_LISTED_STATUSES), Fair.end_date >= today)
        .order_by(Fair.start_date)
        .limit(200)
    ).all()
    sites = _sites_by_fair(db, [fair.id for fair, _ in rows])
    return [
        PublicFairSummary.model_validate(_summary(fair, name, sites[fair.id]))
        for fair, name in rows
    ]


def _public_website(website: str | None) -> str | None:
    """A web address safe to link to; files imported from spreadsheets may hold anything."""
    if website and _WEB_ADDRESS.fullmatch(website.strip()):
        return website.strip()
    return None


def _zones(db: Session, fair_id: uuid.UUID) -> list[PublicZone]:
    confirmed = and_(
        ExhibitorRegistration.stand_id == Stand.id,
        ExhibitorRegistration.status == RegistrationStatus.CONFIRMED,
        ExhibitorRegistration.stand_status == StandStatus.ASSIGNED,
    )
    stand_rows = db.execute(
        select(Stand, Exhibitor.company_name, Exhibitor.activity_category, Exhibitor.website)
        .join(Zone, Zone.id == Stand.zone_id)
        .join(Site, Site.id == Zone.site_id)
        .outerjoin(ExhibitorRegistration, confirmed)
        .outerjoin(
            Exhibitor,
            and_(
                Exhibitor.id == ExhibitorRegistration.exhibitor_id,
                Exhibitor.deleted_at.is_(None),
            ),
        )
        .where(Site.fair_id == fair_id)
        .order_by(Stand.number)
    ).all()
    stands: dict[uuid.UUID, list[PublicStand]] = defaultdict(list)
    for stand, exhibitor_name, activity, website in stand_rows:
        stands[stand.zone_id].append(
            PublicStand(
                id=stand.id,
                number=stand.number,
                length_m=stand.length_m,
                has_electricity=stand.has_electricity,
                map_geometry=stand.map_geometry,
                exhibitor_name=exhibitor_name,
                exhibitor_activity=activity,
                exhibitor_website=_public_website(website),
            )
        )
    zones = db.scalars(
        select(Zone).join(Site, Site.id == Zone.site_id).where(Site.fair_id == fair_id)
    ).all()
    return [
        PublicZone(
            id=zone.id,
            site_id=zone.site_id,
            type=zone.type,
            name=zone.name,
            capacity=zone.capacity,
            parking_spots=zone.parking_spots,
            map_geometry=zone.map_geometry,
            stands=stands[zone.id],
        )
        for zone in zones
    ]


def _partners(db: Session, fair_id: uuid.UUID) -> list[PublicPartner]:
    rows = db.execute(
        select(Sponsorship, Sponsor.company_name, PartnershipOffer)
        .join(Sponsor, Sponsor.id == Sponsorship.sponsor_id)
        .outerjoin(PartnershipOffer, PartnershipOffer.id == Sponsorship.offer_id)
        .where(
            Sponsorship.fair_id == fair_id,
            Sponsorship.is_displayed.is_(True),
            Sponsor.deleted_at.is_(None),
        )
        .order_by(Sponsor.company_name)
    ).all()
    return [
        PublicPartner(
            sponsorship_id=sponsorship.id,
            company_name=company_name,
            has_logo=sponsorship.logo_path is not None,
            zone_id=sponsorship.zone_id,
            stand_id=sponsorship.stand_id,
            # Without an offer (donation, prize), the partner is thanked on the website only.
            shown_on_website=offer.shown_on_website if offer else True,
            shown_on_map=offer.shown_on_map if offer else False,
        )
        for sponsorship, company_name, offer in rows
    ]


@router.get("/fairs/{slug}")
def read_fair(slug: str, db: DbSession) -> PublicFairDetail:
    fair = get_public_fair(db, slug)
    now = datetime.now(UTC)
    organization = db.get_one(Organization, fair.organization_id)
    entry_fee = db.execute(
        select(FairPricing.entry_fee).where(FairPricing.fair_id == fair.id)
    ).scalar_one_or_none()
    program_published = fair.program_published_at is not None and fair.program_published_at <= now
    program = (
        db.scalars(
            select(ProgramEvent)
            .where(ProgramEvent.fair_id == fair.id, ProgramEvent.is_public.is_(True))
            .order_by(ProgramEvent.starts_at)
        ).all()
        if program_published
        else []
    )
    local_offers = db.scalars(
        select(LocalOffer)
        .where(
            LocalOffer.organization_id == fair.organization_id,
            or_(LocalOffer.fair_id.is_(None), LocalOffer.fair_id == fair.id),
        )
        .order_by(LocalOffer.type, LocalOffer.name)
    ).all()
    announcements = db.scalars(
        select(Announcement)
        .where(
            Announcement.fair_id == fair.id,
            Announcement.audience == AnnouncementAudience.PUBLIC,
            Announcement.published_at <= now,
        )
        .order_by(Announcement.published_at.desc())
    ).all()
    offers = db.scalars(
        select(PartnershipOffer)
        .where(PartnershipOffer.fair_id == fair.id)
        .order_by(PartnershipOffer.sort_order, PartnershipOffer.code)
    ).all()
    return PublicFairDetail.model_validate(
        {
            **_summary(fair, organization.name, _sites_by_fair(db, [fair.id])[fair.id]),
            "entry_fee": entry_fee,
            "registrations_open": registrations_open(fair, now.date()),
            "zones": _zones(db, fair.id),
            "program": [PublicProgramEvent.model_validate(event) for event in program],
            "partners": _partners(db, fair.id),
            "local_offers": [PublicLocalOffer.model_validate(offer) for offer in local_offers],
            "announcements": [PublicAnnouncement.model_validate(a) for a in announcements],
            "partnership_offers": [PublicOffer.model_validate(offer) for offer in offers],
        }
    )


@router.get("/fairs/{slug}/cover-image")
def read_fair_cover(slug: str, db: DbSession) -> FileResponse:
    fair = get_public_fair(db, slug)
    return file_response(fair.cover_image_path, download_name="cover", inline=True)


@router.get("/partners/{sponsorship_id}/logo")
def read_partner_logo(sponsorship_id: uuid.UUID, db: DbSession) -> FileResponse:
    """Only the logos of partners validated for display on a public fair."""
    row = db.execute(
        select(Sponsorship.logo_path)
        .join(Sponsor, Sponsor.id == Sponsorship.sponsor_id)
        .join(Fair, Fair.id == Sponsorship.fair_id)
        .where(
            Sponsorship.id == sponsorship_id,
            Sponsorship.is_displayed.is_(True),
            Sponsor.deleted_at.is_(None),
            Fair.status != FairStatus.DRAFT,
        )
    ).one_or_none()
    if row is None:
        raise not_found()
    return file_response(row.logo_path, download_name="logo", inline=True)
