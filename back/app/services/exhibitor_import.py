"""Local CLI importer for legacy Excel (.xlsx) exhibitor lists.

Merges duplicates first by normalised SIRET, then by normalised company name.
Never run this on production servers with unverified uploads; keep legacy files private.
"""

import re
import unicodedata
import xml.etree.ElementTree as ET
import zipfile
from dataclasses import dataclass
from decimal import Decimal, InvalidOperation
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Exhibitor, ExhibitorRegistration, Fair
from app.models.enums import ActivityCategory, LegalIdType, RegistrationStatus
from app.services.legal_ids import apply_legal_id, normalize_legal_id
from app.services.pricing import registration_fee

_SPREADSHEET_NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
_REL_NS = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"
_PKG_REL_NS = "{http://schemas.openxmlformats.org/package/2006/relationships}"

_LEGAL_FORMS = re.compile(
    r"\b(sarl|sas|sasu|eurl|earl|gaec|ei|eirl|sa|srl|spa|sc|sci|snc|association|asso)\b"
)
_NON_ALNUM = re.compile(r"[^a-z0-9]+")
_CELL_COL = re.compile(r"^([A-Z]+)")
_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
_PHONE_RE = re.compile(r"^\+?[0-9 .()-]{6,32}$")

_HEADER_ALIASES: dict[str, tuple[str, ...]] = {
    "company_name": (
        "entreprise",
        "societe",
        "raison sociale",
        "exposant",
        "nom entreprise",
        "nom de l entreprise",
        "company",
        "nom commercial",
        "enseigne",
        "denomination",
    ),
    "contact_name": ("contact", "nom prenom", "responsable", "interlocuteur", "dirigeant"),
    "email": ("email", "e mail", "mail", "courriel", "adresse mail", "adresse e mail"),
    "phone": ("telephone", "tel", "portable", "mobile", "numero", "phone"),
    "siret": ("siret", "n siret", "numero siret", "identifiant", "siren"),
    "activity": ("activite", "domaine", "categorie", "metier", "type", "code activite"),
    "products": ("produits", "produit", "articles", "specialites"),
    "address": ("adresse", "rue"),
    "postal_code": ("code postal", "cp"),
    "city": ("commune", "ville", "localite"),
    "linear_meters": ("metres", "longueur", "ml", "metres lineaires", "taille stand", "stand m"),
    "needs_electricity": ("electricite", "elec", "courant"),
    "needs_gazebo": ("barnum", "chapiteau", "tente"),
    "status": ("statut", "etat", "suivi", "dossier"),
    "notes": ("notes", "remarques", "observations", "commentaires"),
}

_ACTIVITY_KEYWORDS: tuple[tuple[ActivityCategory, tuple[str, ...]], ...] = (
    (ActivityCategory.FOOD, ("alim", "aliment", "fromage", "charcut", "miel", "vin", "biscuit")),
    (ActivityCategory.WOOD_CRAFT, ("bois", "menuis", "ebenist", "tourn", "sculp")),
    (ActivityCategory.FORESTRY, ("foret", "scier", "forest", "bucher", "troncon")),
    (ActivityCategory.COSMETICS, ("cosmet", "savon", "huile essentielle", "immortelle")),
    (ActivityCategory.INSTITUTION, ("instit", "mairie", "pnrc", "odarc", "musee", "office")),
    (ActivityCategory.MISC_CRAFT, ("art", "artisan", "bijou", "poter", "ceram", "coutel", "cuir")),
)


@dataclass
class ImportReport:
    rows_read: int = 0
    created: int = 0
    merged: int = 0
    skipped: int = 0
    registrations_created: int = 0
    malformed_emails: int = 0
    invalid_sirets: int = 0


def _strip_accents(value: str) -> str:
    normalized = unicodedata.normalize("NFKD", value)
    return "".join(char for char in normalized if not unicodedata.combining(char))


def normalize_company_name(name: str) -> str:
    """Canonical company name used as secondary duplicate key after SIRET."""
    cleaned = _strip_accents(name).lower()
    cleaned = _NON_ALNUM.sub(" ", cleaned)
    cleaned = _LEGAL_FORMS.sub(" ", cleaned)
    return " ".join(cleaned.split())


