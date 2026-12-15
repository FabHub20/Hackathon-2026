"""Writing assistant for organizers: drafts that the organizer always reviews before use."""

import uuid
from functools import lru_cache
from typing import Annotated
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, StringConstraints
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import CurrentUser, DbSession
from app.api.scope import authorized_scope
from app.core.config import get_settings
from app.models import Fair, ProgramEvent, Site
from app.models.enums import Locale
from app.schemas.common import InputModel
from app.services.assistant import (
    AssistantError,
    AssistantRequest,
    AssistantTask,
    ChatModel,
    build_messages,
    get_chat_model,
)
from app.services.emails import localized
from app.services.rate_limit import RateLimiter

router = APIRouter(tags=["assistant"])

# Fairs take place in Corsica and Italy, both on Central European Time.
_FAIR_TIME_ZONE = ZoneInfo("Europe/Paris")
# Enough to describe a busy weekend without sending the whole programme.
_PROGRAM_EVENTS = 30

OptionalModel = Annotated[ChatModel | None, Depends(get_chat_model)]


@lru_cache
def get_assistant_limiter() -> RateLimiter:
    return RateLimiter(get_settings().ai_rate_limit, window_seconds=3600)


class AssistantStatus(BaseModel):
    enabled: bool


class AssistantPrompt(InputModel):
    task: AssistantTask
    instructions: Annotated[str, StringConstraints(max_length=2000)] = ""
    locale: Locale = Locale.FR


class AssistantDraft(BaseModel):
    text: str


def fair_context(db: Session, fair: Fair, locale: Locale) -> list[str]:
    """Public facts only: what visitors can already read on the fair page."""
    facts = [
        f"Nom : {localized(fair.name, locale)}",
        f"Dates : du {fair.start_date:%d/%m/%Y} au {fair.end_date:%d/%m/%Y}",
    ]
    if fair.edition:
        facts.append(f"Édition : {fair.edition}")
    if fair.description:
        facts.append(f"Description : {localized(fair.description, locale)}")
    if fair.expected_attendance:
        facts.append(f"Visiteurs attendus : {fair.expected_attendance}")
    for site in db.scalars(select(Site).where(Site.fair_id == fair.id).order_by(Site.name)):
        facts.append(f"Lieu : {site.name}" + (f", {site.address}" if site.address else ""))
    events = db.scalars(
        select(ProgramEvent)
        .where(ProgramEvent.fair_id == fair.id, ProgramEvent.is_public.is_(True))
        .order_by(ProgramEvent.starts_at)
        .limit(_PROGRAM_EVENTS)
    )
    for event in events:
        starts_at = event.starts_at.astimezone(_FAIR_TIME_ZONE)
        facts.append(f"Programme : {starts_at:%d/%m %H:%M} {localized(event.title, locale)}")
    return facts


@router.get("/assistant")
def assistant_status(_: CurrentUser, model: OptionalModel) -> AssistantStatus:
    return AssistantStatus(enabled=model is not None)


@router.post("/fairs/{fair_id}/assistant")
def draft_text(
    fair_id: uuid.UUID,
    body: AssistantPrompt,
    user: CurrentUser,
    db: DbSession,
    model: OptionalModel,
    limiter: Annotated[RateLimiter, Depends(get_assistant_limiter)],
) -> AssistantDraft:
    authorized_scope(db, user, Fair, fair_id)
    if model is None:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, detail="assistant_unavailable")
    if not limiter.allow(str(user.id)):
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, detail="too_many_requests")
    request = AssistantRequest(
        task=body.task,
        locale=body.locale,
        instructions=body.instructions,
        context=fair_context(db, db.get_one(Fair, fair_id), body.locale),
    )
    try:
        text = model.complete(build_messages(request))
    except AssistantError as exc:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, detail="assistant_error") from exc
    return AssistantDraft(text=text.strip())
