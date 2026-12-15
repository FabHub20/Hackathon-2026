import pytest

from app.models.enums import LegalIdType
from app.services.legal_ids import is_valid_legal_id, normalize_legal_id


@pytest.mark.parametrize(
    ("value", "kind", "expected"),
    [
        ("73282932000074", LegalIdType.SIRET, True),
        ("73282932000075", LegalIdType.SIRET, False),
        ("7328293200007", LegalIdType.SIRET, False),
        # La Poste establishments: digit sum divisible by 5 instead of the Luhn rule.
        ("35600000000001", LegalIdType.SIRET, True),
        ("35600000000002", LegalIdType.SIRET, False),
        ("01234567897", LegalIdType.PARTITA_IVA, True),
        ("01234567898", LegalIdType.PARTITA_IVA, False),
        ("RSSMRA85T10A562S", LegalIdType.CODICE_FISCALE, True),
        ("RSSMRA85T10A562T", LegalIdType.CODICE_FISCALE, False),
        # A company's codice fiscale is its partita IVA.
        ("01234567897", LegalIdType.CODICE_FISCALE, True),
        ("anything", LegalIdType.OTHER, True),
        ("73282932000074", None, False),
    ],
)
def test_legal_id_format_check(value: str, kind: LegalIdType | None, expected: bool) -> None:
    assert is_valid_legal_id(value, kind) is expected


def test_normalization_removes_separators_for_known_formats() -> None:
    assert normalize_legal_id("732 829 320.00074", LegalIdType.SIRET) == "73282932000074"
    assert normalize_legal_id("rssmra85t10a562s", LegalIdType.CODICE_FISCALE) == "RSSMRA85T10A562S"
    assert normalize_legal_id("  N° 12-34  ", LegalIdType.OTHER) == "N° 12-34"
