"""Aggregated survey answers. Below MIN_ANSWERS answers, no detail is given out.

Responses are anonymous, but a breakdown over a handful of answers could still single out
a visitor (the only person over 75 who came from Italy...). The rule is applied here, in
the API, so that no screen or export can bypass it.
"""

import uuid
from collections import defaultdict
from collections.abc import Iterable
from dataclasses import dataclass, field
from decimal import Decimal

from sqlalchemy import distinct, func, select
from sqlalchemy.orm import Session

from app.models import (
    Fair,
    Survey,
    SurveyAnswer,
    SurveyQuestion,
    SurveyQuestionOption,
    SurveyResponse,
)
from app.models.enums import QuestionType, StatKey
from app.schemas.survey import (
    EditionStatistic,
    OptionCount,
    QuestionResult,
    StatisticSeries,
    SurveyResults,
    SurveyStatistics,
)
from app.services.surveys import options_by_question

MIN_ANSWERS = 5

_SCALE_VALUES = tuple(str(value) for value in range(1, 6))
_CHOICE_TYPES = (QuestionType.SINGLE_CHOICE, QuestionType.MULTIPLE_CHOICE)
_NUMERIC_TYPES = (QuestionType.SCALE_1_5, QuestionType.NUMBER)


@dataclass
class _Tally:
    """Answers to one question, or to one standard question across a fair's surveys."""

    answer_count: int = 0
    average: Decimal | None = None
    # Option code (or scale value) -> number of answers.
    counts: dict[str, int] = field(default_factory=dict)
    texts: list[str] = field(default_factory=list)


def _round(value: Decimal | None) -> Decimal | None:
    return None if value is None else round(Decimal(value), 2)


def _option_counts(
    question_type: QuestionType,
    options: Iterable[tuple[str, dict[str, str]]],
    counts: dict[str, int],
) -> list[OptionCount]:
    if question_type == QuestionType.SCALE_1_5:
        return [
            OptionCount(code=value, label=None, count=counts.get(value, 0))
            for value in _SCALE_VALUES
        ]
    if question_type in _CHOICE_TYPES:
        return [
            OptionCount.model_validate({"code": code, "label": label, "count": counts.get(code, 0)})
            for code, label in options
        ]
    return []


def _answer_code(option_code: str | None, value: Decimal | None) -> str | None:
    """Key an answer is counted under: its option code, or the value given on a 1-5 scale."""
    if option_code is not None:
        return option_code
    return None if value is None else str(int(value))


def survey_results(db: Session, survey_id: uuid.UUID) -> SurveyResults:
    questions = db.scalars(
        select(SurveyQuestion)
        .where(SurveyQuestion.survey_id == survey_id)
        .order_by(SurveyQuestion.position)
    ).all()
    question_ids = [question.id for question in questions]
    options = options_by_question(db, question_ids)
    code_of = {option.id: option.code for group in options.values() for option in group}

    tallies: dict[uuid.UUID, _Tally] = defaultdict(_Tally)
    for question_id, answer_count, average in db.execute(
        select(
            SurveyAnswer.question_id,
            func.count(distinct(SurveyAnswer.response_id)),
            func.avg(SurveyAnswer.value_number),
        )
        .where(SurveyAnswer.question_id.in_(question_ids))
        .group_by(SurveyAnswer.question_id)
    ):
        tallies[question_id].answer_count = answer_count
        tallies[question_id].average = _round(average)
    for question_id, option_id, value, count in db.execute(
        select(
            SurveyAnswer.question_id,
            SurveyAnswer.option_id,
            SurveyAnswer.value_number,
            func.count(),
        )
        .where(SurveyAnswer.question_id.in_(question_ids), SurveyAnswer.value_text.is_(None))
        .group_by(SurveyAnswer.question_id, SurveyAnswer.option_id, SurveyAnswer.value_number)
    ):
        code = _answer_code(code_of.get(option_id) if option_id is not None else None, value)
        if code is not None:
            tallies[question_id].counts[code] = count
    for question_id, text in db.execute(
        select(SurveyAnswer.question_id, SurveyAnswer.value_text)
        .where(SurveyAnswer.question_id.in_(question_ids), SurveyAnswer.value_text.is_not(None))
        # Alphabetical order hides the order in which visitors answered.
        .order_by(SurveyAnswer.value_text)
    ):
        if text is not None:
            tallies[question_id].texts.append(text)

    response_count = db.scalar(
        select(func.count())
        .select_from(SurveyResponse)
        .where(SurveyResponse.survey_id == survey_id)
    )
    return SurveyResults(
        survey_id=survey_id,
        response_count=response_count or 0,
        min_answers=MIN_ANSWERS,
        questions=[
            _question_result(question, options[question.id], tallies[question.id])
            for question in questions
        ],
    )


