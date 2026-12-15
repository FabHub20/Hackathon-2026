import uuid
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import CheckConstraint, ForeignKey, Numeric, String, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import AnonymousEntity, Entity, enum_column, flag
from app.models.enums import Locale, QuestionType, StatKey, SurveyChannel, SurveyStatus

ANSWER_TEXT_MAX_LENGTH = 300


class SurveyTemplate(Entity):
    """Reused from one edition to the next so that years can be compared."""

    __tablename__ = "survey_templates"

    organization_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("organizations.id", ondelete="CASCADE"), index=True
    )
    name: Mapped[str] = mapped_column(String(200))
    description: Mapped[str | None] = mapped_column(Text)


class Survey(Entity):
    __tablename__ = "surveys"

    fair_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("fairs.id", ondelete="CASCADE"), index=True
    )
    template_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("survey_templates.id", ondelete="SET NULL")
    )
    title: Mapped[dict[str, str]] = mapped_column(JSONB)
    # Public link and QR code.
    public_slug: Mapped[str] = mapped_column(String(120), unique=True)
    status: Mapped[SurveyStatus] = enum_column(SurveyStatus, "status", default=SurveyStatus.DRAFT)
    opens_at: Mapped[datetime | None]
    closes_at: Mapped[datetime | None]

    __table_args__ = (
        CheckConstraint(
            "opens_at IS NULL OR closes_at IS NULL OR closes_at > opens_at", name="times_ordered"
        ),
    )


class SurveyQuestion(Entity):
    """Belongs either to a survey or to a template, never both."""

    __tablename__ = "survey_questions"

    survey_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("surveys.id", ondelete="CASCADE"), index=True
    )
    template_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("survey_templates.id", ondelete="CASCADE"), index=True
    )
    position: Mapped[int]
    type: Mapped[QuestionType] = enum_column(QuestionType, "type")
    label: Mapped[dict[str, str]] = mapped_column(JSONB)
    help_text: Mapped[dict[str, str] | None] = mapped_column(JSONB)
    required: Mapped[bool] = flag(default=False)
    # Standard question identifier, comparable across editions and organizations.
    stat_key: Mapped[StatKey | None] = enum_column(StatKey, "stat_key")

    __table_args__ = (
        CheckConstraint("(survey_id IS NULL) <> (template_id IS NULL)", name="single_owner"),
        CheckConstraint("position >= 0", name="position_positive"),
    )


class SurveyQuestionOption(Entity):
    __tablename__ = "survey_question_options"

    question_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("survey_questions.id", ondelete="CASCADE")
    )
    position: Mapped[int]
    code: Mapped[str] = mapped_column(String(50))
    label: Mapped[dict[str, str]] = mapped_column(JSONB)

    __table_args__ = (
        UniqueConstraint("question_id", "code"),
        CheckConstraint("position >= 0", name="position_positive"),
    )


class SurveyResponse(AnonymousEntity):
    """Anonymous: no account, no name, no IP address, and a date without time."""

    __tablename__ = "survey_responses"

    survey_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("surveys.id", ondelete="CASCADE"), index=True
    )
    submitted_on: Mapped[date]
    locale: Mapped[Locale] = enum_column(Locale, "locale", default=Locale.FR)
    channel: Mapped[SurveyChannel] = enum_column(SurveyChannel, "channel")


class SurveyAnswer(AnonymousEntity):
    __tablename__ = "survey_answers"

    response_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("survey_responses.id", ondelete="CASCADE"), index=True
    )
    question_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("survey_questions.id", ondelete="CASCADE"), index=True
    )
    option_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("survey_question_options.id", ondelete="CASCADE")
    )
    value_number: Mapped[Decimal | None] = mapped_column(Numeric(10, 2))
    # Free text may hold personal data despite the instructions: purged after two years.
    value_text: Mapped[str | None] = mapped_column(String(ANSWER_TEXT_MAX_LENGTH))

    __table_args__ = (
        CheckConstraint(
            "option_id IS NOT NULL OR value_number IS NOT NULL OR value_text IS NOT NULL",
            name="has_value",
        ),
    )
