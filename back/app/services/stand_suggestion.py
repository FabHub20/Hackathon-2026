"""Stand suggestion algorithm for exhibitor registrations.

Scores eligible stands on a fair using hard constraints (available, large enough, electricity
when requested) and soft criteria (previous edition stand/zone, activity grouping, size fit,
electricity conservation, and stands zone type).
"""

import uuid
from collections import defaultdict
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Exhibitor, ExhibitorRegistration, Fair, Site, Stand, Zone
from app.models.enums import ActivityCategory, Locale, RegistrationStatus, ZoneType
from app.schemas.exhibitor import StandSuggestionRead, StandSuggestionReason

_INACTIVE_STATUSES = (RegistrationStatus.REJECTED, RegistrationStatus.CANCELLED)


def _localized_key(names: dict[str, str]) -> str:
    return (names.get(Locale.FR.value) or next(iter(names.values()), "")).strip().lower()


def _previous_placements(
    db: Session, exhibitor_id: uuid.UUID, organization_id: uuid.UUID, current_fair_id: uuid.UUID
) -> tuple[set[str], set[str]]:
    """Stand numbers and normalised zone names from previous fairs of the same organization."""
    rows = db.execute(
        select(Stand.number, Zone.name)
        .join(ExhibitorRegistration, ExhibitorRegistration.stand_id == Stand.id)
        .join(Fair, Fair.id == ExhibitorRegistration.fair_id)
        .join(Zone, Zone.id == Stand.zone_id)
        .where(
            ExhibitorRegistration.exhibitor_id == exhibitor_id,
            Fair.organization_id == organization_id,
            Fair.id != current_fair_id,
            ExhibitorRegistration.status.notin_(_INACTIVE_STATUSES),
        )
        .order_by(Fair.start_date.desc())
        .limit(5)
    ).all()
    stand_numbers = {number.strip().lower() for number, _ in rows}
    zone_names = {_localized_key(zone_name) for _, zone_name in rows if zone_name}
    return stand_numbers, zone_names


def _zone_activities(
    db: Session, fair_id: uuid.UUID, exclude_registration_id: uuid.UUID
) -> dict[uuid.UUID, set[ActivityCategory]]:
    """Activity categories already placed in each zone on this fair."""
    rows = db.execute(
        select(Stand.zone_id, Exhibitor.activity_category)
        .join(ExhibitorRegistration, ExhibitorRegistration.stand_id == Stand.id)
        .join(Exhibitor, Exhibitor.id == ExhibitorRegistration.exhibitor_id)
        .where(
            ExhibitorRegistration.fair_id == fair_id,
            ExhibitorRegistration.id != exclude_registration_id,
            ExhibitorRegistration.status.notin_(_INACTIVE_STATUSES),
            ExhibitorRegistration.stand_id.is_not(None),
        )
    ).all()
    grouped: dict[uuid.UUID, set[ActivityCategory]] = defaultdict(set)
    for zone_id, activity in rows:
        grouped[zone_id].add(activity)
    return grouped


def rank_stands_for_registration(
    db: Session, registration: ExhibitorRegistration, *, limit: int = 10
) -> list[StandSuggestionRead]:
    """Return eligible available stands for a registration, best first."""
    exhibitor = db.get_one(Exhibitor, registration.exhibitor_id)
    fair = db.get_one(Fair, registration.fair_id)

    occupied = set(
        db.scalars(
            select(ExhibitorRegistration.stand_id).where(
                ExhibitorRegistration.fair_id == fair.id,
                ExhibitorRegistration.id != registration.id,
                ExhibitorRegistration.stand_id.is_not(None),
                ExhibitorRegistration.status.notin_(_INACTIVE_STATUSES),
            )
        ).all()
    )

    previous_stands, previous_zones = _previous_placements(
        db, exhibitor.id, fair.organization_id, fair.id
    )
    zone_activities = _zone_activities(db, fair.id, registration.id)

    rows = db.execute(
        select(Stand, Zone, Site)
        .join(Zone, Zone.id == Stand.zone_id)
        .join(Site, Site.id == Zone.site_id)
        .where(Site.fair_id == fair.id)
        .order_by(Stand.number)
    ).all()

    scored: list[tuple[int, Decimal, str, StandSuggestionRead]] = []
    for stand, zone, site in rows:
        if stand.id in occupied:
            continue
        if stand.length_m < registration.linear_meters:
            continue
        if registration.needs_electricity and not stand.has_electricity:
            continue

        score = 0
        reasons: list[StandSuggestionReason] = []

        if stand.number.strip().lower() in previous_stands:
            score += 50
            reasons.append(StandSuggestionReason.PREVIOUS_EDITION_STAND)
        elif _localized_key(zone.name) in previous_zones:
            score += 20
            reasons.append(StandSuggestionReason.PREVIOUS_EDITION_ZONE)

        if exhibitor.activity_category in zone_activities.get(zone.id, set()):
            score += 25
            reasons.append(StandSuggestionReason.SAME_ACTIVITY_ZONE)

        excess = stand.length_m - registration.linear_meters
        if excess == Decimal(0):
            score += 20
            reasons.append(StandSuggestionReason.EXACT_SIZE_FIT)
        elif excess <= Decimal(1):
            score += 12
            reasons.append(StandSuggestionReason.CLOSE_SIZE_FIT)
        else:
            score += max(0, 10 - int(excess * 2))

        if registration.needs_electricity and stand.has_electricity:
            score += 10
            reasons.append(StandSuggestionReason.ELECTRICITY_PROVIDED)
        elif not registration.needs_electricity and not stand.has_electricity:
            score += 10
            reasons.append(StandSuggestionReason.PRESERVES_ELECTRIC_STAND)

        if zone.type == ZoneType.STANDS:
            score += 5
            reasons.append(StandSuggestionReason.STANDS_ZONE)

        zone_name = {Locale(key): value for key, value in zone.name.items()}
        candidate = StandSuggestionRead(
            stand_id=stand.id,
            stand_number=stand.number,
            length_m=stand.length_m,
            has_electricity=stand.has_electricity,
            zone_id=zone.id,
            zone_name=zone_name,
            zone_type=zone.type,
            site_id=site.id,
            site_name=site.name,
            score=score,
            reasons=reasons,
        )
        scored.append((-score, excess, stand.number, candidate))

    scored.sort(key=lambda item: (item[0], item[1], item[2]))
    return [item[3] for item in scored[:limit]]