def _normalize_header(text: str) -> str:
    return " ".join(_NON_ALNUM.sub(" ", _strip_accents(text).lower()).split())


def _parse_xml_safe(data: bytes) -> ET.Element:
    if b"<!DOCTYPE" in data or b"<!ENTITY" in data:
        msg = "Refusing XML with DTD or entity declarations"
        raise ValueError(msg)
    # Local operator-supplied xlsx files only; DTD/entities rejected above.
    return ET.fromstring(data)  # noqa: S314


def _col_index(cell_ref: str) -> int:
    match = _CELL_COL.match(cell_ref)
    if not match:
        return 0
    index = 0
    for char in match.group(1):
        index = index * 26 + (ord(char) - ord("A") + 1)
    return index - 1


def _read_shared_strings(archive: zipfile.ZipFile) -> list[str]:
    if "xl/sharedStrings.xml" not in archive.namelist():
        return []
    root = _parse_xml_safe(archive.read("xl/sharedStrings.xml"))
    strings: list[str] = []
    for item in root.findall(f"{_SPREADSHEET_NS}si"):
        parts = [node.text or "" for node in item.iter(f"{_SPREADSHEET_NS}t")]
        strings.append("".join(parts))
    return strings


def _sheet_paths(archive: zipfile.ZipFile) -> list[str]:
    if "xl/workbook.xml" not in archive.namelist():
        return []
    wb = _parse_xml_safe(archive.read("xl/workbook.xml"))
    rels_by_id: dict[str, str] = {}
    if "xl/_rels/workbook.xml.rels" in archive.namelist():
        rels = _parse_xml_safe(archive.read("xl/_rels/workbook.xml.rels"))
        for rel in rels.findall(f"{_PKG_REL_NS}Relationship"):
            rel_id = rel.attrib.get("Id")
            target = rel.attrib.get("Target")
            if rel_id and target:
                rels_by_id[rel_id] = target.lstrip("/")
    paths: list[str] = []
    for sheet in wb.iter(f"{_SPREADSHEET_NS}sheet"):
        rel_id = sheet.attrib.get(f"{_REL_NS}id")
        if rel_id and rel_id in rels_by_id:
            target = rels_by_id[rel_id]
            full = target if target.startswith("xl/") else f"xl/{target}"
            if full in archive.namelist():
                paths.append(full)
    return paths


def read_xlsx_rows(path: Path) -> list[dict[str, str]]:
    """Read every worksheet of an .xlsx file into dicts keyed by normalised column header."""
    records: list[dict[str, str]] = []
    with zipfile.ZipFile(path) as archive:
        shared = _read_shared_strings(archive)
        for sheet_path in _sheet_paths(archive):
            root = _parse_xml_safe(archive.read(sheet_path))
            raw_rows: list[list[str]] = []
            for row in root.iter(f"{_SPREADSHEET_NS}row"):
                values: list[str] = []
                for cell in row.findall(f"{_SPREADSHEET_NS}c"):
                    col = _col_index(cell.attrib.get("r", ""))
                    while len(values) <= col:
                        values.append("")
                    cell_type = cell.attrib.get("t", "")
                    if cell_type == "inlineStr":
                        parts = [node.text or "" for node in cell.iter(f"{_SPREADSHEET_NS}t")]
                        values[col] = "".join(parts).strip()
                    else:
                        v_node = cell.find(f"{_SPREADSHEET_NS}v")
                        raw = (v_node.text or "").strip() if v_node is not None else ""
                        if cell_type == "s" and raw.isdigit() and int(raw) < len(shared):
                            values[col] = shared[int(raw)].strip()
                        else:
                            values[col] = raw
                if any(values):
                    raw_rows.append(values)
            if len(raw_rows) < 2:
                continue
            headers = [_normalize_header(cell) for cell in raw_rows[0]]
            for row_values in raw_rows[1:]:
                record = {
                    headers[idx]: row_values[idx]
                    for idx in range(min(len(headers), len(row_values)))
                    if headers[idx] and row_values[idx]
                }
                if record:
                    records.append(record)
    return records


