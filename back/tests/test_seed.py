from decimal import Decimal

from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.models import (
    DocumentType,
    Exhibitor,
    ExhibitorRegistration,
    Fair,
    FairPricing,
    PartnershipOffer,
    ProgramEvent,
    Site,
    Stand,
    SurveyQuestion,
    Zone,
)
from app.services.demo_data import FAIR_SLUG, seed_demo


def test_seed_loads_the_reference_data_once(db: Session) -> None:
    assert seed_demo(db) is True
    assert seed_demo(db) is False

    fair = db.scalars(select(Fair).where(Fair.slug == FAIR_SLUG)).one()
    pricing = db.scalars(select(FairPricing).where(FairPricing.fair_id == fair.id)).one()
    assert (pricing.base_fee, pricing.base_meters, pricing.extra_meter_fee) == (
        Decimal(50),
        Decimal(3),
        Decimal(10),
    )
    assert pricing.electricity_fee == 0
    assert set(db.scalars(select(Site.name).where(Site.fair_id == fair.id))) == {
        "VEZZANI",
        "PADULA",
    }
    assert sorted(db.scalars(select(PartnershipOffer.price))) == [50, 100, 200, 250, 300]
    assert set(db.scalars(select(DocumentType.code))) == {"kbis", "rc_pro", "ffraac_declaration"}
    # Template questions plus their copy in the fair's survey.
    assert db.scalar(select(func.count()).select_from(SurveyQuestion)) == 16
    assert (db.scalar(select(func.count()).select_from(Zone)) or 0) >= 10
    assert (db.scalar(select(func.count()).select_from(Stand)) or 0) >= 10
    assert (db.scalar(select(func.count()).select_from(ProgramEvent)) or 0) >= 5


def _stand_holders(db: Session, fair: Fair) -> dict[str, str]:
    rows = db.execute(
        select(Stand.number, Exhibitor.company_name)
        .join(ExhibitorRegistration, ExhibitorRegistration.stand_id == Stand.id)
        .join(Exhibitor, Exhibitor.id == ExhibitorRegistration.exhibitor_id)
        .where(ExhibitorRegistration.fair_id == fair.id)
    )
    return {number: name for number, name in rows}


def test_seed_puts_the_fair_exhibitors_on_the_padula_stands(db: Session) -> None:
    seed_demo(db)
    fair = db.scalars(select(Fair).where(Fair.slug == FAIR_SLUG)).one()

    holders = _stand_holders(db, fair)
    assert holders["P1"] == "Tradibois"
    assert holders["P2"] == "Delta Bois — Scierie Sud Corse"
    assert holders["P3"] == "Tèra Structures"
    assert holders["V1"] == "Bois et Déco Rive Sud"
    rows = db.execute(select(Exhibitor.company_name, Exhibitor.website))
    websites = {name: website for name, website in rows}
    assert websites["Tradibois"] == "https://charpentetradibois.fr/"
    assert websites["Dolci Monti"] == "https://www.instagram.com/dolci_monti/"
    assert websites["A Schelta"] is None
    # Only fictitious e-mails: no contact detail of a real company is seeded.
    emails = db.scalars(select(Exhibitor.email).where(Exhibitor.email.is_not(None)))
    assert all(email.endswith("@example.com") for email in emails if email)


def test_seed_renames_the_fictitious_exhibitors_of_an_older_demo(db: Session) -> None:
    seed_demo(db)
    fair = db.scalars(select(Fair).where(Fair.slug == FAIR_SLUG)).one()
    tradibois = db.scalars(
        select(Exhibitor).where(Exhibitor.email == "scierie-demo@example.com")
    ).one()
    tradibois.company_name = "Scierie Démo de la Padula"
    tradibois.website = None
    db.execute(
        delete(ExhibitorRegistration).where(
            ExhibitorRegistration.exhibitor_id.in_(
                select(Exhibitor.id).where(
                    Exhibitor.email.in_(
                        ["delta-bois-demo@example.com", "tera-structures-demo@example.com"]
                    )
                )
            )
        )
    )
    db.commit()

    assert seed_demo(db) is True
    holders = _stand_holders(db, fair)
    assert holders["P1"] == "Tradibois"
    assert holders["P2"] == "Delta Bois — Scierie Sud Corse"
    assert holders["P3"] == "Tèra Structures"
    assert tradibois.website == "https://charpentetradibois.fr/"
    assert seed_demo(db) is False
