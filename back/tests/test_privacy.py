from collections.abc import Callable
from datetime import date, timedelta
from decimal import Decimal

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import (
    Exhibitor,
    Fair,
    Organization,
    Survey,
    SurveyAnswer,
    SurveyQuestion,
    SurveyResponse,
    User,
    VisitorBooking,
)
from app.models.enums import QuestionType, SurveyChannel
from app.services.privacy import purge_expired_personal_data
from tests.support import auth_header


def _booking(db: Session, fair: Fair, anonymize_after: date) -> VisitorBooking:
    booking = VisitorBooking(
        fair_id=fair.id,
        full_name="Visitor",
        email="visitor@example.com",
        quantity=1,
        amount=Decimal(3),
        anonymize_after=anonymize_after,
    )
    db.add(booking)
    db.commit()
    return booking


def _answers(db: Session, fair: Fair, submitted_on: date) -> list[SurveyAnswer]:
    survey = Survey(fair_id=fair.id, title={"fr": "Avis"}, public_slug=f"s-{submitted_on}")
    db.add(survey)
    db.flush()
    question = SurveyQuestion(
        survey_id=survey.id, position=0, type=QuestionType.SHORT_TEXT, label={"fr": "?"}
    )
    response = SurveyResponse(
        survey_id=survey.id, submitted_on=submitted_on, channel=SurveyChannel.LINK
    )
    db.add_all([question, response])
    db.flush()
    answers = [
        SurveyAnswer(response_id=response.id, question_id=question.id, value_text="Jean, 0612"),
        SurveyAnswer(
            response_id=response.id,
            question_id=question.id,
            value_number=Decimal(4),
            value_text="note",
        ),
    ]
    db.add_all(answers)
    db.commit()
    return answers


def test_purge_applies_retention_periods_only_once_expired(
    db: Session,
    make_organization: Callable[[str], Organization],
    make_fair: Callable[..., Fair],
) -> None:
    fair = make_fair(make_organization("a-leva"), "festa")
    today = date(2030, 1, 1)
    expired = _booking(db, fair, today - timedelta(days=1))
    kept = _booking(db, fair, today)
    old_text, old_number = _answers(db, fair, today - timedelta(days=731))
    recent_text, _ = _answers(db, fair, today - timedelta(days=10))

    report = purge_expired_personal_data(db, today=today)

    db.expire_all()
    assert (expired.full_name, expired.email) == (None, None)
    assert kept.email == "visitor@example.com"
    remaining = set(db.scalars(select(SurveyAnswer.id)))
    assert old_text.id not in remaining
    assert old_number.value_text is None
    assert old_number.value_number == Decimal(4)
    assert recent_text.value_text == "Jean, 0612"
    assert report.bookings_anonymized == 1
    assert report.survey_texts_erased == 2


def test_erasing_an_exhibitor_keeps_history_but_not_contact_details(
    client: TestClient, db: Session, make_user: Callable[..., User]
) -> None:
    exhibitor = Exhibitor(
        company_name="Scierie",
        contact_name="Contact",
        email="scierie@example.com",
        legal_id="73282932000074",
    )
    db.add(exhibitor)
    db.commit()

    response = client.delete(
        f"/api/v1/exhibitors/{exhibitor.id}", headers=auth_header(make_user(admin=True))
    )

    db.refresh(exhibitor)
    assert response.status_code == 204
    assert exhibitor.company_name == "Scierie"
    assert (exhibitor.contact_name, exhibitor.email, exhibitor.legal_id) == (None, None, None)
    assert exhibitor.deleted_at is not None


def test_deleting_a_user_anonymizes_the_account(
    client: TestClient, db: Session, make_user: Callable[..., User]
) -> None:
    user = make_user()
    email = user.email

    response = client.delete(f"/api/v1/users/{user.id}", headers=auth_header(make_user(admin=True)))

    db.refresh(user)
    assert response.status_code == 204
    assert user.email != email
    assert user.full_name == "-"
    assert user.deleted_at is not None
