"""CSV files opened by organizers in a spreadsheet."""

import csv
import io
from collections.abc import Iterable, Sequence
from decimal import Decimal

# A cell starting with one of these is run as a formula by spreadsheets (CSV injection).
_FORMULA_PREFIXES = ("=", "+", "-", "@", "\t", "\r")


def _safe(value: object) -> str:
    text = "" if value is None else str(value)
    return f"'{text}" if text.startswith(_FORMULA_PREFIXES) else text


def decimal_cell(value: Decimal) -> str:
    """Two decimals after a comma: French and Italian spreadsheets take "6.00" for text."""
    return f"{value:.2f}".replace(".", ",")


def csv_text(header: Sequence[str], rows: Iterable[Sequence[object]]) -> str:
    """Semicolon-separated, as French and Italian spreadsheets expect, with a BOM for Excel."""
    buffer = io.StringIO()
    writer = csv.writer(buffer, delimiter=";", lineterminator="\r\n")
    writer.writerow(header)
    writer.writerows([_safe(value) for value in row] for row in rows)
    return "﻿" + buffer.getvalue()
