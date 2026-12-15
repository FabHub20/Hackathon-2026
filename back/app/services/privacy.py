"""GDPR: anonymization on deletion and retention purges."""

import secrets
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta

from sqlalchemy import delete, select, update
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import hash_password
from app.models import Exhibitor, Sponsor, SurveyAnswer, SurveyResponse, User, VisitorBooking


def anonymize_exhibitor(exhibitor: Exhibitor) -> None:
    """Keep the company name and activity for the fair history; erase who and how to reach."""
    exhibitor.deleted_at = datetime.now(UTC)
    exhibitor.contact_name = None
    exhibitor.email = None
    exhibitor.phone = None
    # A sole trader's SIRET identifies a person.
    exhibitor.legal_id = None
    exhibitor.legal_id_valid = False
    exhibitor.address = None
    exhibitor.postal_code = None
    exhibitor.website = None


def anonymize_sponsor(sponsor: Sponsor) -> None:
    sponsor.deleted_at = datetime.now(UTC)
    sponsor.contact_name = None
    sponsor.email = None
    sponsor.phone = None
    sponsor.address = None


def anonymize_user(user: User) -> None:
    user.deleted_at = datetime.now(UTC)
    # E-mail is unique and required: replaced by an undeliverable placeholder.
    user.email = f"deleted-{user.id.hex}@invalid.invalid"
    user.full_name = "-"
    user.phone = None
    user.password_hash = hash_password(secrets.token_urlsafe(32))


@dataclass(frozen=True)
class PurgeReport:
    bookings_anonymized: int
    survey_texts_erased: int


def purge_expired_personal_data(db: Session, today: date | None = None) -> PurgeReport:
    today = today or datetime.now(UTC).date()
    bookings = db.scalars(
        update(VisitorBooking)
        .where(
            VisitorBooking.anonymize_after < today,
            (VisitorBooking.full_name.is_not(None)) | (VisitorBooking.email.is_not(None)),
        )
        .values(full_name=None, email=None)
        .returning(VisitorBooking.id)
    ).all()

    cutoff = today - timedelta(days=get_settings().survey_text_retention_days)
    old_responses = select(SurveyResponse.id).where(SurveyResponse.submitted_on < cutoff)
    # Answers holding only free text are removed; the others just lose their text.
    texts_only = db.scalars(
        delete(SurveyAnswer)
        .where(
            SurveyAnswer.response_id.in_(old_responses),
            SurveyAnswer.value_text.is_not(None),
            SurveyAnswer.option_id.is_(None),
            SurveyAnswer.value_number.is_(None),
        )
        .returning(SurveyAnswer.id)
    ).all()
    texts_cleared = db.scalars(
        update(SurveyAnswer)
        .where(SurveyAnswer.response_id.in_(old_responses), SurveyAnswer.value_text.is_not(None))
        .values(value_text=None)
        .returning(SurveyAnswer.id)
    ).all()
    db.commit()
    return PurgeReport(
        bookings_anonymized=len(bookings), survey_texts_erased=len(texts_only) + len(texts_cleared)
    )