def _question_result(
    question: SurveyQuestion, options: list[SurveyQuestionOption], tally: _Tally
) -> QuestionResult:
    suppressed = tally.answer_count < MIN_ANSWERS
    return QuestionResult.model_validate(
        {
            "question_id": question.id,
            "position": question.position,
            "type": question.type,
            "label": question.label,
            "stat_key": question.stat_key,
            "answer_count": tally.answer_count,
            "suppressed": suppressed,
            "options": []
            if suppressed
            else _option_counts(
                question.type, ((option.code, option.label) for option in options), tally.counts
            ),
            "average": tally.average
            if not suppressed and question.type in _NUMERIC_TYPES
            else None,
            "texts": [] if suppressed else tally.texts,
        }
    )


def organization_statistics(db: Session, organization_id: uuid.UUID) -> SurveyStatistics:
    """Standard questions (stat_key) of every fair of the organization, edition by edition."""
    fairs = db.scalars(
        select(Fair).where(Fair.organization_id == organization_id).order_by(Fair.start_date)
    ).all()
    fair_ids = [fair.id for fair in fairs]

    # Newest questions first, so their wording and option order win.
    questions = db.scalars(
        select(SurveyQuestion)
        .join(Survey, Survey.id == SurveyQuestion.survey_id)
        .join(Fair, Fair.id == Survey.fair_id)
        .where(Survey.fair_id.in_(fair_ids), SurveyQuestion.stat_key.is_not(None))
        .order_by(Fair.start_date.desc(), SurveyQuestion.position)
    ).all()
    question_meta: dict[StatKey, SurveyQuestion] = {}
    stat_key_of: dict[uuid.UUID, StatKey] = {}
    for question in questions:
        if question.stat_key is not None:
            question_meta.setdefault(question.stat_key, question)
            stat_key_of[question.id] = question.stat_key
    options = options_by_question(db, list(stat_key_of))
    option_labels: dict[StatKey, dict[str, dict[str, str]]] = defaultdict(dict)
    for question_id, stat_key in stat_key_of.items():
        for option in options[question_id]:
            option_labels[stat_key].setdefault(option.code, option.label)

    keyed = (
        select(Survey.fair_id, SurveyQuestion.stat_key)
        .select_from(SurveyAnswer)
        .join(SurveyQuestion, SurveyQuestion.id == SurveyAnswer.question_id)
        .join(Survey, Survey.id == SurveyQuestion.survey_id)
        .where(Survey.fair_id.in_(fair_ids), SurveyQuestion.stat_key.is_not(None))
    )
    tallies: dict[tuple[uuid.UUID, StatKey], _Tally] = defaultdict(_Tally)
    for fair_id, stat_key, answer_count, average in db.execute(
        keyed.add_columns(
            func.count(distinct(SurveyAnswer.response_id)), func.avg(SurveyAnswer.value_number)
        ).group_by(Survey.fair_id, SurveyQuestion.stat_key)
    ):
        tallies[fair_id, stat_key].answer_count = answer_count
        tallies[fair_id, stat_key].average = _round(average)
    for fair_id, stat_key, code, value, count in db.execute(
        keyed.add_columns(SurveyQuestionOption.code, SurveyAnswer.value_number, func.count())
        .outerjoin(SurveyQuestionOption, SurveyQuestionOption.id == SurveyAnswer.option_id)
        .where(SurveyAnswer.value_text.is_(None))
        .group_by(
            Survey.fair_id,
            SurveyQuestion.stat_key,
            SurveyQuestionOption.code,
            SurveyAnswer.value_number,
        )
    ):
        answer_code = _answer_code(code, value)
        if answer_code is not None:
            tallies[fair_id, stat_key].counts[answer_code] = count

    series = [
        StatisticSeries.model_validate(
            {
                "stat_key": stat_key,
                "type": meta.type,
                "label": meta.label,
                "editions": [
                    _edition(fair, meta.type, option_labels[stat_key], tallies[fair.id, stat_key])
                    for fair in fairs
                    if (fair.id, stat_key) in tallies
                ],
            }
        )
        for stat_key in StatKey
        if (meta := question_meta.get(stat_key)) is not None
    ]
    return SurveyStatistics(min_answers=MIN_ANSWERS, series=series)


def _edition(
    fair: Fair, question_type: QuestionType, labels: dict[str, dict[str, str]], tally: _Tally
) -> EditionStatistic:
    suppressed = tally.answer_count < MIN_ANSWERS
    return EditionStatistic.model_validate(
        {
            "fair_id": fair.id,
            "fair_name": fair.name,
            "edition": fair.edition,
            "start_date": fair.start_date,
            "answer_count": tally.answer_count,
            "suppressed": suppressed,
            "options": []
            if suppressed
            else _option_counts(question_type, labels.items(), tally.counts),
            "average": tally.average
            if not suppressed and question_type in _NUMERIC_TYPES
            else None,
        }
    )
