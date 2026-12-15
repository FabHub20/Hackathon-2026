"""Demo data built only from the association's public reference data: no personal data.

Labels are given in French and Italian; Corsican translations are left to native speakers,
and the front end falls back to French.
"""

from datetime import date
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import (
    DocumentType,
    Fair,
    FairPricing,
    Organization,
    PartnershipOffer,
    Site,
    Skill,
    Survey,
    SurveyQuestion,
    SurveyQuestionOption,
    SurveyTemplate,
)
from app.models.enums import (
    BookletFormat,
    DocumentScope,
    FairStatus,
    Locale,
    QuestionType,
    StatKey,
    SurveyStatus,
)
from app.services.demo_live_fair import seed_live_demo_fair
from app.services.demo_map_data import seed_demo_map_and_program
from app.services.surveys import copy_template_questions

ORGANIZATION_SLUG = "a-leva"
FAIR_SLUG = "festa-di-u-legnu-2027"

type Label = dict[str, str]
type Choice = tuple[str, Label]


def _label(fr: str, it: str, co: str) -> Label:
    return {Locale.FR: fr, Locale.IT: it, Locale.CO: co}


_DOCUMENT_TYPES: list[tuple[str, Label, bool]] = [
    ("kbis", _label("Extrait Kbis", "Estratto Kbis", "Estrattu Kbis"), False),
    (
        "rc_pro",
        _label(
            "Attestation d'assurance responsabilité civile professionnelle",
            "Attestato di assicurazione di responsabilità civile professionale",
            "Attestazione d'assicuranza di rispunsabilità civile prufessiunale",
        ),
        True,
    ),
    (
        "ffraac_declaration",
        _label(
            "Déclaration sur l'honneur FFRAAC",
            "Dichiarazione sostitutiva FFRAAC",
            "Dichjarazione nant'à l'onore FFRAAC",
        ),
        False,
    ),
]

_SKILLS: list[tuple[str, Label]] = [
    ("bar", _label("Bar", "Bar", "Bar")),
    ("kitchen", _label("Cuisine", "Cucina", "Cucina")),
    ("parking", _label("Parking", "Parcheggio", "Parcheghju")),
    ("reception", _label("Accueil", "Accoglienza", "Accolta")),
    ("security", _label("Sécurité", "Sicurezza", "Sicurità")),
    ("setup", _label("Montage", "Allestimento", "Muntatura")),
    ("first_aid", _label("Secours", "Primo soccorso", "Succorsu")),
    (
        "sponsor_canvassing",
        _label("Démarchage des partenaires", "Ricerca di sponsor", "Ricerca di partenarii"),
    ),
    ("social_media", _label("Réseaux sociaux", "Social network", "Reti suciale")),
]

# 2027 booklet order form prices.
_BOOKLET_OFFERS: list[tuple[str, Label, int, BookletFormat, str]] = [
    (
        "quarter_page",
        _label("Quart de page", "Quarto di pagina", "Quartu di pagina"),
        50,
        BookletFormat.QUARTER,
        "0.25",
    ),
    (
        "half_page",
        _label("Demi-page", "Mezza pagina", "Meza pagina"),
        100,
        BookletFormat.HALF,
        "0.5",
    ),
    (
        "full_page",
        _label("Page entière", "Pagina intera", "Pagina sana"),
        200,
        BookletFormat.FULL,
        "1",
    ),
    (
        "inside_back_cover",
        _label("3e de couverture", "Terza di copertina", "3a di cuperta"),
        250,
        BookletFormat.INSIDE_BACK_COVER,
        "1",
    ),
    (
        "back_cover",
        _label("4e de couverture", "Quarta di copertina", "4a di cuperta"),
        300,
        BookletFormat.BACK_COVER,
        "1",
    ),
]

_BOOKLET_BENEFITS = _label(
    "Encart dans le livret de la foire",
    "Inserzione nel libretto della fiera",
    "Inseritu in u librettu di a fiera",
)


def _choices(*items: tuple[str, str, str, str]) -> list[Choice]:
    return [(code, _label(fr, it, co)) for code, fr, it, co in items]


