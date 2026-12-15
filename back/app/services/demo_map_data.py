"""Organic festival demo zones, stands, programme events and fictitious exhibitors for seed-demo.

All names, e-mails and stands below are 100% fictitious (no personal data from legacy files).
"""

import math
from dataclasses import dataclass
from datetime import UTC, datetime
from decimal import Decimal
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import (
    Fair,
    Organization,
    ProgramEvent,
    Site,
    Stand,
    Zone,
)
from app.models.enums import (
    Locale,
    ProgramCategory,
    ZoneType,
)
from app.services.demo_exhibitors import fair_stands, seed_demo_exhibitors
from app.services.demo_extra_fair import seed_second_demo_fair


def _label(fr: str, it: str) -> dict[str, str]:
    return {Locale.FR: fr, Locale.IT: it}


def _organic(
    lat: float,
    lng: float,
    radius_lat: float,
    radius_lng: float,
    *,
    angle_deg: float = 0.0,
    vertices: int = 10,
) -> dict[str, Any]:
    """Generate a smooth rounded organic festival zone shape (never a rigid square)."""
    rot = math.radians(angle_deg)
    points: list[list[float]] = []
    for i in range(vertices):
        theta = (2 * math.pi * i) / vertices
        # Gentle organic modulation so every zone looks like a hand-drawn festival area.
        mod = 1.0 + 0.12 * math.sin(2 * theta + 0.6) + 0.06 * math.cos(3 * theta)
        dx = math.cos(theta) * radius_lng * mod
        dy = math.sin(theta) * radius_lat * mod
        rx = dx * math.cos(rot) - dy * math.sin(rot)
        ry = dx * math.sin(rot) + dy * math.cos(rot)
        points.append([round(lat + ry, 6), round(lng + rx, 6)])
    return {"type": "polygon", "points": points}


def _pt(lat: float, lng: float) -> dict[str, Any]:
    return {"type": "point", "lat": lat, "lng": lng}


@dataclass(frozen=True)
class _ZoneSeed:
    key: str
    site: str
    type: ZoneType
    name: dict[str, str]
    geometry: dict[str, Any]
    capacity: int | None = None
    parking_spots: int | None = None


@dataclass(frozen=True)
class _StandSeed:
    zone_key: str
    number: str
    length_m: Decimal
    has_electricity: bool
    lat: float
    lng: float


# Well-spaced organic festival zones across Vezzani (~42.1736, 9.2464) & Padula (~42.1920, 9.2050).
_ZONES: tuple[_ZoneSeed, ...] = (
    _ZoneSeed(
        "vezzani_parking",
        "VEZZANI",
        ZoneType.PARKING,
        _label("Parking visiteurs Nord", "Parcheggio visitatori Nord"),
        _organic(42.17535, 9.24585, 0.00038, 0.00062, angle_deg=-12),
        parking_spots=120,
    ),
    _ZoneSeed(
        "vezzani_reception",
        "VEZZANI",
        ZoneType.RECEPTION,
        _label("Accueil & billetterie", "Accoglienza e biglietteria"),
        _organic(42.17468, 9.24650, 0.00022, 0.00034, angle_deg=10),
    ),
    _ZoneSeed(
        "vezzani_crafts",
        "VEZZANI",
        ZoneType.STANDS,
        _label("Allée des artisans du bois", "Viale degli artigiani del legno"),
        _organic(42.17415, 9.24605, 0.00032, 0.00068, angle_deg=-18),
    ),
    _ZoneSeed(
        "vezzani_bar",
        "VEZZANI",
        ZoneType.BAR,
        _label("Buvette & rafraîchissements", "Bar e punto ristoro"),
        _organic(42.17405, 9.24735, 0.00024, 0.00032, angle_deg=15),
    ),
    _ZoneSeed(
        "vezzani_first_aid",
        "VEZZANI",
        ZoneType.FIRST_AID,
        _label("Poste de secours", "Posto di primo soccorso"),
        _organic(42.17445, 9.24495, 0.00020, 0.00028),
    ),
    _ZoneSeed(
        "vezzani_food",
        "VEZZANI",
        ZoneType.STANDS,
        _label("Halle gourmande & producteurs", "Area gastronomica e produttori"),
        _organic(42.17338, 9.24615, 0.00032, 0.00060, angle_deg=8),
    ),
    _ZoneSeed(
        "vezzani_stage",
        "VEZZANI",
        ZoneType.STAGE,
        _label("Grande scène du village", "Palco principale del paese"),
        _organic(42.17318, 9.24745, 0.00036, 0.00048, angle_deg=-22),
        capacity=300,
    ),
    _ZoneSeed(
        "vezzani_kids",
        "VEZZANI",
        ZoneType.KIDS,
        _label("Espace enfants & jeux en bois", "Area bambini e giochi in legno"),
        _organic(42.17345, 9.24488, 0.00030, 0.00042, angle_deg=20),
    ),
    _ZoneSeed(
        "vezzani_kitchen",
        "VEZZANI",
        ZoneType.KITCHEN,
        _label("Espace restauration & repas", "Area ristorazione e pasti"),
        _organic(42.17255, 9.24640, 0.00030, 0.00050, angle_deg=-8),
        capacity=180,
    ),
    _ZoneSeed(
        "vezzani_toilets",
        "VEZZANI",
        ZoneType.TOILETS,
        _label("Toilettes publiques", "Servizi igienici"),
        _organic(42.17265, 9.24518, 0.00020, 0.00028),
    ),
    _ZoneSeed(
        "padula_parking",
        "PADULA",
        ZoneType.PARKING,
        _label("Parking forêt de la Padula", "Parcheggio foresta della Padula"),
        _organic(42.19315, 9.20445, 0.00035, 0.00060, angle_deg=-10),
        parking_spots=80,
    ),
    _ZoneSeed(
        "padula_reception",
        "PADULA",
        ZoneType.RECEPTION,
        _label("Accueil forêt & navette gratuite", "Accoglienza bosco e navetta gratuita"),
        _organic(42.19272, 9.20568, 0.00024, 0.00036, angle_deg=12),
    ),
    _ZoneSeed(
        "padula_stands",
        "PADULA",
        ZoneType.STANDS,
        _label("Clairière forêt & scieries", "Radura bosco e segherie"),
        _organic(42.19205, 9.20465, 0.00040, 0.00068, angle_deg=14),
    ),
    _ZoneSeed(
        "padula_demo",
        "PADULA",
        ZoneType.STAGE,
        _label("Aire de démonstrations forestières", "Area dimostrazioni forestali"),
        _organic(42.19188, 9.20625, 0.00042, 0.00054, angle_deg=-18),
        capacity=200,
    ),
)