def _extract_field(row: dict[str, str], field: str) -> str | None:
    aliases = _HEADER_ALIASES[field]
    for alias in aliases:
        if alias in row:
            return row[alias].strip()
    for header, value in row.items():
        if any(alias in header for alias in aliases):
            return value.strip()
    return None


def _parse_activity(raw: str | None) -> ActivityCategory:
    if not raw:
        return ActivityCategory.OTHER
    lowered = _strip_accents(raw).lower()
    for category, keywords in _ACTIVITY_KEYWORDS:
        if any(keyword in lowered for keyword in keywords):
            return category
    return ActivityCategory.OTHER


def _parse_bool(raw: str | None) -> bool:
    if not raw:
        return False
    return _strip_accents(raw).lower() in {"oui", "o", "yes", "y", "true", "1", "x"}


def _parse_meters(raw: str | None) -> Decimal:
    if not raw:
        return Decimal(3)
    match = re.search(r"\d+(?:[.,]\d+)?", raw)
    if not match:
        return Decimal(3)
    try:
        value = Decimal(match.group(0).replace(",", "."))
    except InvalidOperation:
        return Decimal(3)
    return value if value > 0 else Decimal(3)


def _parse_status(raw: str | None) -> RegistrationStatus:
    if not raw:
        return RegistrationStatus.DRAFT
    lowered = _strip_accents(raw).lower()
    if "rappel" in lowered:
        return RegistrationStatus.TO_CALL_BACK
    if "complet" in lowered:
        return RegistrationStatus.COMPLETE
    if "confirm" in lowered or "valid" in lowered:
        return RegistrationStatus.CONFIRMED
    if "incomplet" in lowered or "manqu" in lowered:
        return RegistrationStatus.INCOMPLETE
    if "refus" in lowered:
        return RegistrationStatus.REJECTED
    if "annul" in lowered:
        return RegistrationStatus.CANCELLED
    return RegistrationStatus.DRAFT


def _clean_email(raw: str | None, report: ImportReport) -> str | None:
    if not raw:
        return None
    cleaned = raw.strip().lower()
    if _EMAIL_RE.match(cleaned) and len(cleaned) <= 254:
        return cleaned
    report.malformed_emails += 1
    return None


def _clean_phone(raw: str | None) -> str | None:
    if not raw:
        return None
    cleaned = raw.strip()
    return cleaned if _PHONE_RE.match(cleaned) else None


def _merge_missing_fields(
    exhibitor: Exhibitor,
    *,
    contact_name: str | None,
    email: str | None,
    phone: str | None,
    siret: str | None,
    activity: ActivityCategory,
    activity_detail: str | None,
    address: str | None,
    postal_code: str | None,
    city: str | None,
) -> None:
    if contact_name and not exhibitor.contact_name:
        exhibitor.contact_name = contact_name[:200]
    if email and not exhibitor.email:
        exhibitor.email = email
    if phone and not exhibitor.phone:
        exhibitor.phone = phone
    if siret and not exhibitor.legal_id:
        changes = {"legal_id_type": LegalIdType.SIRET, "legal_id": siret[:50]}
        exhibitor.legal_id_type = LegalIdType.SIRET
        exhibitor.legal_id = siret[:50]
        apply_legal_id(exhibitor, changes, is_new=False)
    if activity != ActivityCategory.OTHER and exhibitor.activity_category == ActivityCategory.OTHER:
        exhibitor.activity_category = activity
    if activity_detail and not exhibitor.activity_detail:
        exhibitor.activity_detail = activity_detail[:5000]
    if address and not exhibitor.address:
        exhibitor.address = address[:5000]
    if postal_code and not exhibitor.postal_code:
        exhibitor.postal_code = postal_code[:20]
    if city and not exhibitor.city:
        exhibitor.city = city[:100]


