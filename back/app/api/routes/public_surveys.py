"""Anonymous visitor survey: no account, no name, no IP address, date without time."""

import uuid
from datetime import UTC, datetime
from decimal import Decimal

from fastapi import APIRouter, Response, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.api.deps import DbSession, SurveyGuard
from app.api.routes.public_fairs import fair_ref
from app.core.errors import field_error, not_found
from app.models import (
    Fair,
    Survey,
    SurveyAnswer,
    SurveyQuestion,
    SurveyResponse,
)
from app.models.enums import QuestionType, SurveyStatus
from app.schemas.public import (
    PublicSurvey,
    PublicSurveyOption,
    PublicSurveyQuestion,
    SurveyAnswerInput,
    SurveyResponseCreate,
)
from app.services.surveys import options_by_question

router = APIRouter(prefix="/public/surveys", tags=["public"])


def _open_survey(db: Session, slug: str) -> Survey:
    now = datetime.now(UTC)
    survey = db.scalars(
        select(Survey).where(
            Survey.public_slug == slug,
            Survey.status == SurveyStatus.OPEN,
            or_(Survey.opens_at.is_(None), Survey.opens_at <= now),
            or_(Survey.closes_at.is_(None), Survey.closes_at > now),
        )
    ).one_or_none()
    if survey is None:
        raise not_found()
    return survey


def _questions(db: Session, survey_id: uuid.UUID) -> list[SurveyQuestion]:
    return list(
        db.scalars(
            select(SurveyQuestion)
            .where(SurveyQuestion.survey_id == survey_id)
            .order_by(SurveyQuestion.position)
        )
    )


@router.get("/{slug}")
def read_survey(slug: str, db: DbSession) -> PublicSurvey:
    survey = _open_survey(db, slug)
    questions = _questions(db, survey.id)
    options = options_by_question(db, [question.id for question in questions])
    return PublicSurvey(
        public_slug=survey.public_slug,
        title=survey.title,
        fair=fair_ref(db.get_one(Fair, survey.fair_id)),
        questions=[
            PublicSurveyQuestion(
                id=question.id,
                position=question.position,
                type=question.type,
                label=question.label,
                help_text=question.help_text,
                required=question.required,
                options=[PublicSurveyOption.model_validate(o) for o in options[question.id]],
            )
            for question in questions
        ],
    )


def _answer_rows(
    question: SurveyQuestion, answer: SurveyAnswerInput, allowed_options: set[uuid.UUID]
) -> list[SurveyAnswer]:
    """Check one answer against its question type and turn it into stored rows."""
    field = f"answers.{question.id}"
    is_choice = question.type in (QuestionType.SINGLE_CHOICE, QuestionType.MULTIPLE_CHOICE)
    if is_choice:
        option_ids = list(dict.fromkeys(answer.option_ids))
        if not option_ids or not set(option_ids) <= allowed_options:
            raise field_error(field, "invalid_option")
        if question.type == QuestionType.SINGLE_CHOICE and len(option_ids) != 1:
            raise field_error(field, "single_choice_expected")
        return [SurveyAnswer(question_id=question.id, option_id=option) for option in option_ids]
    if answer.option_ids:
        raise field_error(field, "invalid_option")
    if question.type == QuestionType.SCALE_1_5:
        value = answer.value_number
        if (
            value is None
            or value != value.to_integral_value()
            or not Decimal(1) <= value <= Decimal(5)
        ):
            raise field_error(field, "scale_1_5_expected")
        return [SurveyAnswer(question_id=question.id, value_number=value)]
    if question.type == QuestionType.NUMBER:
        if answer.value_number is None:
            raise field_error(field, "number_expected")
        return [SurveyAnswer(question_id=question.id, value_number=answer.value_number)]
    text = (answer.value_text or "").strip()
    if not text:
        raise field_error(field, "text_expected")
    return [SurveyAnswer(question_id=question.id, value_text=text)]


@router.post(
    "/{slug}/responses", status_code=status.HTTP_204_NO_CONTENT, dependencies=[SurveyGuard]
)
def submit_response(slug: str, body: SurveyResponseCreate, db: DbSession) -> Response:
    if body.fax_number:
        return Response(status_code=status.HTTP_204_NO_CONTENT)
    survey = _open_survey(db, slug)
    if not body.answers:
        raise field_error("answers", "required")
    questions = {question.id: question for question in _questions(db, survey.id)}
    options = options_by_question(db, list(questions))

    answered: set[uuid.UUID] = set()
    rows: list[SurveyAnswer] = []
    for answer in body.answers:
        question = questions.get(answer.question_id)
        if question is None or answer.question_id in answered:
            raise field_error("answers", "invalid_question")
        answered.add(answer.question_id)
        allowed = {option.id for option in options[question.id]}
        rows.extend(_answer_rows(question, answer, allowed))
    missing = [q for q in questions.values() if q.required and q.id not in answered]
    if missing:
        raise field_error(f"answers.{missing[0].id}", "required")

    response = SurveyResponse(
        survey_id=survey.id,
        submitted_on=datetime.now(UTC).date(),
        locale=body.locale,
        channel=body.channel,
    )
    db.add(response)
    db.flush()
    for row in rows:
        row.response_id = response.id
    db.add_all(rows)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
