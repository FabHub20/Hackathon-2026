"""Format checks for business identifiers; a failed check flags the value, it never rejects it."""

import re
from collections.abc import Mapping
from typing import Any

from app.models import Exhibitor
from app.models.enums import LegalIdType

# La Poste establishments use a SIREN whose SIRET does not follow the Luhn rule.
_LA_POSTE_SIREN = "356000000"

_CODICE_FISCALE = re.compile(
    r"^[A-Z]{6}[0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{3}[A-Z]$"
)

# Values of A..Z in odd positions (1st, 3rd, ...) for the codice fiscale check letter;
# the digits 0..9 take the values of A..J.
_ODD_VALUES = (
    1, 0, 5, 7, 9, 13, 15, 17, 19, 21, 2, 4, 18,
    20, 11, 3, 6, 8, 12, 14, 16, 10, 22, 25, 24, 23,
)  # fmt: skip


def _odd_value(char: str) -> int:
    return _ODD_VALUES[int(char) if char.isdigit() else ord(char) - ord("A")]


def normalize_legal_id(value: str, kind: LegalIdType | None) -> str:
    compact = re.sub(r"[\s.-]", "", value).upper()
    return compact if kind is not None and kind != LegalIdType.OTHER else value.strip()


def _luhn(digits: str) -> bool:
    total = 0
    for index, char in enumerate(reversed(digits)):
        digit = int(char)
        if index % 2 == 1:
            digit = digit * 2 - 9 if digit > 4 else digit * 2
        total += digit
    return total % 10 == 0


def _valid_siret(value: str) -> bool:
    if not re.fullmatch(r"\d{14}", value):
        return False
    if value.startswith(_LA_POSTE_SIREN):
        return sum(int(char) for char in value) % 5 == 0
    return _luhn(value)


def _valid_partita_iva(value: str) -> bool:
    return re.fullmatch(r"\d{11}", value) is not None and _luhn(value)


def _valid_codice_fiscale(value: str) -> bool:
    # Companies use their 11-digit partita IVA as codice fiscale.
    if re.fullmatch(r"\d{11}", value):
        return _valid_partita_iva(value)
    if not _CODICE_FISCALE.fullmatch(value):
        return False
    total = 0
    for position, char in enumerate(value[:15]):
        if position % 2 == 0:
            total += _odd_value(char)
        else:
            total += int(char) if char.isdigit() else ord(char) - ord("A")
    return value[15] == chr(ord("A") + total % 26)


def is_valid_legal_id(value: str | None, kind: LegalIdType | None) -> bool:
    if not value or kind is None:
        return False
    match kind:
        case LegalIdType.SIRET:
            return _valid_siret(value)
        case LegalIdType.PARTITA_IVA:
            return _valid_partita_iva(value)
        case LegalIdType.CODICE_FISCALE:
            return _valid_codice_fiscale(value)
        case LegalIdType.OTHER:
            return bool(value.strip())


def apply_legal_id(exhibitor: Exhibitor, changes: Mapping[str, Any], *, is_new: bool) -> None:
    """Normalize the identifier and record whether its format is valid."""
    if not is_new and not changes.keys() & {"legal_id", "legal_id_type"}:
        return
    if exhibitor.legal_id is not None:
        exhibitor.legal_id = normalize_legal_id(exhibitor.legal_id, exhibitor.legal_id_type)
    exhibitor.legal_id_valid = is_valid_legal_id(exhibitor.legal_id, exhibitor.legal_id_type)