def import_exhibitors_from_xlsx(
    db: Session,
    paths: list[Path],
    *,
    fair_slug: str | None = None,
    dry_run: bool = False,
) -> ImportReport:
    """Import exhibitors from one or more Excel workbooks, deduplicating by SIRET then name."""
    report = ImportReport()
    fair: Fair | None = None
    if fair_slug is not None:
        fair = db.scalars(select(Fair).where(Fair.slug == fair_slug)).one_or_none()
        if fair is None:
            msg = f"Fair not found: {fair_slug}"
            raise ValueError(msg)

    by_siret: dict[str, Exhibitor] = {}
    by_name: dict[str, Exhibitor] = {}
    for existing in db.scalars(select(Exhibitor).where(Exhibitor.deleted_at.is_(None))).all():
        if existing.legal_id_type == LegalIdType.SIRET and existing.legal_id:
            by_siret[normalize_legal_id(existing.legal_id, LegalIdType.SIRET)] = existing
        key = normalize_company_name(existing.company_name)
        if key:
            by_name.setdefault(key, existing)

    existing_registrations: set[object] = set()
    if fair is not None:
        existing_registrations = set(
            db.scalars(
                select(ExhibitorRegistration.exhibitor_id).where(
                    ExhibitorRegistration.fair_id == fair.id
                )
            ).all()
        )

    for path in paths:
        for row in read_xlsx_rows(path):
            report.rows_read += 1
            company = _extract_field(row, "company_name")
            if not company:
                report.skipped += 1
                continue

            raw_siret = _extract_field(row, "siret")
            norm_siret = normalize_legal_id(raw_siret, LegalIdType.SIRET) if raw_siret else None
            norm_name = normalize_company_name(company)
            email = _clean_email(_extract_field(row, "email"), report)
            phone = _clean_phone(_extract_field(row, "phone"))
            raw_activity = _extract_field(row, "activity")
            activity = _parse_activity(raw_activity)

            match = (norm_siret and by_siret.get(norm_siret)) or (
                norm_name and by_name.get(norm_name)
            )
            if isinstance(match, Exhibitor):
                _merge_missing_fields(
                    match,
                    contact_name=_extract_field(row, "contact_name"),
                    email=email,
                    phone=phone,
                    siret=raw_siret,
                    activity=activity,
                    activity_detail=raw_activity,
                    address=_extract_field(row, "address"),
                    postal_code=_extract_field(row, "postal_code"),
                    city=_extract_field(row, "city"),
                )
                exhibitor = match
                report.merged += 1
            else:
                exhibitor = Exhibitor(
                    company_name=company[:200],
                    contact_name=(_extract_field(row, "contact_name") or "")[:200] or None,
                    email=email,
                    phone=phone,
                    legal_id_type=LegalIdType.SIRET if raw_siret else None,
                    legal_id=raw_siret[:50] if raw_siret else None,
                    activity_category=activity,
                    activity_detail=raw_activity[:5000] if raw_activity else None,
                    address=(_extract_field(row, "address") or "")[:5000] or None,
                    postal_code=(_extract_field(row, "postal_code") or "")[:20] or None,
                    city=(_extract_field(row, "city") or "")[:100] or None,
                    country="FR",
                )
                apply_legal_id(
                    exhibitor,
                    {"legal_id_type": exhibitor.legal_id_type, "legal_id": exhibitor.legal_id},
                    is_new=True,
                )
                if raw_siret and not exhibitor.legal_id_valid:
                    report.invalid_sirets += 1
                db.add(exhibitor)
                db.flush()
                report.created += 1

            if norm_siret:
                by_siret[norm_siret] = exhibitor
            if norm_name:
                by_name[norm_name] = exhibitor

            if fair is not None and exhibitor.id not in existing_registrations:
                meters = _parse_meters(_extract_field(row, "linear_meters"))
                needs_elec = _parse_bool(_extract_field(row, "needs_electricity"))
                registration = ExhibitorRegistration(
                    exhibitor_id=exhibitor.id,
                    fair_id=fair.id,
                    status=_parse_status(_extract_field(row, "status")),
                    products=_extract_field(row, "products"),
                    linear_meters=meters,
                    needs_gazebo=_parse_bool(_extract_field(row, "needs_gazebo")),
                    needs_electricity=needs_elec,
                    fee_amount=registration_fee(db, fair.id, meters, needs_elec),
                    notes=_extract_field(row, "notes"),
                )
                db.add(registration)
                existing_registrations.add(exhibitor.id)
                report.registrations_created += 1

    if dry_run:
        db.rollback()
    else:
        db.commit()
    return report
