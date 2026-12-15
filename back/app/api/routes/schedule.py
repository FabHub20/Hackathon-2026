"""Volunteer schedule of a fair: coverage, conflicts, candidates and suggested shifts."""

import uuid

from fastapi import APIRouter, status

from app.api.deps import CurrentUser, DbSession
from app.api.scope import authorized_scope
from app.models import Fair, Shift
from app.schemas.planning import (
    ScheduleRead,
    ShiftCandidate,
    ShiftSuggestionsApplied,
    ShiftSuggestionsApply,
    ShiftSuggestionsRead,
)
from app.schemas.volunteer import ShiftRead
from app.services.schedule import build_schedule, rank_candidates
from app.services.shift_suggestions import apply_suggestions, suggest_shifts

router = APIRouter(tags=["volunteers"])


@router.get("/fairs/{fair_id}/schedule")
def read_schedule(fair_id: uuid.UUID, user: CurrentUser, db: DbSession) -> ScheduleRead:
    """Every shift with its people, the missing headcount or skill, and double bookings."""
    authorized_scope(db, user, Fair, fair_id)
    return build_schedule(db, db.get_one(Fair, fair_id))


@router.get("/shifts/{shift_id}/candidates")
def list_shift_candidates(
    shift_id: uuid.UUID, user: CurrentUser, db: DbSession
) -> list[ShiftCandidate]:
    """Members ranked for the shift: skill, availability, no overlap, fewest hours first."""
    authorized_scope(db, user, Shift, shift_id)
    shift = db.get_one(Shift, shift_id)
    return rank_candidates(db, db.get_one(Fair, shift.fair_id), shift)


@router.get("/fairs/{fair_id}/shift-suggestions")
def list_shift_suggestions(
    fair_id: uuid.UUID, user: CurrentUser, db: DbSession
) -> ShiftSuggestionsRead:
    """Shifts suggested from the zones, the programme and the expected attendance."""
    authorized_scope(db, user, Fair, fair_id)
    return suggest_shifts(db, db.get_one(Fair, fair_id))


@router.post("/fairs/{fair_id}/shift-suggestions", status_code=status.HTTP_201_CREATED)
def create_suggested_shifts(
    fair_id: uuid.UUID, body: ShiftSuggestionsApply, user: CurrentUser, db: DbSession
) -> ShiftSuggestionsApplied:
    authorized_scope(db, user, Fair, fair_id)
    created, skipped = apply_suggestions(db, db.get_one(Fair, fair_id), body.keys)
    db.commit()
    return ShiftSuggestionsApplied(
        created=[ShiftRead.model_validate(shift) for shift in created], skipped=skipped
    )
