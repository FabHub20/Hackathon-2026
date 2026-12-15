"""Partnership request without an account: public form, then a personal link."""

from datetime import UTC, datetime

from fastapi import APIRouter, BackgroundTasks, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.access_links import by_token, issue_link, open_fair, send_link
from app.api.deps import AccessToken, DbSession, PublicFormGuard
from app.api.files import swap_file
from app.api.routes.public_fairs import fair_ref
from app.core.errors import conflict, field_error
from app.models import Fair, PartnershipOffer, Sponsor, Sponsorship
from app.models.enums import SponsorshipStatus, VisualStatus
from app.schemas.public import (
    Accepted,
    PublicOffer,
    PublicPayment,
    PublicSponsorshipCreate,
    PublicSponsorshipRead,
)
from app.services.emails import LinkKind
from app.services.payments import payment_summary
from app.services.storage import DOCUMENTS, IMAGES, Folder

router = APIRouter(prefix="/public", tags=["public"])


@router.post(
    "/fairs/{slug}/sponsorships",
    status_code=status.HTTP_202_ACCEPTED,
    dependencies=[PublicFormGuard],
)
def request_sponsorship(
    slug: str, body: PublicSponsorshipCreate, db: DbSession, background: BackgroundTasks
) -> Accepted:
    if body.fax_number:
        return Accepted()
    fair = open_fair(db, slug)
    offer_id = None
    if body.offer_code is not None:
        offer_id = db.execute(
            select(PartnershipOffer.id).where(
                PartnershipOffer.fair_id == fair.id, PartnershipOffer.code == body.offer_code
            )
        ).scalar_one_or_none()
        if offer_id is None:
            raise field_error("offer_code", "invalid_reference")

    # Same rule as exhibitors: reuse the record only for the address already on file.
    sponsor = db.scalars(
        select(Sponsor).where(
            Sponsor.organization_id == fair.organization_id,
            Sponsor.email == body.email,
            Sponsor.deleted_at.is_(None),
        )
    ).first()
    if sponsor is None:
        sponsor = Sponsor(
            organization_id=fair.organization_id,
            company_name=body.company_name,
            contact_name=body.contact_name,
            email=body.email,
            phone=body.phone,
            address=body.address,
            is_institution=body.is_institution,
            consent_at=datetime.now(UTC),
        )
        db.add(sponsor)
        db.flush()

    sponsorship = Sponsorship(
        sponsor_id=sponsor.id,
        fair_id=fair.id,
        offer_id=offer_id,
        type=body.type,
        message=body.message,
        status=SponsorshipStatus.REQUESTED,
    )
    token = issue_link(sponsorship)
    db.add(sponsorship)
    db.commit()
    send_link(
        background,
        to=body.email,
        kind=LinkKind.SPONSORSHIP,
        locale=body.locale,
        fair=fair,
        token=token,
    )
    return Accepted()


def _sponsorship_view(db: Session, sponsorship: Sponsorship) -> PublicSponsorshipRead:
    fair = db.get_one(Fair, sponsorship.fair_id)
    sponsor = db.get_one(Sponsor, sponsorship.sponsor_id)
    offer = db.get(PartnershipOffer, sponsorship.offer_id) if sponsorship.offer_id else None
    return PublicSponsorshipRead(
        fair=fair_ref(fair),
        company_name=sponsor.company_name,
        contact_name=sponsor.contact_name,
        offer=PublicOffer.model_validate(offer) if offer else None,
        type=sponsorship.type,
        message=sponsorship.message,
        status=sponsorship.status,
        quote_amount=sponsorship.quote_amount,
        amount=sponsorship.amount,
        visual_status=sponsorship.visual_status,
        has_logo=sponsorship.logo_path is not None,
        has_visual=sponsorship.visual_path is not None,
        is_displayed=sponsorship.is_displayed,
        payment=PublicPayment.model_validate(payment_summary(db, sponsorship)),
    )


@router.get("/sponsorships/me")
def read_my_sponsorship(token: AccessToken, db: DbSession) -> PublicSponsorshipRead:
    return _sponsorship_view(db, by_token(db, Sponsorship, token))


@router.post("/sponsorships/me/accept")
def accept_my_quote(token: AccessToken, db: DbSession) -> PublicSponsorshipRead:
    sponsorship = by_token(db, Sponsorship, token)
    if sponsorship.status != SponsorshipStatus.QUOTED:
        raise conflict("no_quote_to_accept")
    sponsorship.status = SponsorshipStatus.ACCEPTED
    db.commit()
    return _sponsorship_view(db, sponsorship)


def _upload_artwork(db: Session, token: str, column: str, upload: UploadFile) -> Sponsorship:
    sponsorship = by_token(db, Sponsorship, token)
    if sponsorship.status == SponsorshipStatus.DECLINED:
        raise conflict("sponsorship_declined")
    # A new logo or visual must be validated again before it is shown to the public.
    sponsorship.is_displayed = False
    if column == "visual_path":
        sponsorship.visual_status = VisualStatus.NEW_RECEIVED
        swap_file(db, sponsorship, column, upload, Folder.SPONSOR_VISUALS, DOCUMENTS)
    else:
        swap_file(db, sponsorship, column, upload, Folder.SPONSOR_LOGOS, IMAGES)
    return sponsorship


@router.put("/sponsorships/me/logo")
def upload_my_logo(token: AccessToken, file: UploadFile, db: DbSession) -> PublicSponsorshipRead:
    return _sponsorship_view(db, _upload_artwork(db, token, "logo_path", file))


@router.put("/sponsorships/me/visual")
def upload_my_visual(token: AccessToken, file: UploadFile, db: DbSession) -> PublicSponsorshipRead:
    return _sponsorship_view(db, _upload_artwork(db, token, "visual_path", file))
