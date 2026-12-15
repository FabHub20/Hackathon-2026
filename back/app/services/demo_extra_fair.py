"""Second fictitious Corsican demo fair (Balagne) so the island map shows multiple fairs."""

from collections.abc import Callable
from datetime import UTC, date, datetime
from decimal import Decimal
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import (
    Exhibitor,
    ExhibitorRegistration,
    Fair,
    FairPricing,
    Organization,
    ProgramEvent,
    Site,
    Stand,
    Zone,
)
from app.models.enums import (
    ActivityCategory,
    FairStatus,
    Locale,
    ProgramCategory,
    RegistrationStatus,
    StandStatus,
    ZoneType,
)

SECOND_FAIR_SLUG = "fiera-di-l-alivu-demo-2027"


def _label(fr: str, it: str) -> dict[str, str]:
    return {Locale.FR: fr, Locale.IT: it}


def seed_second_demo_fair(
    db: Session,
    organization: Organization,
    organic: Callable[..., dict[str, Any]],
) -> bool:
    """Create a second fictitious Corsican fair (Montegrosso) if absent."""
    if db.scalar(select(Fair.id).where(Fair.slug == SECOND_FAIR_SLUG)) is not None:
        return False

    fair = Fair(
        organization_id=organization.id,
        name=_label("Fiera di l'Alivu — Montegrosso (Démo)", "Fiera dell'Olivo — Montegrosso"),
        slug=SECOND_FAIR_SLUG,
        description=_label(
            "Foire de démonstration dédiée à l'oléiculture et aux savoir-faire de Balagne.",
            "Fiera dimostrativa dedicata all'olivicoltura e ai saperi della Balagna.",
        ),
        edition=35,
        start_date=date(2027, 7, 17),
        end_date=date(2027, 7, 18),
        status=FairStatus.REGISTRATIONS_OPEN,
    )
    db.add(fair)
    db.flush()
    db.add(
        FairPricing(
            fair_id=fair.id,
            base_fee=Decimal(45),
            base_meters=Decimal(3),
            extra_meter_fee=Decimal(10),
            electricity_fee=Decimal(0),
            entry_fee=Decimal(3),
        )
    )
    site = Site(
        fair_id=fair.id,
        name="MONTEGROSSO",
        address="Place du village, Montegrosso, Haute-Corse",
        latitude=Decimal("42.535600"),
        longitude=Decimal("8.874400"),
    )
    db.add(site)
    db.flush()

    zones = {
        "stands": Zone(
            site_id=site.id,
            type=ZoneType.STANDS,
            name=_label("Place des oléiculteurs", "Piazza degli olivicoltori"),
            map_geometry=organic(42.53575, 8.87435, 0.00035, 0.00058, angle_deg=-10),
        ),
        "parking": Zone(
            site_id=site.id,
            type=ZoneType.PARKING,
            name=_label("Parking entrée village", "Parcheggio ingresso paese"),
            parking_spots=90,
            map_geometry=organic(42.53645, 8.87380, 0.00032, 0.00050),
        ),
        "stage": Zone(
            site_id=site.id,
            type=ZoneType.STAGE,
            name=_label("Parvis des animations", "Piazzale degli spettacoli"),
            capacity=220,
            map_geometry=organic(42.53510, 8.87505, 0.00030, 0.00044, angle_deg=18),
        ),
        "bar": Zone(
            site_id=site.id,
            type=ZoneType.BAR,
            name=_label("Buvette & dégustation", "Bar e degustazione"),
            map_geometry=organic(42.53555, 8.87525, 0.00022, 0.00030),
        ),
    }
    db.add_all(zones.values())
    db.flush()

    stand_m1 = Stand(
        zone_id=zones["stands"].id,
        number="M1",
        length_m=Decimal(3),
        has_electricity=True,
        map_geometry={"type": "point", "lat": 42.53586, "lng": 8.87412},
    )
    stand_m2 = Stand(
        zone_id=zones["stands"].id,
        number="M2",
        length_m=Decimal(4),
        has_electricity=True,
        map_geometry={"type": "point", "lat": 42.53564, "lng": 8.87458},
    )
    db.add_all([stand_m1, stand_m2])
    db.flush()

    db.add(
        ProgramEvent(
            fair_id=fair.id,
            zone_id=zones["stage"].id,
            title=_label("Dégustation commentée d'huiles d'olive", "Degustazione guidata di oli"),
            category=ProgramCategory.DEMO,
            starts_at=datetime(2027, 7, 17, 9, 0, tzinfo=UTC),
            ends_at=datetime(2027, 7, 17, 11, 0, tzinfo=UTC),
            is_public=True,
        )
    )
    exhibitor = Exhibitor(
        company_name="Moulin Démo de Balagne",
        email="moulin-demo@example.com",
        activity_category=ActivityCategory.FOOD,
        country="FR",
    )
    db.add(exhibitor)
    db.flush()
    db.add(
        ExhibitorRegistration(
            exhibitor_id=exhibitor.id,
            fair_id=fair.id,
            status=RegistrationStatus.CONFIRMED,
            products="Huile d'olive vierge extra AOP (démo)",
            linear_meters=Decimal(3),
            needs_electricity=True,
            fee_amount=Decimal(45),
            stand_id=stand_m1.id,
            stand_status=StandStatus.ASSIGNED,
        )
    )
    return True
