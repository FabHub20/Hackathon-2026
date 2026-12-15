import uuid
from collections import defaultdict

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import SurveyQuestion, SurveyQuestionOption


def copy_template_questions(db: Session, survey_id: uuid.UUID, template_id: uuid.UUID) -> None:
    """Copy a template's questions and options into a survey, keeping stat keys comparable."""
    questions = db.scalars(
        select(SurveyQuestion).where(SurveyQuestion.template_id == template_id)
    ).all()
    for question in questions:
        copy = SurveyQuestion(
            survey_id=survey_id,
            position=question.position,
            type=question.type,
            label=question.label,
            help_text=question.help_text,
            required=question.required,
            stat_key=question.stat_key,
        )
        db.add(copy)
        db.flush()
        options = db.scalars(
            select(SurveyQuestionOption).where(SurveyQuestionOption.question_id == question.id)
        ).all()
        db.add_all(
            SurveyQuestionOption(
                question_id=copy.id, position=option.position, code=option.code, label=option.label
            )
            for option in options
        )


def options_by_question(
    db: Session, question_ids: list[uuid.UUID]
) -> dict[uuid.UUID, list[SurveyQuestionOption]]:
    """Options of the given questions, in display order."""
    options: dict[uuid.UUID, list[SurveyQuestionOption]] = defaultdict(list)
    for option in db.scalars(
        select(SurveyQuestionOption)
        .where(SurveyQuestionOption.question_id.in_(question_ids))
        .order_by(SurveyQuestionOption.position)
    ):
        options[option.question_id].append(option)
    return options