_QUESTIONS: list[tuple[StatKey, QuestionType, Label, Label | None, list[Choice]]] = [
    (
        StatKey.AGE_BRACKET,
        QuestionType.SINGLE_CHOICE,
        _label("Quel âge avez-vous ?", "Quanti anni ha?", "Chì età avete ?"),
        None,
        _choices(
            ("under_18", "Moins de 18 ans", "Meno di 18 anni", "Menu di 18 anni"),
            ("18_25", "De 18 à 25 ans", "Da 18 a 25 anni", "Da 18 à 25 anni"),
            ("26_40", "De 26 à 40 ans", "Da 26 a 40 anni", "Da 26 à 40 anni"),
            ("41_60", "De 41 à 60 ans", "Da 41 a 60 anni", "Da 41 à 60 anni"),
            ("61_75", "De 61 à 75 ans", "Da 61 a 75 anni", "Da 61 à 75 anni"),
            ("over_75", "Plus de 75 ans", "Più di 75 anni", "Più di 75 anni"),
        ),
    ),
    (
        StatKey.DISCOVERY_CHANNEL,
        QuestionType.MULTIPLE_CHOICE,
        _label(
            "Comment avez-vous connu la foire ?",
            "Come ha conosciuto la fiera?",
            "Cumu avete cunnisciutu a fiera ?",
        ),
        _label(
            "Plusieurs réponses possibles.",
            "Sono possibili più risposte.",
            "Parechje risposte sò pussibule.",
        ),
        _choices(
            ("word_of_mouth", "Bouche-à-oreille", "Passaparola", "Bocca à orechja"),
            ("facebook", "Facebook", "Facebook", "Facebook"),
            ("instagram", "Instagram", "Instagram", "Instagram"),
            ("poster", "Affiche", "Manifesto", "Affissu"),
            ("booklet", "Livret", "Libretto", "Librettu"),
            ("press", "Presse", "Stampa", "Stampa"),
            ("radio", "Radio", "Radio", "Radiu"),
            ("tourist_office", "Office de tourisme", "Ufficio turistico", "Uffiziu di u turismu"),
            ("road_sign", "Panneau routier", "Cartello stradale", "Pannellu stradale"),
            ("exhibitor", "Un exposant", "Un espositore", "Un espunitore"),
            ("other", "Autre", "Altro", "Altru"),
        ),
    ),
    (
        StatKey.ORIGIN,
        QuestionType.SINGLE_CHOICE,
        _label("D'où venez-vous ?", "Da dove viene?", "Da induve venite ?"),
        None,
        _choices(
            (
                "local",
                "De la commune ou des alentours",
                "Dal comune o dai dintorni",
                "Da a cumuna o da i circondi",
            ),
            (
                "department",
                "Du reste du département",
                "Dal resto del dipartimento",
                "Da u restu di u dipartimentu",
            ),
            (
                "other_corsica",
                "De l'autre département de Corse",
                "Dall'altro dipartimento della Corsica",
                "Da l'altru dipartimentu di Corsica",
            ),
            (
                "mainland_france",
                "De France continentale",
                "Dalla Francia continentale",
                "Da a Francia cuntinentale",
            ),
            ("italy", "D'Italie", "Dall'Italia", "D'Italia"),
            ("other_country", "D'un autre pays", "Da un altro paese", "Da un altru paese"),
        ),
    ),
    (
        StatKey.GROUP_TYPE,
        QuestionType.SINGLE_CHOICE,
        _label(
            "Avec qui visitez-vous la foire ?",
            "Con chi visita la fiera?",
            "Cù quale visitate a fiera ?",
        ),
        None,
        _choices(
            ("alone", "Seul ou seule", "Da solo o da sola", "Solu o sola"),
            ("couple", "En couple", "In coppia", "In coppia"),
            (
                "family",
                "En famille avec des enfants",
                "In famiglia con bambini",
                "In famiglia cù i zitelli",
            ),
            ("friends", "Entre amis", "Con amici", "Trà amichi"),
            (
                "organized_group",
                "En groupe organisé",
                "In un gruppo organizzato",
                "In un gruppu urganizatu",
            ),
        ),
    ),
    (
        StatKey.VISIT_COUNT,
        QuestionType.SINGLE_CHOICE,
        _label(
            "Combien de fois êtes-vous venu à la foire ?",
            "Quante volte è venuto alla fiera?",
            "Quante volte site vinutu à a fiera ?",
        ),
        None,
        _choices(
            ("first", "C'est ma première visite", "È la mia prima visita", "Hè a mo prima visita"),
            ("2_5", "De 2 à 5 fois", "Da 2 a 5 volte", "Da 2 à 5 volte"),
            ("over_5", "Plus de 5 fois", "Più di 5 volte", "Più di 5 volte"),
        ),
    ),
    (
        StatKey.STAY,
        QuestionType.SINGLE_CHOICE,
        _label(
            "Où dormez-vous ce week-end ?",
            "Dove dorme questo fine settimana?",
            "Induve durmite sta fine di settimana ?",
        ),
        None,
        _choices(
            (
                "day_trip",
                "Je viens pour la journée",
                "Vengo per la giornata",
                "Vengu per a ghjurnata",
            ),
            (
                "local_lodging",
                "Dans un hébergement de la région",
                "In un alloggio della zona",
                "In un alloghju di a regione",
            ),
            ("resident", "J'habite dans la région", "Abito nella zona", "Stò in a regione"),
        ),
    ),
    (
        StatKey.SATISFACTION,
        QuestionType.SCALE_1_5,
        _label(
            "Êtes-vous satisfait de la foire ?",
            "È soddisfatto della fiera?",
            "Site cuntentu di a fiera ?",
        ),
        _label(
            "1 = pas du tout, 5 = tout à fait.",
            "1 = per niente, 5 = moltissimo.",
            "1 = per nunda, 5 = di sicuru.",
        ),
        [],
    ),
    (
        StatKey.NEXT_YEAR,
        QuestionType.SHORT_TEXT,
        _label(
            "Qu'aimeriez-vous trouver l'an prochain ?",
            "Cosa vorrebbe trovare l'anno prossimo?",
            "Chì vi piacerebbe di truvà l'annu chì vene ?",
        ),
        _label(
            "N'écrivez ni votre nom ni vos coordonnées.",
            "Non scriva né il suo nome né i suoi recapiti.",
            "Ùn scrivite nè u vostru nome nè e vostre cuurdinate.",
        ),
        [],
    ),
]


