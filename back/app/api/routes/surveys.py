"""Survey results for organizers, and the public link to print as a QR code."""

import uuid

import segno
from fastapi import APIRouter

from app.api.deps import CurrentUser, DbSession
from app.api.scope import authorized_scope
from app.core.config import get_settings
from app.models import Organization, Survey
from app.models.enums import Locale, SurveyChannel
from app.schemas.survey import SurveyPublicLink, SurveyResults, SurveyStatistics
from app.services.survey_results import organization_statistics, survey_results

router = APIRouter(tags=["surveys"])


@router.get("/surveys/{survey_id}/results")
def read_survey_results(survey_id: uuid.UUID, user: CurrentUser, db: DbSession) -> SurveyResults:
    authorized_scope(db, user, Survey, survey_id)
    return survey_results(db, survey_id)


@router.get("/organizations/{organization_id}/survey-statistics")
def read_survey_statistics(
    organization_id: uuid.UUID, user: CurrentUser, db: DbSession
) -> SurveyStatistics:
    """Standard questions compared across the organization's fairs and editions."""
    authorized_scope(db, user, Organization, organization_id)
    return organization_statistics(db, organization_id)


@router.get("/surveys/{survey_id}/public-link")
def read_survey_public_link(
    survey_id: uuid.UUID,
    user: CurrentUser,
    db: DbSession,
    locale: Locale = Locale.FR,
    channel: SurveyChannel = SurveyChannel.QR_CODE,
) -> SurveyPublicLink:
    """Address of the public survey; the channel is counted with each answer."""
    authorized_scope(db, user, Survey, survey_id)
    survey = db.get_one(Survey, survey_id)
    url = (
        f"{get_settings().public_app_url}/{locale.value}/surveys/{survey.public_slug}"
        f"?channel={channel.value}"
    )
    # High error correction: printed codes get folded, stained and photographed at an angle.
    qr_code = segno.make(url, error="h")
    return SurveyPublicLink(
        url=url, qr_code_svg=qr_code.svg_data_uri(scale=8, border=4, dark="#000000")
    )
