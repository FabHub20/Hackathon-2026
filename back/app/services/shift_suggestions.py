"""Suggest volunteer shifts from a fair's zones, programme and expected attendance.

The organizer reviews the suggestions and creates the ones they keep; nothing is stored here.

Assumptions, to adjust with the association:
- the fair is open from 9:00 to 19:00 each day, staffed in two blocks (9-14 and 14-19);
- set-up runs the afternoon before the first day and tear-down the evening of the last day;
- without an expected attendance, 1,000 visitors a day are assumed;
- headcounts grow with the daily visitors, one more person per `visitors_per_extra` visitors.
"""

import math
import uuid
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Fair, Shift, Skill, Stand, Zone
from app.models.enums import Locale, ProgramCategory, ZoneType
from app.schemas.planning import ShiftSuggestion, ShiftSuggestionsRead
from app.services.schedule import load_places

# Corsica and Italy share Central European Time.
FAIR_TIME_ZONE = ZoneInfo("Europe/Paris")
DEFAULT_DAILY_VISITORS = 1000
OPENING_BLOCKS: tuple[tuple[time, time], ...] = ((time(9), time(14)), (time(14), time(19)))
SETUP_HOURS = (time(14), time(19))
TEARDOWN_HOURS = (time(19), time(22))
# Volunteers arrive before an event starts and stay to tidy up.
EVENT_MARGIN = timedelta(minutes=30)
MAX_HEADCOUNT = 20
STANDS_PER_SETUP_VOLUNTEER = 10

_SETUP_TITLE = {Locale.FR: "Montage", Locale.IT: "Allestimento"}
_TEARDOWN_TITLE = {Locale.FR: "Démontage", Locale.IT: "Smontaggio"}


@dataclass(frozen=True)
class Staffing:
    base: int
    # One more volunteer per this many daily visitors; None for a fixed team.
    visitors_per_extra: int | None
    skill_code: str | None

    def headcount(self, daily_visitors: int) -> int:
        extra = daily_visitors // self.visitors_per_extra if self.visitors_per_extra else 0
        return min(MAX_HEADCOUNT, self.base + extra)


# Zones staffed during opening hours. Stands and the stage are covered by exhibitors and events.
ZONE_STAFFING: dict[ZoneType, Staffing] = {
    ZoneType.RECEPTION: Staffing(2, 500, "reception"),
    ZoneType.BAR: Staffing(2, 400, "bar"),
    ZoneType.KITCHEN: Staffing(2, 500, "kitchen"),
    ZoneType.PARKING: Staffing(1, 500, "parking"),
    ZoneType.SECURITY: Staffing(1, 750, "security"),
    ZoneType.FIRST_AID: Staffing(2, None, "first_aid"),
    ZoneType.KIDS: Staffing(1, 1000, None),
    ZoneType.TOILETS: Staffing(1, 2000, None),
}

EVENT_STAFFING: dict[ProgramCategory, Staffing] = {
    ProgramCategory.CONCERT: Staffing(2, 1000, "security"),
    ProgramCategory.DEMO: Staffing(1, None, None),
    ProgramCategory.KIDS: Staffing(2, 1000, None),
    ProgramCategory.MEAL: Staffing(3, 300, "kitchen"),
    ProgramCategory.CEREMONY: Staffing(2, None, "reception"),
    ProgramCategory.OTHER: Staffing(1, None, None),
}

# A parking volunteer per 150 spots, a kids' volunteer per 15 children of capacity.
PARKING_SPOTS_PER_VOLUNTEER = 150
KIDS_PER_VOLUNTEER = 15


def _local(day: date, at: time) -> datetime:
    return datetime.combine(day, at, tzinfo=FAIR_TIME_ZONE)


def fair_days(fair: Fair) -> list[date]:
    return [
        fair.start_date + timedelta(days=offset)
        for offset in range((fair.end_date - fair.start_date).days + 1)
    ]


def daily_visitors(fair: Fair) -> tuple[int, bool]:
    """Expected visitors per day, and whether the default was assumed."""
    if not fair.expected_attendance:
        return DEFAULT_DAILY_VISITORS, True
    return max(1, math.ceil(fair.expected_attendance / len(fair_days(fair)))), False


def _zone_headcount(zone: Zone, staffing: Staffing, visitors: int) -> int:
    count = staffing.headcount(visitors)
    if zone.type == ZoneType.PARKING and zone.parking_spots:
        count = max(count, math.ceil(zone.parking_spots / PARKING_SPOTS_PER_VOLUNTEER))
    if zone.type == ZoneType.KIDS and zone.capacity:
        count = max(count, math.ceil(zone.capacity / KIDS_PER_VOLUNTEER))
    return min(MAX_HEADCOUNT, count)