_STANDS: tuple[_StandSeed, ...] = (
    _StandSeed("vezzani_crafts", "V1", Decimal(3), True, 42.17434, 9.24568),
    _StandSeed("vezzani_crafts", "V2", Decimal(4), True, 42.17424, 9.24602),
    _StandSeed("vezzani_crafts", "V3", Decimal(6), True, 42.17412, 9.24638),
    _StandSeed("vezzani_crafts", "V4", Decimal(3), False, 42.17396, 9.24584),
    _StandSeed("vezzani_crafts", "V5", Decimal(4), False, 42.17392, 9.24626),
    _StandSeed("vezzani_food", "G1", Decimal(3), True, 42.17356, 9.24586),
    _StandSeed("vezzani_food", "G2", Decimal(4), True, 42.17354, 9.24634),
    _StandSeed("vezzani_food", "G3", Decimal(3), False, 42.17322, 9.24594),
    _StandSeed("vezzani_food", "G4", Decimal(4), True, 42.17320, 9.24642),
    _StandSeed("padula_stands", "P1", Decimal(6), True, 42.19228, 9.20438),
    _StandSeed("padula_stands", "P2", Decimal(6), True, 42.19218, 9.20496),
    _StandSeed("padula_stands", "P3", Decimal(4), False, 42.19184, 9.20462),
)


