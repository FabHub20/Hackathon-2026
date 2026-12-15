"""Live weekend demo fair (today -> Sunday) with fictitious volunteers and open shifts."""

from datetime import UTC, date, datetime, time, timedelta
from decimal import Decimal
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models import (
    Availability,
    Exhibitor,
    ExhibitorRegistration,
    Fair,
    FairPricing,
    LocalOffer,
    Membership,
    Organization,
    ProgramEvent,
    Shift,
    ShiftAssignment,
    Site,
    Skill,
    Stand,
    User,
    VolunteerSkill,
    Zone,
)
from app.models.enums import (
    ActivityCategory,
    FairStatus,
    Locale,
    LocalOfferType,
    MemberRole,
    ProgramCategory,
    RegistrationStatus,
    ShiftAssignmentStatus,
    StandStatus,
    ZoneType,
)
from app.services.demo_map_data import _organic

LIVE_FAIR_SLUG = "fiera-di-a-castagna-live-2026"
DEMO_VOLUNTEER_EMAIL = "benevole@a-leva.corsica"
DEMO_VOLUNTEER_PASSWORD = "Benevole2026!"  # noqa: S105  # public demo account, seeded only by the CLI
_PARIS = ZoneInfo("Europe/Paris")

_VOLUNTEERS: list[tuple[str, str, str, list[str]]] = [
    (
        DEMO_VOLUNTEER_EMAIL,
        "Lisandru Rossi",
        "+33 6 12 34 56 78",
        ["parking", "reception", "bar", "setup"],
    ),
    (
        "marcu.santoni@a-leva.corsica",
        "Marcu Santoni",
        "+33 6 21 11 22 33",
        ["parking", "security", "setup"],
    ),
    (
        "chiara.mattei@a-leva.corsica",
        "Chiara Mattei",
        "+33 6 22 33 44 55",
        ["reception", "bar", "social_media"],
    ),
    (
        "ghjuvanni.luciani@a-leva.corsica",
        "Ghjuvanni Luciani",
        "+33 6 23 44 55 66",
        ["setup", "parking"],
    ),
    ("paulu.casanova@a-leva.corsica", "Paulu Casanova", "+33 6 24 55 66 77", ["kitchen", "bar"]),
    (
        "maria.colonna@a-leva.corsica",
        "Maria-Francesca Colonna",
        "+33 6 25 66 77 88",
        ["first_aid", "reception"],
    ),
    ("antone.pietri@a-leva.corsica", "Antone Pietri", "+33 6 26 77 88 99", ["parking", "security"]),
    (
        "dumenica.albertini@a-leva.corsica",
        "Dumenica Albertini",
        "+33 6 27 88 99 10",
        ["bar", "kitchen"],
    ),
    ("stefanu.poli@a-leva.corsica", "Stefanu Poli", "+33 6 28 99 10 20", ["setup", "first_aid"]),
    (
        "camille.orsini@a-leva.corsica",
        "Camille Orsini",
        "+33 6 29 10 20 30",
        ["reception", "social_media"],
    ),
]


def _label(fr: str, it: str, co: str | None = None) -> dict[str, str]:
    return {Locale.FR: fr, Locale.IT: it, Locale.CO: co or fr}


def _weekend_dates() -> tuple[date, date]:
    """Return today through upcoming Sunday (minimum 3 days if already Sunday)."""
    today = datetime.now(_PARIS).date()
    days_to_sunday = (6 - today.weekday()) % 7
    end = today + timedelta(days=max(days_to_sunday, 2))
    return today, end


def _at(day: date, hour: int, minute: int = 0) -> datetime:
    return datetime.combine(day, time(hour, minute), tzinfo=_PARIS).astimezone(UTC)


def _ensure_volunteers(
    db: Session,
    organization: Organization,
    fair: Fair,
    skills_by_code: dict[str, Skill],
) -> list[User]:
    users: list[User] = []
    pw_hash = hash_password(DEMO_VOLUNTEER_PASSWORD)
    for email, full_name, phone, skill_codes in _VOLUNTEERS:
        user = db.scalar(select(User).where(User.email == email))
        if user is None:
            user = User(
                email=email,
                full_name=full_name,
                phone=phone,
                password_hash=pw_hash,
                locale=Locale.FR,
                is_platform_admin=False,
            )
            db.add(user)
            db.flush()
        membership = db.scalar(
            select(Membership).where(
                Membership.organization_id == organization.id,
                Membership.user_id == user.id,
            )
        )
        if membership is None:
            db.add(
                Membership(
                    organization_id=organization.id,
                    user_id=user.id,
                    role=MemberRole.VOLUNTEER,
                )
            )
        for code in skill_codes:
            skill = skills_by_code.get(code)
            if skill is None:
                continue
            existing_skill = db.scalar(
                select(VolunteerSkill).where(
                    VolunteerSkill.user_id == user.id, VolunteerSkill.skill_id == skill.id
                )
            )
            if existing_skill is None:
                db.add(VolunteerSkill(user_id=user.id, skill_id=skill.id, level=2))
        db.add(
            Availability(
                user_id=user.id,
                fair_id=fair.id,
                starts_at=_at(fair.start_date, 8, 0),
                ends_at=_at(fair.end_date, 20, 0),
            )
        )
        users.append(user)
    db.flush()
    return users


