"""Personal-link e-mails in French, Italian and Corsican.

The Italian and Corsican wording should be proofread by native speakers before production.
"""

from decimal import Decimal
from enum import StrEnum

from app.core.config import get_settings
from app.core.security import OpaqueToken
from app.models.enums import Locale
from app.services.mailer import Email


class LinkKind(StrEnum):
    # The value is the front-end path segment that reads the token.
    REGISTRATION = "access/registration"
    SPONSORSHIP = "access/sponsorship"
    BOOKING = "access/booking"
    INVITATION = "invitation"


_SUBJECTS = {
    Locale.FR: "FiereLink : votre lien personnel",
    Locale.IT: "FiereLink: il suo link personale",
    Locale.CO: "FiereLink : u vostru ligame persunale",
}

_BODIES = {
    Locale.FR: (
        "Bonjour,\n\n"
        "Voici votre lien personnel pour {purpose} ({event}) :\n{link}\n\n"
        "Ce lien est valable jusqu'au {expires}. Ne le transmettez à personne.\n"
        "Si vous n'êtes pas à l'origine de cette demande, ignorez ce message.\n"
    ),
    Locale.IT: (
        "Buongiorno,\n\n"
        "ecco il suo link personale per {purpose} ({event}):\n{link}\n\n"
        "Il link è valido fino al {expires}. Non lo condivida con nessuno.\n"
        "Se non ha fatto lei questa richiesta, ignori questo messaggio.\n"
    ),
    Locale.CO: (
        "Bonghjornu,\n\n"
        "Eccu u vostru ligame persunale per {purpose} ({event}) :\n{link}\n\n"
        "Stu ligame hè validu sin'à u {expires}. Ùn u date à nimu.\n"
        "S'ellu ùn hè micca voi chì avete fattu sta dumanda, ùn ne tenite micca contu.\n"
    ),
}

_PURPOSES = {
    LinkKind.REGISTRATION: {
        Locale.FR: "suivre et compléter votre inscription d'exposant",
        Locale.IT: "seguire e completare la sua iscrizione come espositore",
        Locale.CO: "seguità è cumplettà a vostra iscrizzione d'espunitore",
    },
    LinkKind.SPONSORSHIP: {
        Locale.FR: "suivre votre demande de partenariat",
        Locale.IT: "seguire la sua richiesta di partenariato",
        Locale.CO: "seguità a vostra dumanda di partenariatu",
    },
    LinkKind.BOOKING: {
        Locale.FR: "retrouver votre réservation d'entrée",
        Locale.IT: "ritrovare la sua prenotazione d'ingresso",
        Locale.CO: "ritruvà a vostra riservazione d'entrata",
    },
    LinkKind.INVITATION: {
        Locale.FR: "rejoindre l'équipe d'organisation",
        Locale.IT: "unirsi alla squadra organizzativa",
        Locale.CO: "ghjunghje à a squadra d'urganizazione",
    },
}


def localized(text: dict[str, str], locale: Locale) -> str:
    """Pick the requested translation, falling back to French, then to any available one."""
    return text.get(locale.value) or text.get(Locale.FR.value) or next(iter(text.values()), "")


def personal_link(kind: LinkKind, locale: Locale, token: str) -> str:
    # The token sits in the URL fragment, which browsers never send to servers or in referrers.
    return f"{get_settings().public_app_url}/{locale.value}/{kind.value}#token={token}"


def personal_link_email(
    *, to: str, kind: LinkKind, locale: Locale, event: str, token: OpaqueToken
) -> Email:
    body = _BODIES[locale].format(
        purpose=_PURPOSES[kind][locale],
        event=event,
        link=personal_link(kind, locale, token.value),
        expires=token.expires_at.strftime("%d/%m/%Y"),
    )
    return Email(to=to, subject=_SUBJECTS[locale], body=body)


_MISSING_SUBJECTS = {
    Locale.FR: "FiereLink : éléments manquants pour votre inscription ({event})",
    Locale.IT: "FiereLink: elementi mancanti per la sua iscrizione ({event})",
    Locale.CO: "FiereLink : elementi mancanti per a vostra iscrizzione ({event})",
}

_MISSING_BODIES = {
    Locale.FR: (
        "Bonjour,\n\n"
        "Votre dossier d'inscription pour {event} est incomplet.\n"
        "Voici les éléments à compléter ou envoyer :\n"
        "{missing_items}\n\n"
        "Complétez votre dossier grâce à votre lien personnel :\n{link}\n\n"
        "Ce lien est valable jusqu'au {expires}. Ne le transmettez à personne.\n"
    ),
    Locale.IT: (
        "Buongiorno,\n\n"
        "la sua domanda di iscrizione per {event} è incompleta.\n"
        "Ecco gli elementi da completare o inviare:\n"
        "{missing_items}\n\n"
        "Completi il suo fascicolo tramite il link personale:\n{link}\n\n"
        "Il link è valido fino al {expires}. Non lo condivida con nessuno.\n"
    ),
    Locale.CO: (
        "Bonghjornu,\n\n"
        "U vostru cartulare d'iscrizzione per {event} ùn hè micca cumpletu.\n"
        "Eccu l'elementi da cumplettà o mandà :\n"
        "{missing_items}\n\n"
        "Cumplettate u vostru cartulare cù u vostru ligame persunale :\n{link}\n\n"
        "Stu ligame hè validu sin'à u {expires}. Ùn u date à nimu.\n"
    ),
}