def seed_demo_map_and_program(db: Session, fair: Fair) -> bool:
    """Populate organic demo zones, stands, programme events and fictitious exhibitors."""
    changed = False
    organization = db.get_one(Organization, fair.organization_id)
    if seed_second_demo_fair(db, organization, _organic):
        changed = True

    sites = {
        site.name: site for site in db.scalars(select(Site).where(Site.fair_id == fair.id)).all()
    }
    if not sites:
        return changed

    coords = {
        "VEZZANI": (Decimal("42.173600"), Decimal("9.246400")),
        "PADULA": (Decimal("42.192000"), Decimal("9.205000")),
    }
    for name, (lat, lng) in coords.items():
        site = sites.get(name)
        if site is not None and (site.latitude is None or site.longitude is None):
            site.latitude = lat
            site.longitude = lng

    existing_zones = list(
        db.scalars(select(Zone).join(Site, Site.id == Zone.site_id).where(Site.fair_id == fair.id))
    )
    if existing_zones:
        # Upgrade any old 4-vertex boxy demo zones to smooth organic shapes in place.
        seed_by_fr = {z.name[Locale.FR]: z.geometry for z in _ZONES}
        seed_by_fr["Scène du village"] = seed_by_fr["Grande scène du village"]
        stand_by_num = {s.number: _pt(s.lat, s.lng) for s in _STANDS}
        for ez in existing_zones:
            pts = (ez.map_geometry or {}).get("points")
            fr_name = (ez.name or {}).get("fr")
            if isinstance(pts, list) and len(pts) <= 4 and fr_name in seed_by_fr:
                ez.map_geometry = seed_by_fr[fr_name]
                changed = True
        if changed:
            for st in db.scalars(
                select(Stand)
                .join(Zone, Zone.id == Stand.zone_id)
                .join(Site, Site.id == Zone.site_id)
                .where(Site.fair_id == fair.id)
            ):
                if st.number in stand_by_num:
                    st.map_geometry = stand_by_num[st.number]
        # Existing demo databases also get the real exhibitors on their stands.
        if seed_demo_exhibitors(db, fair, fair_stands(db, fair)):
            changed = True
        return changed

    zone_by_key: dict[str, Zone] = {}
    for z in _ZONES:
        site = sites.get(z.site)
        if site is None:
            continue
        zone = Zone(
            site_id=site.id,
            type=z.type,
            name=z.name,
            capacity=z.capacity,
            parking_spots=z.parking_spots,
            map_geometry=z.geometry,
        )
        db.add(zone)
        zone_by_key[z.key] = zone
    db.flush()

    stand_by_number: dict[str, Stand] = {}
    for s in _STANDS:
        stand_zone = zone_by_key.get(s.zone_key)
        if stand_zone is None:
            continue
        stand = Stand(
            zone_id=stand_zone.id,
            number=s.number,
            length_m=s.length_m,
            has_electricity=s.has_electricity,
            map_geometry=_pt(s.lat, s.lng),
        )
        db.add(stand)
        stand_by_number[s.number] = stand
    db.flush()

    events = [
        (
            "vezzani_stage",
            ProgramCategory.CEREMONY,
            _label("Inauguration de la 30e édition", "Inaugurazione della 30ª edizione"),
            _label(
                "Ouverture officielle avec les artisans et l'association A Leva.",
                "Apertura ufficiale con gli artigiani e l'associazione A Leva.",
            ),
            datetime(2027, 7, 10, 8, 0, tzinfo=UTC),
            datetime(2027, 7, 10, 9, 0, tzinfo=UTC),
        ),
        (
            "vezzani_crafts",
            ProgramCategory.DEMO,
            _label("Démonstration de tournage sur bois", "Dimostrazione di tornitura del legno"),
            _label(
                "Travail du châtaignier et du pin laricio en direct.",
                "Lavorazione dal vivo del castagno e del pino laricio.",
            ),
            datetime(2027, 7, 10, 9, 30, tzinfo=UTC),
            datetime(2027, 7, 10, 11, 30, tzinfo=UTC),
        ),
        (
            "vezzani_kids",
            ProgramCategory.KIDS,
            _label("Atelier enfants : jeux géants en bois", "Laboratorio bambini: giochi in legno"),
            _label(
                "Initiation ludique à la menuiserie et jeux traditionnels gratuits.",
                "Laboratorio ludico di falegnameria e giochi tradizionali gratuiti.",
            ),
            datetime(2027, 7, 10, 12, 0, tzinfo=UTC),
            datetime(2027, 7, 10, 15, 0, tzinfo=UTC),
        ),
        (
            "vezzani_kitchen",
            ProgramCategory.MEAL,
            _label("Déjeuner traditionnel corse", "Pranzo tradizionale corso"),
            _label(
                "Produits locaux préparés par les bénévoles de la foire.",
                "Prodotti locali preparati dai volontari della fiera.",
            ),
            datetime(2027, 7, 10, 10, 30, tzinfo=UTC),
            datetime(2027, 7, 10, 12, 30, tzinfo=UTC),
        ),
        (
            "vezzani_stage",
            ProgramCategory.CONCERT,
            _label("Concert polyphonique corse", "Concerto polifonico corso"),
            _label(
                "Soirée musicale sur la place du village.",
                "Serata musicale nella piazza del paese.",
            ),
            datetime(2027, 7, 10, 17, 0, tzinfo=UTC),
            datetime(2027, 7, 10, 19, 0, tzinfo=UTC),
        ),
        (
            "padula_demo",
            ProgramCategory.DEMO,
            _label("Démonstration de sciage mobile en forêt", "Dimostrazione di segagione mobile"),
            _label(
                "Découverte de la filière bois et gestion durable de la forêt de la Padula.",
                "Scoperta della filiera del legno e gestione sostenibile della foresta.",
            ),
            datetime(2027, 7, 11, 8, 30, tzinfo=UTC),
            datetime(2027, 7, 11, 11, 0, tzinfo=UTC),
        ),
    ]
    for zone_key, event_category, title, description, starts_at, ends_at in events:
        event_zone = zone_by_key.get(zone_key)
        db.add(
            ProgramEvent(
                fair_id=fair.id,
                zone_id=event_zone.id if event_zone else None,
                title=title,
                description=description,
                category=event_category,
                starts_at=starts_at,
                ends_at=ends_at,
                is_public=True,
            )
        )

    db.flush()
    seed_demo_exhibitors(db, fair, stand_by_number)
    return True