def seed_live_demo_fair(db: Session, organization: Organization) -> bool:
    """Create the live weekend fair (Bocognano), local offers, volunteers, and shifts if absent."""
    if db.scalar(select(Fair.id).where(Fair.slug == LIVE_FAIR_SLUG)) is not None:
        return False

    start_day, end_day = _weekend_dates()
    mid_day = start_day + timedelta(days=1)

    fair = Fair(
        organization_id=organization.id,
        name=_label(
            "Fiera di a Castagna — Bocognano",
            "Fiera della Castagna — Bocognano",
            "Fiera di a Castagna — Bucugnà",
        ),
        slug=LIVE_FAIR_SLUG,
        description=_label(
            "La grande foire d'hiver de la châtaigne à Bocognano : producteurs de farine AOP, "
            "artisans corses, musique traditionnelle et restauration sur place tout le week-end.",
            "La grande fiera invernale della castagna a Bocognano: produttori, artigiani e musica.",
            "A grande fiera d'invernu di a castagna in Bucugnà : pruduttori, artigiani è canti.",
        ),
        edition=42,
        start_date=start_day,
        end_date=end_day,
        status=FairStatus.LIVE,
    )
    db.add(fair)
    db.flush()

    db.add(
        FairPricing(
            fair_id=fair.id,
            base_fee=Decimal(50),
            base_meters=Decimal(3),
            extra_meter_fee=Decimal(10),
            electricity_fee=Decimal(15),
            entry_fee=Decimal(5),
        )
    )

    site = Site(
        fair_id=fair.id,
        name="BOCOGNANO",
        address="Place du Champ de Foire, 20136 Bocognano, Corse-du-Sud",
        latitude=Decimal("42.081100"),
        longitude=Decimal("9.056400"),
    )
    db.add(site)
    db.flush()

    zones = {
        "stands": Zone(
            site_id=site.id,
            type=ZoneType.STANDS,
            name=_label("Chapiteau des producteurs", "Padiglione dei produttori"),
            map_geometry=_organic(42.08120, 9.05635, 0.00042, 0.00068, angle_deg=-8),
        ),
        "parking": Zone(
            site_id=site.id,
            type=ZoneType.PARKING,
            name=_label("Parking Nord — Entrée village", "Parcheggio Nord"),
            parking_spots=140,
            map_geometry=_organic(42.08205, 9.05585, 0.00036, 0.00055),
        ),
        "bar": Zone(
            site_id=site.id,
            type=ZoneType.BAR,
            name=_label("Buvette & Restauration corse", "Bar e Ristorazione"),
            map_geometry=_organic(42.08080, 9.05715, 0.00024, 0.00034),
        ),
        "reception": Zone(
            site_id=site.id,
            type=ZoneType.RECEPTION,
            name=_label("Accueil visiteurs & billetterie", "Accoglienza visitatori"),
            map_geometry=_organic(42.08162, 9.05610, 0.00020, 0.00026),
        ),
        "stage": Zone(
            site_id=site.id,
            type=ZoneType.STAGE,
            name=_label("Scène des chants & animations", "Palco spettacoli"),
            capacity=300,
            map_geometry=_organic(42.08055, 9.05640, 0.00028, 0.00042, angle_deg=12),
        ),
        "first_aid": Zone(
            site_id=site.id,
            type=ZoneType.FIRST_AID,
            name=_label("Poste de secours", "Primo soccorso"),
            map_geometry=_organic(42.08135, 9.05730, 0.00018, 0.00022),
        ),
    }
    db.add_all(zones.values())
    db.flush()

    stands = [
        Stand(
            zone_id=zones["stands"].id,
            number="B1",
            length_m=Decimal(3),
            has_electricity=True,
            map_geometry={"type": "point", "lat": 42.08132, "lng": 9.05612},
        ),
        Stand(
            zone_id=zones["stands"].id,
            number="B2",
            length_m=Decimal(4),
            has_electricity=True,
            map_geometry={"type": "point", "lat": 42.08118, "lng": 9.05652},
        ),
        Stand(
            zone_id=zones["stands"].id,
            number="B3",
            length_m=Decimal(3),
            has_electricity=False,
            map_geometry={"type": "point", "lat": 42.08102, "lng": 9.05625},
        ),
    ]
    db.add_all(stands)
    db.flush()

    exhibitor_a = Exhibitor(
        company_name="Moulin de la Gravona — Farine AOP",
        email="gravona-castagna@example.com",
        activity_category=ActivityCategory.FOOD,
        country="FR",
    )
    exhibitor_b = Exhibitor(
        company_name="Coutellerie & Bois de Bocognano",
        email="bois-bocognano@example.com",
        activity_category=ActivityCategory.WOOD_CRAFT,
        country="FR",
    )
    db.add_all([exhibitor_a, exhibitor_b])
    db.flush()
    db.add_all(
        [
            ExhibitorRegistration(
                exhibitor_id=exhibitor_a.id,
                fair_id=fair.id,
                status=RegistrationStatus.CONFIRMED,
                products="Farine de châtaigne corse AOP, beignets, confitures",
                linear_meters=Decimal(3),
                needs_electricity=True,
                fee_amount=Decimal(65),
                stand_id=stands[0].id,
                stand_status=StandStatus.ASSIGNED,
            ),
            ExhibitorRegistration(
                exhibitor_id=exhibitor_b.id,
                fair_id=fair.id,
                status=RegistrationStatus.CONFIRMED,
                products="Couteaux corses artisanaux et objets en châtaignier",
                linear_meters=Decimal(4),
                needs_electricity=True,
                fee_amount=Decimal(75),
                stand_id=stands[1].id,
                stand_status=StandStatus.ASSIGNED,
            ),
        ]
    )

    # Local offers (accommodation, restaurant, activity — data.corsica demo step).
    db.add_all(
        [
            LocalOffer(
                organization_id=organization.id,
                fair_id=fair.id,
                type=LocalOfferType.ACCOMMODATION,
                name="Auberge du Col de Vizzavona",
                description=_label(
                    "Chambres chaleureuses au cœur de la forêt, à 10 minutes du champ de foire.",
                    "Camere accoglienti nel cuore della foresta, a 10 minuti dalla fiera.",
                ),
                address="Col de Vizzavona, 20219 Vivario",
                phone="+33 4 95 47 21 04",
                latitude=Decimal("42.113200"),
                longitude=Decimal("9.112800"),
            ),
            LocalOffer(
                organization_id=organization.id,
                fair_id=fair.id,
                type=LocalOfferType.RESTAURANT,
                name="Auberge U Frascone",
                description=_label(
                    "Cuisine corse traditionnelle : pulenta de châtaigne, "
                    "figatellu grillé et fromages.",
                    "Cucina corsa tradizionale: polenta di castagne, figatellu e formaggi.",
                ),
                address="Route du Village, 20136 Bocognano",
                phone="+33 4 95 27 40 12",
                latitude=Decimal("42.082500"),
                longitude=Decimal("9.058100"),
            ),
            LocalOffer(
                organization_id=organization.id,
                fair_id=fair.id,
                type=LocalOfferType.ACTIVITY,
                name="Cascade du Voile de la Mariée",
                description=_label(
                    "Balade familiale balisée à 5 minutes de Bocognano (aller-retour 30 min).",
                    "Passeggiata panoramica a 5 minuti dal paese.",
                ),
                address="Bocognano, Corse-du-Sud",
                latitude=Decimal("42.075900"),
                longitude=Decimal("9.051200"),
            ),
        ]
    )

    # Public program across the weekend.
    db.add_all(
        [
            ProgramEvent(
                fair_id=fair.id,
                zone_id=zones["stage"].id,
                title=_label(
                    "Inauguration & démonstration de meunerie", "Inaugurazione e dimostrazione"
                ),
                category=ProgramCategory.CEREMONY,
                starts_at=_at(start_day, 14, 0),
                ends_at=_at(start_day, 16, 0),
                is_public=True,
            ),
            ProgramEvent(
                fair_id=fair.id,
                zone_id=zones["bar"].id,
                title=_label(
                    "Grand repas corse — Pulenta & Figatellu", "Pranzo corso tradizionale"
                ),
                category=ProgramCategory.MEAL,
                starts_at=_at(mid_day, 12, 0),
                ends_at=_at(mid_day, 14, 30),
                is_public=True,
            ),
            ProgramEvent(
                fair_id=fair.id,
                zone_id=zones["stage"].id,
                title=_label("Veillée polyphonique corse", "Concerto polifonico corso"),
                category=ProgramCategory.CONCERT,
                starts_at=_at(mid_day, 18, 0),
                ends_at=_at(mid_day, 20, 0),
                is_public=True,
            ),
            ProgramEvent(
                fair_id=fair.id,
                zone_id=zones["stands"].id,
                title=_label("Concours de la meilleure farine AOP", "Concorso migliore farina DOP"),
                category=ProgramCategory.DEMO,
                starts_at=_at(end_day, 11, 0),
                ends_at=_at(end_day, 13, 0),
                is_public=True,
            ),
        ]
    )

    skills_by_code = {
        s.code: s for s in db.scalars(select(Skill).where(Skill.organization_id == organization.id))
    }
    volunteers = _ensure_volunteers(db, organization, fair, skills_by_code)
    demo_volunteer = volunteers[0]  # Lisandru Rossi (benevole@a-leva.corsica)
    organizer_contact = db.scalar(
        select(User).where(User.is_platform_admin.is_(True), User.deleted_at.is_(None)).limit(1)
    )

    # Shifts across Friday -> Sunday: mix of full shifts + 3 open shifts for demo volunteer signup.
    shift_defs = [
        # 0: Today evening — already assigned to demo volunteer (accepted)
        (
            "Accueil & orientation visiteurs",
            "reception",
            "reception",
            _at(start_day, 14, 0),
            _at(start_day, 18, 0),
            2,
            [
                (demo_volunteer, ShiftAssignmentStatus.ACCEPTED),
                (volunteers[2], ShiftAssignmentStatus.ACCEPTED),
            ],
        ),
        # 1: Saturday morning — OPEN SHIFT (missing 2 volunteers, demo volunteer NOT assigned!)
        (
            "Parking Nord — Guidage voitures",
            "parking",
            "parking",
            _at(mid_day, 9, 0),
            _at(mid_day, 12, 0),
            3,
            [(volunteers[1], ShiftAssignmentStatus.ACCEPTED)],
        ),
        # 2: Saturday midday — OPEN SHIFT (missing 2 volunteers, demo volunteer NOT assigned!)
        (
            "Buvette & marrons chauds — Service midi",
            "bar",
            "bar",
            _at(mid_day, 12, 0),
            _at(mid_day, 15, 0),
            4,
            [
                (volunteers[4], ShiftAssignmentStatus.ACCEPTED),
                (volunteers[7], ShiftAssignmentStatus.ACCEPTED),
            ],
        ),
        # 3: Saturday afternoon — proposed to demo volunteer (can accept/decline!)
        (
            "Renfort stands producteurs — Samedi",
            "stands",
            "setup",
            _at(mid_day, 15, 0),
            _at(mid_day, 18, 0),
            3,
            [
                (demo_volunteer, ShiftAssignmentStatus.PROPOSED),
                (volunteers[3], ShiftAssignmentStatus.ACCEPTED),
                (volunteers[8], ShiftAssignmentStatus.ACCEPTED),
            ],
        ),
        # 4: Saturday full shift — Poste de secours
        (
            "Poste de secours — Permanence",
            "first_aid",
            "first_aid",
            _at(mid_day, 10, 0),
            _at(mid_day, 16, 0),
            2,
            [
                (volunteers[5], ShiftAssignmentStatus.ACCEPTED),
                (volunteers[8], ShiftAssignmentStatus.ACCEPTED),
            ],
        ),
        # 5: Sunday morning — OPEN SHIFT (missing 1 volunteer!)
        (
            "Parking Nord — Renfort dimanche matin",
            "parking",
            "parking",
            _at(end_day, 9, 30),
            _at(end_day, 13, 0),
            2,
            [(volunteers[6], ShiftAssignmentStatus.ACCEPTED)],
        ),
        # 6: Sunday afternoon — full shift
        (
            "Rangement & démontage chapiteau",
            "stands",
            "setup",
            _at(end_day, 17, 0),
            _at(end_day, 19, 30),
            3,
            [
                (volunteers[1], ShiftAssignmentStatus.ACCEPTED),
                (volunteers[3], ShiftAssignmentStatus.ACCEPTED),
                (volunteers[9], ShiftAssignmentStatus.ACCEPTED),
            ],
        ),
    ]

    for title_fr, zone_key, skill_code, starts_at, ends_at, required_count, assignees in shift_defs:
        shift = Shift(
            fair_id=fair.id,
            zone_id=zones[zone_key].id,
            title=_label(title_fr, title_fr),
            starts_at=starts_at,
            ends_at=ends_at,
            required_count=required_count,
            required_skill_id=skills_by_code[skill_code].id
            if skill_code in skills_by_code
            else None,
            contact_id=organizer_contact.id if organizer_contact else None,
        )
        db.add(shift)
        db.flush()
        for assignee, assignment_status in assignees:
            db.add(
                ShiftAssignment(
                    shift_id=shift.id,
                    user_id=assignee.id,
                    status=assignment_status,
                )
            )
    return True