_STAND_SUBJECTS = {
    Locale.FR: "FiereLink : votre stand est confirmé ({event})",
    Locale.IT: "FiereLink: il suo stand è confermato ({event})",
    Locale.CO: "FiereLink : u vostru stand hè cunfirmatu ({event})",
}

_STAND_BODIES = {
    Locale.FR: (
        "Bonjour,\n\n"
        "Votre inscription pour {event} est confirmée.\n"
        "Votre emplacement attribué : Stand n° {stand_number} — {zone_name} ({site_name}).\n\n"
        "Retrouvez votre dossier avec votre lien personnel :\n{link}\n\n"
        "Ce lien est valable jusqu'au {expires}.\n"
    ),
    Locale.IT: (
        "Buongiorno,\n\n"
        "la sua iscrizione per {event} è confermata.\n"
        "La sua postazione assegnata: Stand n. {stand_number} — {zone_name} ({site_name}).\n\n"
        "Ritrovi il suo fascicolo tramite il link personale:\n{link}\n\n"
        "Il link è valido fino al {expires}.\n"
    ),
    Locale.CO: (
        "Bonghjornu,\n\n"
        "A vostra iscrizzione per {event} hè cunfirmata.\n"
        "U vostru piazzamentu : Stand n° {stand_number} — {zone_name} ({site_name}).\n\n"
        "Ritruvate u vostru cartulare cù u vostru ligame persunale :\n{link}\n\n"
        "Stu ligame hè validu sin'à u {expires}.\n"
    ),
}


def missing_documents_email(
    *,
    to: str,
    locale: Locale,
    event: str,
    missing_items: str,
    token: OpaqueToken,
) -> Email:
    return Email(
        to=to,
        subject=_MISSING_SUBJECTS[locale].format(event=event),
        body=_MISSING_BODIES[locale].format(
            event=event,
            missing_items=missing_items,
            link=personal_link(LinkKind.REGISTRATION, locale, token.value),
            expires=token.expires_at.strftime("%d/%m/%Y"),
        ),
    )


def stand_confirmed_email(
    *,
    to: str,
    locale: Locale,
    event: str,
    stand_number: str,
    zone_name: str,
    site_name: str,
    token: OpaqueToken,
) -> Email:
    return Email(
        to=to,
        subject=_STAND_SUBJECTS[locale].format(event=event),
        body=_STAND_BODIES[locale].format(
            event=event,
            stand_number=stand_number,
            zone_name=zone_name,
            site_name=site_name,
            link=personal_link(LinkKind.REGISTRATION, locale, token.value),
            expires=token.expires_at.strftime("%d/%m/%Y"),
        ),
    )


_QUOTE_SUBJECTS = {
    Locale.FR: "FiereLink : votre devis de partenariat ({event})",
    Locale.IT: "FiereLink: il suo preventivo di partenariato ({event})",
    Locale.CO: "FiereLink : u vostru preventivu di partenariatu ({event})",
}

_QUOTE_BODIES = {
    Locale.FR: (
        "Bonjour,\n\n"
        "Merci pour votre demande de partenariat pour {event}.\n"
        "Notre devis s'élève à {amount}.\n\n"
        "Acceptez-le, puis envoyez votre logo et votre visuel grâce à votre lien personnel :\n"
        "{link}\n\n"
        "Ce lien est valable jusqu'au {expires}. Ne le transmettez à personne.\n"
    ),
    Locale.IT: (
        "Buongiorno,\n\n"
        "grazie per la sua richiesta di partenariato per {event}.\n"
        "Il nostro preventivo è di {amount}.\n\n"
        "Lo accetti, poi invii il suo logo e la sua grafica tramite il link personale:\n"
        "{link}\n\n"
        "Il link è valido fino al {expires}. Non lo condivida con nessuno.\n"
    ),
    Locale.CO: (
        "Bonghjornu,\n\n"
        "Vi ringraziemu per a vostra dumanda di partenariatu per {event}.\n"
        "U nostru preventivu hè di {amount}.\n\n"
        "Accettatelu, po mandate u vostru logò è a vostra grafica cù u vostru ligame persunale :\n"
        "{link}\n\n"
        "Stu ligame hè validu sin'à u {expires}. Ùn u date à nimu.\n"
    ),
}


def euros(amount: Decimal, locale: Locale) -> str:
    """Amount as written in the e-mail's language: 1 200,00 € in French, 1.200,00 € in Italian."""
    grouped = f"{amount:,.2f}"
    thousands = "." if locale == Locale.IT else "\u202f"
    return grouped.replace(",", "#").replace(".", ",").replace("#", thousands) + " €"


def quote_email(
    *, to: str, locale: Locale, event: str, amount: Decimal, token: OpaqueToken
) -> Email:
    return Email(
        to=to,
        subject=_QUOTE_SUBJECTS[locale].format(event=event),
        body=_QUOTE_BODIES[locale].format(
            event=event,
            amount=euros(amount, locale),
            link=personal_link(LinkKind.SPONSORSHIP, locale, token.value),
            expires=token.expires_at.strftime("%d/%m/%Y"),
        ),
    )
