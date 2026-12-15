"""E-mail reminders sent to volunteers the day before their shift (run daily from the CLI).

The Italian and Corsican wording should be proofread by native speakers before production.
"""

from dataclasses import dataclass
from datetime import UTC, datetime, time, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models import Fair, ShiftAssignment, Site, User, Zone
from app.models import Shift as ShiftRow
from app.models.enums import Locale, ShiftAssignmentStatus
from app.services.emails import localized
from app.services.mailer import Email, send_email
from app.services.shift_suggestions import FAIR_TIME_ZONE

_REMINDED_STATUSES = (ShiftAssignmentStatus.PROPOSED, ShiftAssignmentStatus.ACCEPTED)

_SUBJECTS = {
    Locale.FR: "FiereLink : votre créneau de bénévole demain ({event})",
    Locale.IT: "FiereLink: il suo turno di volontariato domani ({event})",
    Locale.CO: "FiereLink : u vostru turnu di vuluntariu dumane ({event})",
}

_BODIES = {
    Locale.FR: (
        "Bonjour {name},\n\n"
        "Petit rappel : vous aidez demain à {event}.\n\n"
        "Créneau : {title}\n"
        "Le {day}, de {start} à {end}\n"
        "Lieu : {place}\n"
        "{contact}\n"
        "Retrouvez tous vos créneaux ici :\n{link}\n\n"
        "Si vous ne pouvez plus venir, prévenez l'association au plus vite. Merci !\n"
    ),
    Locale.IT: (
        "Buongiorno {name},\n\n"
        "un piccolo promemoria: domani dà una mano a {event}.\n\n"
        "Turno: {title}\n"
        "Il {day}, dalle {start} alle {end}\n"
        "Luogo: {place}\n"
        "{contact}\n"
        "Ritrovi tutti i suoi turni qui:\n{link}\n\n"
        "Se non può più venire, avvisi l'associazione il prima possibile. Grazie!\n"
    ),
    Locale.CO: (
        "Bonghjornu {name},\n\n"
        "Un picculu richjamu : dumane date una manu à {event}.\n\n"
        "Turnu : {title}\n"
        "U {day}, da {start} à {end}\n"
        "Locu : {place}\n"
        "{contact}\n"
        "Ritruvate tutti i vostri turni quì :\n{link}\n\n"
        "S'è ùn pudete più vene, avvisate l'associu u più prestu pussibule. Grazie !\n"
    ),
}

_CONTACT = {
    Locale.FR: "Personne à appeler sur place : {name}{phone}\n",
    Locale.IT: "Persona da chiamare sul posto: {name}{phone}\n",
    Locale.CO: "Persona da chjamà nant'à u locu : {name}{phone}\n",
}

_UNKNOWN_PLACE = {Locale.FR: "à confirmer", Locale.IT: "da confermare", Locale.CO: "à cunfirmà"}


@dataclass(frozen=True)
class ReminderReport:
    sent: int


def _place(zone: Zone | None, site: Site | None, locale: Locale) -> str:
    parts = [localized(zone.name, locale)] if zone else []
    if site is not None:
        parts.append(site.name)
        if site.address:
            parts.append(site.address)
    return " — ".join(parts) if parts else _UNKNOWN_PLACE[locale]


def reminder_email(
    *,
    user: User,
    shift: ShiftRow,
    fair: Fair,
    zone: Zone | None,
    site: Site | None,
    contact: User | None,
) -> Email:
    locale = user.locale
    starts = shift.starts_at.astimezone(FAIR_TIME_ZONE)
    ends = shift.ends_at.astimezone(FAIR_TIME_ZONE)
    event = localized(fair.name, locale)
    contact_line = (
        _CONTACT[locale].format(
            name=contact.full_name, phone=f" ({contact.phone})" if contact.phone else ""
        )
        if contact is not None and contact.deleted_at is None
        else ""
    )
    body = _BODIES[locale].format(
        name=user.full_name,
        event=event,
        title=localized(shift.title, locale),
        day=starts.strftime("%d/%m/%Y"),
        start=starts.strftime("%H:%M"),
        end=ends.strftime("%H:%M"),
        place=_place(zone, site, locale),
        contact=contact_line,
        link=f"{get_settings().public_app_url}/{locale.value}/dashboard/my-shifts",
    )
    return Email(to=user.email, subject=_SUBJECTS[locale].format(event=event), body=body)


def send_shift_reminders(db: Session, now: datetime | None = None) -> ReminderReport:
    """E-mail every volunteer whose shift starts tomorrow (fair time), once per assignment."""
    now = now or datetime.now(UTC)
    tomorrow = now.astimezone(FAIR_TIME_ZONE).date() + timedelta(days=1)
    window_start = datetime.combine(tomorrow, time(0), tzinfo=FAIR_TIME_ZONE)
    window_end = window_start + timedelta(days=1)
    rows = db.execute(
        select(ShiftAssignment, ShiftRow, User, Fair)
        .join(ShiftRow, ShiftRow.id == ShiftAssignment.shift_id)
        .join(User, User.id == ShiftAssignment.user_id)
        .join(Fair, Fair.id == ShiftRow.fair_id)
        .where(
            ShiftAssignment.status.in_(_REMINDED_STATUSES),
            ShiftAssignment.reminder_sent_at.is_(None),
            ShiftRow.starts_at >= window_start,
            ShiftRow.starts_at < window_end,
            User.deleted_at.is_(None),
        )
        .order_by(ShiftRow.starts_at)
    ).all()
    sent = 0
    for assignment, shift, user, fair in rows:
        zone = db.get(Zone, shift.zone_id) if shift.zone_id else None
        site = db.get(Site, zone.site_id) if zone else None
        contact = db.get(User, shift.contact_id) if shift.contact_id else None
        send_email(
            reminder_email(user=user, shift=shift, fair=fair, zone=zone, site=site, contact=contact)
        )
        # Committed one by one: a mail server failure never re-sends the reminders already out.
        assignment.reminder_sent_at = now
        db.commit()
        sent += 1
    return ReminderReport(sent=sent)
