import zipfile
from collections.abc import Callable
from pathlib import Path
from xml.sax.saxutils import escape

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Exhibitor, ExhibitorRegistration, Fair, Organization
from app.models.enums import ActivityCategory, RegistrationStatus
from app.services.exhibitor_import import import_exhibitors_from_xlsx, normalize_company_name


def _write_synthetic_xlsx(path: Path, sheets: dict[str, list[list[str]]]) -> None:
    """Create a minimal valid .xlsx workbook in memory for testing (synthetic data only)."""
    sheet_entries = list(sheets.items())
    with zipfile.ZipFile(path, "w") as archive:
        wb_sheets = "".join(
            f'<sheet name="{escape(name)}" sheetId="{idx}" r:id="rId{idx}"/>'
            for idx, (name, _) in enumerate(sheet_entries, start=1)
        )
        archive.writestr(
            "xl/workbook.xml",
            '<?xml version="1.0" encoding="UTF-8"?>'
            '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
            'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
            f"<sheets>{wb_sheets}</sheets></workbook>",
        )
        rels = "".join(
            f'<Relationship Id="rId{idx}" '
            'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" '
            f'Target="worksheets/sheet{idx}.xml"/>'
            for idx in range(1, len(sheet_entries) + 1)
        )
        archive.writestr(
            "xl/_rels/workbook.xml.rels",
            '<?xml version="1.0" encoding="UTF-8"?>'
            '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            f"{rels}</Relationships>",
        )
        for idx, (_, rows) in enumerate(sheet_entries, start=1):
            xml_rows: list[str] = []
            for row_num, values in enumerate(rows, start=1):
                cells: list[str] = []
                for col_num, value in enumerate(values):
                    col_letter = chr(ord("A") + col_num)
                    cells.append(
                        f'<c r="{col_letter}{row_num}" t="inlineStr">'
                        f"<is><t>{escape(value)}</t></is></c>"
                    )
                xml_rows.append(f'<row r="{row_num}">{"".join(cells)}</row>')
            archive.writestr(
                f"xl/worksheets/sheet{idx}.xml",
                '<?xml version="1.0" encoding="UTF-8"?>'
                '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
                f"<sheetData>{''.join(xml_rows)}</sheetData></worksheet>",
            )


def test_normalize_company_name() -> None:
    assert normalize_company_name("SARL L'Atelier du Bois!") == "l atelier du bois"
    assert normalize_company_name("L Atelier du Bois SAS") == "l atelier du bois"


def test_import_merges_by_siret_then_normalized_name(
    tmp_path: Path,
    db: Session,
    make_organization: Callable[[str], Organization],
    make_fair: Callable[..., Fair],
) -> None:
    org = make_organization("org-import")
    fair = make_fair(org, "fair-import")

    workbook = tmp_path / "synthetic_exhibitors.xlsx"
    _write_synthetic_xlsx(
        workbook,
        {
            "SiteA": [
                ["Entreprise", "SIRET", "Activité", "Email", "Téléphone", "Mètres", "Statut"],
                [
                    "SARL Miel de Test",
                    "732 829 320 00074",
                    "Alimentation",
                    "miel@example.com",
                    "+33 6 00 00 00 01",
                    "3",
                    "Dossier complet",
                ],
                [
                    "Bois Ébène SAS",
                    "INVALID-123",
                    "Artisanat bois",
                    "not-an-email",
                    "",
                    "6",
                    "À RAPPELER",
                ],
            ],
            "SiteB": [
                ["Entreprise", "SIRET", "Contact", "Commune"],
                # Same SIRET as row 1 with different name spelling -> merged by SIRET.
                ["Miel de Test", "73282932000074", "Jean Test", "Vezzani"],
                # Same normalized name without SIRET -> merged by normalized name.
                ["Bois Ebene", "", "Marie Test", "Noceta"],
            ],
        },
    )

    dry = import_exhibitors_from_xlsx(db, [workbook], fair_slug=fair.slug, dry_run=True)
    assert dry.rows_read == 4
    assert dry.created == 2
    assert dry.merged == 2
    assert db.scalars(select(Exhibitor)).all() == []

    report = import_exhibitors_from_xlsx(db, [workbook], fair_slug=fair.slug)
    assert report.created == 2
    assert report.merged == 2
    assert report.registrations_created == 2
    assert report.invalid_sirets == 1
    assert report.malformed_emails == 1

    exhibitors = {e.company_name: e for e in db.scalars(select(Exhibitor)).all()}
    miel = exhibitors["SARL Miel de Test"]
    assert miel.legal_id == "73282932000074"
    assert miel.legal_id_valid is True
    assert miel.contact_name == "Jean Test"
    assert miel.city == "Vezzani"
    assert miel.activity_category == ActivityCategory.FOOD

    bois = exhibitors["Bois Ébène SAS"]
    assert bois.legal_id_valid is False
    assert bois.email is None
    assert bois.contact_name == "Marie Test"

    regs = {r.exhibitor_id: r for r in db.scalars(select(ExhibitorRegistration)).all()}
    assert regs[miel.id].status == RegistrationStatus.COMPLETE
    assert regs[bois.id].status == RegistrationStatus.TO_CALL_BACK
