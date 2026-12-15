import uuid
from functools import lru_cache
from typing import Annotated

import jwt
from fastapi import Depends, Header, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.errors import forbidden
from app.core.security import decode_access_token
from app.db.session import get_db
from app.models import User
from app.services.rate_limit import RateLimiter

DbSession = Annotated[Session, Depends(get_db)]

bearer_scheme = HTTPBearer(auto_error=False)


def _unauthorized() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="not_authenticated",
        headers={"WWW-Authenticate": "Bearer"},
    )


def get_current_subject(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
) -> str:
    if credentials is None:
        raise _unauthorized()
    try:
        return decode_access_token(credentials.credentials)
    except jwt.InvalidTokenError as exc:
        raise _unauthorized() from exc


CurrentSubject = Annotated[str, Depends(get_current_subject)]


def get_current_user(subject: CurrentSubject, db: DbSession) -> User:
    try:
        user_id = uuid.UUID(subject)
    except ValueError as exc:
        raise _unauthorized() from exc
    user = db.get(User, user_id)
    # A deleted or deactivated account loses access immediately, even with an unexpired token.
    if user is None or user.deleted_at is not None or user.deactivated_at is not None:
        raise _unauthorized()
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]


def get_admin_user(user: CurrentUser) -> User:
    if not user.is_platform_admin:
        raise forbidden()
    return user


AdminUser = Annotated[User, Depends(get_admin_user)]


# Token of a personal link (exhibitor, partner, visitor), sent in a header, never in the URL.
AccessToken = Annotated[str, Header(alias="X-Access-Token", min_length=20, max_length=200)]


@lru_cache
def get_public_form_limiter() -> RateLimiter:
    """One limiter per process, shared by the public forms."""
    return RateLimiter(get_settings().public_form_rate_limit, window_seconds=3600)


@lru_cache
def get_survey_limiter() -> RateLimiter:
    return RateLimiter(get_settings().survey_rate_limit, window_seconds=3600)


def _enforce(request: Request, limiter: RateLimiter) -> None:
    client = request.client.host if request.client else "unknown"
    if not limiter.allow(client):
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, detail="too_many_requests")


def limit_public_form(
    request: Request, limiter: Annotated[RateLimiter, Depends(get_public_form_limiter)]
) -> None:
    _enforce(request, limiter)


def limit_survey(
    request: Request, limiter: Annotated[RateLimiter, Depends(get_survey_limiter)]
) -> None:
    _enforce(request, limiter)


PublicFormGuard = Depends(limit_public_form)
SurveyGuard = Depends(limit_survey)