class _Builder:
    def __init__(self, db: Session, fair: Fair) -> None:
        self.fair = fair
        self.visitors, self.assumed = daily_visitors(fair)
        self.skills = {
            skill.code: skill.id
            for skill in db.scalars(
                select(Skill).where(Skill.organization_id == fair.organization_id)
            )
        }
        self.places = load_places(db, fair.id)
        self.existing = {
            (shift.zone_id, shift.program_event_id, shift.starts_at, shift.ends_at)
            for shift in db.scalars(select(Shift).where(Shift.fair_id == fair.id))
        }
        zone_ids = list(self.places.zones)
        self.stand_count = (
            db.scalar(select(func.count(Stand.id)).where(Stand.zone_id.in_(zone_ids)))
            if zone_ids
            else 0
        ) or 0
        self.suggestions: list[ShiftSuggestion] = []

    def _skill(self, code: str | None) -> uuid.UUID | None:
        return self.skills.get(code) if code else None

    def _add(self, suggestion: ShiftSuggestion) -> None:
        signature = (
            suggestion.zone_id,
            suggestion.program_event_id,
            suggestion.starts_at,
            suggestion.ends_at,
        )
        if signature not in self.existing:
            self.suggestions.append(suggestion)

    def zones(self) -> None:
        zones = sorted(self.places.zones.values(), key=lambda zone: (zone.type, str(zone.id)))
        for day in fair_days(self.fair):
            for zone in zones:
                staffing = ZONE_STAFFING.get(zone.type)
                if staffing is None:
                    continue
                for opens, closes in OPENING_BLOCKS:
                    starts_at = _local(day, opens)
                    self._add(
                        ShiftSuggestion(
                            key=f"zone:{zone.id}:{starts_at.isoformat()}",
                            kind="zone",
                            zone_id=zone.id,
                            zone_name=zone.name,
                            program_event_id=None,
                            title=zone.name,
                            starts_at=starts_at,
                            ends_at=_local(day, closes),
                            required_count=_zone_headcount(zone, staffing, self.visitors),
                            required_skill_id=self._skill(staffing.skill_code),
                        )
                    )

    def events(self) -> None:
        for event in sorted(self.places.events.values(), key=lambda e: (e.starts_at, str(e.id))):
            staffing = EVENT_STAFFING[event.category]
            zone = self.places.zones.get(event.zone_id) if event.zone_id else None
            self._add(
                ShiftSuggestion(
                    key=f"event:{event.id}",
                    kind="event",
                    zone_id=event.zone_id,
                    zone_name=zone.name if zone else None,
                    program_event_id=event.id,
                    title=event.title,
                    starts_at=event.starts_at - EVENT_MARGIN,
                    ends_at=event.ends_at + EVENT_MARGIN,
                    required_count=staffing.headcount(self.visitors),
                    required_skill_id=self._skill(staffing.skill_code),
                )
            )

    def setup_and_teardown(self) -> None:
        if not self.places.zones:
            return
        count = min(MAX_HEADCOUNT, 2 + math.ceil(self.stand_count / STANDS_PER_SETUP_VOLUNTEER))
        setup_day = self.fair.start_date - timedelta(days=1)
        last_day = self.fair.end_date
        for kind, day, (opens, closes), title in (
            ("setup", setup_day, SETUP_HOURS, _SETUP_TITLE),
            ("teardown", last_day, TEARDOWN_HOURS, _TEARDOWN_TITLE),
        ):
            self._add(
                ShiftSuggestion(
                    key=f"{kind}:{day.isoformat()}",
                    kind="setup" if kind == "setup" else "teardown",
                    zone_id=None,
                    zone_name=None,
                    program_event_id=None,
                    title=dict(title),
                    starts_at=_local(day, opens),
                    ends_at=_local(day, closes),
                    required_count=count,
                    required_skill_id=self._skill("setup"),
                )
            )


def suggest_shifts(db: Session, fair: Fair) -> ShiftSuggestionsRead:
    builder = _Builder(db, fair)
    builder.setup_and_teardown()
    builder.zones()
    builder.events()
    suggestions = sorted(builder.suggestions, key=lambda s: (s.starts_at, s.key))
    return ShiftSuggestionsRead(
        daily_visitors=builder.visitors,
        attendance_assumed=builder.assumed,
        suggestions=suggestions,
    )


def apply_suggestions(db: Session, fair: Fair, keys: list[str]) -> tuple[list[Shift], list[str]]:
    """Create the shifts of the chosen suggestions; keys no longer suggested are returned."""
    available = {s.key: s for s in suggest_shifts(db, fair).suggestions}
    created: list[Shift] = []
    skipped: list[str] = []
    for key in dict.fromkeys(keys):
        suggestion = available.get(key)
        if suggestion is None:
            skipped.append(key)
            continue
        shift = Shift(
            fair_id=fair.id,
            zone_id=suggestion.zone_id,
            program_event_id=suggestion.program_event_id,
            title=suggestion.title,
            starts_at=suggestion.starts_at,
            ends_at=suggestion.ends_at,
            required_count=suggestion.required_count,
            required_skill_id=suggestion.required_skill_id,
        )
        db.add(shift)
        created.append(shift)
    db.flush()
    return created, skipped