def _add_survey_template(db: Session, organization: Organization) -> SurveyTemplate:
    template = SurveyTemplate(
        organization_id=organization.id,
        name="Sondage visiteurs",
        description="Questions standard, comparables d'une édition à l'autre.",
    )
    db.add(template)
    db.flush()
    for position, (stat_key, question_type, label, help_text, choices) in enumerate(_QUESTIONS):
        question = SurveyQuestion(
            template_id=template.id,
            position=position,
            type=question_type,
            label=label,
            help_text=help_text,
            # Every question can be skipped: visitors are never forced to disclose anything.
            required=False,
            stat_key=stat_key,
        )
        db.add(question)
        db.flush()
        db.add_all(
            SurveyQuestionOption(question_id=question.id, position=index, code=code, label=text)
            for index, (code, text) in enumerate(choices)
        )
    return template


def _add_fair(db: Session, organization: Organization, template: SurveyTemplate) -> None:
    name = {locale: "Festa di u Legnu e di a Furesta" for locale in Locale}
    fair = Fair(
        organization_id=organization.id,
        name=name,
        slug=FAIR_SLUG,
        description=_label(
            "Foire du bois et de la forêt, à Vezzani et dans la forêt de la Padula.",
            "Fiera del legno e del bosco, a Vezzani e nella foresta della Padula.",
            "Fiera di u legnu è di a furesta, in Vezzani è in a furesta di a Padula.",
        ),
        edition=30,
        start_date=date(2027, 7, 10),
        end_date=date(2027, 7, 11),
        status=FairStatus.REGISTRATIONS_OPEN,
    )
    db.add(fair)
    db.flush()
    db.add_all(
        [
            # Electricity is included in the 2027 flat rate.
            FairPricing(
                fair_id=fair.id,
                base_fee=Decimal(50),
                base_meters=Decimal(3),
                extra_meter_fee=Decimal(10),
                electricity_fee=Decimal(0),
                entry_fee=Decimal(3),
                payment_cashing_date=date(2027, 7, 13),
            ),
            Site(
                fair_id=fair.id,
                name="VEZZANI",
                address="Vezzani, Haute-Corse",
                latitude=Decimal("42.173600"),
                longitude=Decimal("9.246400"),
            ),
            Site(
                fair_id=fair.id,
                name="PADULA",
                address="Forêt de la Padula, Noceta, Haute-Corse",
                latitude=Decimal("42.192000"),
                longitude=Decimal("9.205000"),
            ),
        ]
    )
    db.add_all(
        PartnershipOffer(
            fair_id=fair.id,
            code=code,
            name=label,
            benefits=_BOOKLET_BENEFITS,
            price=Decimal(price),
            booklet_format=booklet_format,
            booklet_page_fraction=Decimal(fraction),
            sort_order=index,
        )
        for index, (code, label, price, booklet_format, fraction) in enumerate(_BOOKLET_OFFERS)
    )
    survey = Survey(
        fair_id=fair.id,
        template_id=template.id,
        title=_label(
            "Votre avis sur la foire", "La sua opinione sulla fiera", "U vostru parè nant'à a fiera"
        ),
        public_slug=FAIR_SLUG,
        status=SurveyStatus.OPEN,
    )
    db.add(survey)
    db.flush()
    copy_template_questions(db, survey.id, template.id)
    seed_demo_map_and_program(db, fair)


def seed_demo(db: Session) -> bool:
    """Create the demo organization and its 2027 fair. Returns False if already complete."""
    exists = db.scalar(select(Organization.id).where(Organization.slug == ORGANIZATION_SLUG))
    if exists is not None:
        organization = db.get_one(Organization, exists)
        changed = False
        fair = db.scalars(select(Fair).where(Fair.slug == FAIR_SLUG)).one_or_none()
        if fair is not None and seed_demo_map_and_program(db, fair):
            changed = True
        if seed_live_demo_fair(db, organization):
            changed = True
        if changed:
            db.commit()
            return True
        return False
    organization = Organization(
        name="A Leva",
        slug=ORGANIZATION_SLUG,
        country="FR",
        default_locale=Locale.FR,
        federation="FFRAAC",
    )
    db.add(organization)
    db.flush()
    db.add_all(
        DocumentType(
            organization_id=organization.id,
            code=code,
            label=label,
            applies_to=DocumentScope.EXHIBITOR,
            required=True,
            has_expiry=has_expiry,
        )
        for code, label, has_expiry in _DOCUMENT_TYPES
    )
    db.add_all(
        Skill(organization_id=organization.id, code=code, label=label) for code, label in _SKILLS
    )
    template = _add_survey_template(db, organization)
    _add_fair(db, organization, template)
    seed_live_demo_fair(db, organization)
    db.commit()
    return True
