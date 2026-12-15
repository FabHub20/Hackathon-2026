"""Demo exhibitors of the Vezzani fair, placed on the stands of the demo map.

Stand holders are real companies from the fair's 2026 exhibitor list: only their trade
name, activity and public web page are kept (no contact, no SIRET, no person's name).
Their e-mails are fictitious ``example.com`` addresses. Companies trading under a
person's name are left out (GDPR). The two pending files stay fictitious: a follow-up
status is not something to attribute to a real company.
"""

from dataclasses import dataclass
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Exhibitor, ExhibitorRegistration, Fair, Site, Stand, Zone
from app.models.enums import ActivityCategory, RegistrationStatus, StandStatus
from app.services.pricing import registration_fee


@dataclass(frozen=True)
class _DemoExhibitor:
    company_name: str
    email: str
    activity: ActivityCategory
    products: str
    meters: Decimal
    needs_electricity: bool
    stand: str | None
    status: RegistrationStatus
    stand_status: StandStatus
    # Fictitious name used by earlier seeds, renamed in place on existing databases.
    legacy_name: str | None = None
    # Public page given by the organizers (website or social network).
    website: str | None = None


_CONFIRMED = (RegistrationStatus.CONFIRMED, StandStatus.ASSIGNED)

DEMO_EXHIBITORS: tuple[_DemoExhibitor, ...] = (
    _DemoExhibitor(
        "Bois et Déco Rive Sud",
        "artisan-bois-demo@example.com",
        ActivityCategory.WOOD_CRAFT,
        "Lampes en bois",
        Decimal(3),
        True,
        "V1",
        *_CONFIRMED,
        legacy_name="Atelier Démo du Châtaignier",
        website="https://www.facebook.com/p/BoisD%C3%A9co-Rive-Sud-100063641019978/",
    ),
    _DemoExhibitor(
        "Passion du Bois",
        "tournage-demo@example.com",
        ActivityCategory.WOOD_CRAFT,
        "Tournage sur bois",
        Decimal(4),
        True,
        "V2",
        *_CONFIRMED,
        legacy_name="Tournage Exemple de Haute-Corse",
        website="https://www.facebook.com/passionduboispb",
    ),
    _DemoExhibitor(
        "A Schelta",
        "miel-demo@example.com",
        ActivityCategory.FOOD,
        "Confitures à base de fruits de Corse",
        Decimal(3),
        True,
        "G1",
        *_CONFIRMED,
        legacy_name="Miellerie Fictive du Fiumorbo",
    ),
    _DemoExhibitor(
        "Dolci Monti",
        "fromage-demo@example.com",
        ActivityCategory.FOOD,
        "Biscuits artisanaux cuits au four",
        Decimal(4),
        True,
        "G2",
        *_CONFIRMED,
        legacy_name="Fromagerie Exemple de la Montagne",
        website="https://www.instagram.com/dolci_monti/",
    ),
    _DemoExhibitor(
        "Tradibois",
        "scierie-demo@example.com",
        ActivityCategory.FORESTRY,
        "Fabrication de charpentes",
        Decimal(6),
        True,
        "P1",
        *_CONFIRMED,
        legacy_name="Scierie Démo de la Padula",
        website="https://charpentetradibois.fr/",
    ),
    _DemoExhibitor(
        "Delta Bois — Scierie Sud Corse",
        "delta-bois-demo@example.com",
        ActivityCategory.FORESTRY,
        "Planchers et parquets en pin de Corse",
        Decimal(6),
        True,
        "P2",
        *_CONFIRMED,
        website="https://deltaboisnegoce.com/",
    ),
    _DemoExhibitor(
        "Tèra Structures",
        "tera-structures-demo@example.com",
        ActivityCategory.FORESTRY,
        "Charpentes traditionnelles, fermettes et planchers",
        Decimal(4),
        False,
        "P3",
        *_CONFIRMED,
        website="https://tera-structures.fr/",
    ),
    _DemoExhibitor(
        "Savonnerie Test de l'Immortelle",
        "savon-demo@example.com",
        ActivityCategory.COSMETICS,
        "Savons à froid et huiles essentielles",
        Decimal(3),
        False,
        None,
        RegistrationStatus.SUBMITTED,
        StandStatus.UNASSIGNED,
    ),
    _DemoExhibitor(
        "Coutellerie Exemple du Maquis",
        "coutellerie-demo@example.com",
        ActivityCategory.MISC_CRAFT,
        "Couteaux pliants manche olivier",
        Decimal(3),
        False,
        None,
        RegistrationStatus.TO_CALL_BACK,
        StandStatus.UNASSIGNED,
    ),
)


def fair_stands(db: Session, fair: Fair) -> dict[str, Stand]:
    """Stands of the fair by number."""
    stands = db.scalars(
        select(Stand)
        .join(Zone, Zone.id == Stand.zone_id)
        .join(Site, Site.id == Zone.site_id)
        .where(Site.fair_id == fair.id)
    )
    return {stand.number: stand for stand in stands}


def _exhibitor(db: Session, seed: _DemoExhibitor) -> tuple[Exhibitor, bool]:
    """The demo exhibitor, created if missing; renamed if it still has its fictitious name."""
    exhibitor = db.scalars(
        select(Exhibitor).where(Exhibitor.email == seed.email, Exhibitor.deleted_at.is_(None))
    ).first()
    if exhibitor is None:
        exhibitor = Exhibitor(
            company_name=seed.company_name,
            email=seed.email,
            activity_category=seed.activity,
            website=seed.website,
            country="FR",
        )
        db.add(exhibitor)
        db.flush()
        return exhibitor, True
    touched = False
    if seed.legacy_name is not None and exhibitor.company_name == seed.legacy_name:
        exhibitor.company_name = seed.company_name
        exhibitor.activity_category = seed.activity
        touched = True
    # Never overwrite a page the exhibitor entered themselves.
    if seed.website is not None and exhibitor.website is None:
        exhibitor.website = seed.website
        touched = True
    return exhibitor, touched


def _free_stand(db: Session, stand: Stand | None) -> Stand | None:
    if stand is None:
        return None
    taken = db.scalar(
        select(ExhibitorRegistration.id).where(ExhibitorRegistration.stand_id == stand.id)
    )
    return None if taken else stand


def seed_demo_exhibitors(db: Session, fair: Fair, stand_by_number: dict[str, Stand]) -> bool:
    """Add the demo exhibitors missing from the fair; idempotent."""
    changed = False
    for seed in DEMO_EXHIBITORS:
        exhibitor, touched = _exhibitor(db, seed)
        changed = changed or touched
        registered = db.scalar(
            select(ExhibitorRegistration.id).where(
                ExhibitorRegistration.exhibitor_id == exhibitor.id,
                ExhibitorRegistration.fair_id == fair.id,
            )
        )
        if registered:
            continue
        stand = _free_stand(db, stand_by_number.get(seed.stand) if seed.stand else None)
        db.add(
            ExhibitorRegistration(
                exhibitor_id=exhibitor.id,
                fair_id=fair.id,
                status=seed.status,
                products=seed.products,
                linear_meters=seed.meters,
                needs_electricity=seed.needs_electricity,
                fee_amount=registration_fee(db, fair.id, seed.meters, seed.needs_electricity),
                stand_id=stand.id if stand else None,
                stand_status=seed.stand_status if stand else StandStatus.UNASSIGNED,
                notes="Dossier fictif de démonstration."
                if seed.status == RegistrationStatus.TO_CALL_BACK
                else None,
            )
        )
        changed = True
    db.flush()
    return changed
