"""Klarna Hosted Payment Page: the payer enters their details on Klarna's page, never on ours.

Flow: create a Klarna Payments session, wrap it in a Hosted Payment Page session in
CAPTURE_ORDER mode (Klarna places and captures the order), send the payer to its redirect URL,
then read the session back to learn the outcome. Status callbacks are not signed, so the API
never trusts their body: it always reads the session again with its own credentials.
"""

import base64
import json
import urllib.error
import urllib.request
from dataclasses import dataclass
from decimal import ROUND_HALF_UP, Decimal
from enum import StrEnum
from typing import Any, Protocol

from app.core.config import get_settings
from app.models.enums import Locale

# Klarna locales by interface language; Corsican pages pay in French.
_KLARNA_LOCALES = {Locale.FR: "fr-FR", Locale.IT: "it-IT", Locale.CO: "fr-FR"}


class PaymentProviderError(Exception):
    """The provider refused the request or could not be reached."""


class SessionOutcome(StrEnum):
    PENDING = "pending"
    PAID = "paid"
    FAILED = "failed"


# Hosted Payment Page statuses, from reading a session or from a status callback.
_OUTCOMES = {
    "COMPLETED": SessionOutcome.PAID,
    "FAILED": SessionOutcome.FAILED,
    "CANCELLED": SessionOutcome.FAILED,
    "ERROR": SessionOutcome.FAILED,
    "DISABLED": SessionOutcome.FAILED,
    "TIMEOUT": SessionOutcome.FAILED,
}


@dataclass(frozen=True)
class MerchantUrls:
    success: str
    cancel: str
    failure: str
    # HTTPS only: left out when the site runs without HTTPS, as in local development.
    status_update: str | None


@dataclass(frozen=True)
class CheckoutOrder:
    amount: Decimal
    currency: str
    country: str
    locale: Locale
    # Line shown to the payer on Klarna's page, such as "Entrée - Festa di u Legnu".
    description: str
    quantity: int
    # Our payment id, echoed by Klarna as the merchant reference.
    reference: str
    urls: MerchantUrls


@dataclass(frozen=True)
class HostedSession:
    session_id: str
    redirect_url: str


@dataclass(frozen=True)
class SessionState:
    outcome: SessionOutcome
    order_id: str | None


class PaymentProvider(Protocol):
    def create_session(self, order: CheckoutOrder) -> HostedSession: ...

    def read_session(self, session_id: str) -> SessionState: ...


def minor_units(amount: Decimal) -> int:
    """Klarna counts amounts in cents."""
    return int((amount * 100).quantize(Decimal(1), rounding=ROUND_HALF_UP))


def outcome_of(status: str | None) -> SessionOutcome:
    return _OUTCOMES.get((status or "").upper(), SessionOutcome.PENDING)


def payments_session_body(order: CheckoutOrder) -> dict[str, Any]:
    total = minor_units(order.amount)
    # Associations selling entries and stands are usually outside VAT: no tax line.
    return {
        "acquiring_channel": "ECOMMERCE",
        "intent": "buy",
        "purchase_country": order.country,
        "purchase_currency": order.currency,
        "locale": _KLARNA_LOCALES[order.locale],
        "order_amount": total,
        "order_tax_amount": 0,
        "merchant_reference1": order.reference,
        "order_lines": [
            {
                "type": "digital",
                "reference": order.reference,
                "name": order.description[:255],
                "quantity": order.quantity,
                "unit_price": total // order.quantity,
                "tax_rate": 0,
                "total_amount": total,
                "total_discount_amount": total - (total // order.quantity) * order.quantity,
                "total_tax_amount": 0,
            }
        ],
    }


def hosted_session_body(order: CheckoutOrder, payment_session_url: str) -> dict[str, Any]:
    urls: dict[str, str] = {
        "success": order.urls.success,
        "cancel": order.urls.cancel,
        "back": order.urls.cancel,
        "failure": order.urls.failure,
        "error": order.urls.failure,
    }
    if order.urls.status_update is not None:
        urls["status_update"] = order.urls.status_update
    return {
        "payment_session_url": payment_session_url,
        "merchant_urls": urls,
        "options": {"place_order_mode": "CAPTURE_ORDER"},
    }


class KlarnaClient:
    def __init__(self, base_url: str, username: str, password: str, timeout: float) -> None:
        self._base_url = base_url.rstrip("/")
        credentials = base64.b64encode(f"{username}:{password}".encode()).decode()
        self._authorization = f"Basic {credentials}"
        self._timeout = timeout
        if not self._base_url.startswith("https://"):
            msg = "Klarna API URL must use HTTPS"
            raise ValueError(msg)

    def _call(self, method: str, path: str, body: dict[str, Any] | None = None) -> Any:
        request = urllib.request.Request(  # noqa: S310  # HTTPS checked in __init__
            f"{self._base_url}{path}",
            method=method,
            data=json.dumps(body).encode() if body is not None else None,
            headers={
                "Authorization": self._authorization,
                "Content-Type": "application/json",
                "Cache-Control": "no-cache",
            },
        )
        try:
            with urllib.request.urlopen(request, timeout=self._timeout) as response:  # noqa: S310
                return json.loads(response.read() or b"{}")
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as exc:
            # The provider's answer may echo personal data: only the status is kept.
            status = getattr(exc, "code", None)
            raise PaymentProviderError(f"Klarna request failed (status {status})") from exc

    def create_session(self, order: CheckoutOrder) -> HostedSession:
        payments = self._call("POST", "/payments/v1/sessions", payments_session_body(order))
        payment_session_url = f"{self._base_url}/payments/v1/sessions/{payments['session_id']}"
        hosted = self._call(
            "POST", "/hpp/v1/sessions", hosted_session_body(order, payment_session_url)
        )
        return HostedSession(session_id=hosted["session_id"], redirect_url=hosted["redirect_url"])

    def read_session(self, session_id: str) -> SessionState:
        session = self._call("GET", f"/hpp/v1/sessions/{session_id}")
        return SessionState(
            outcome=outcome_of(session.get("status")), order_id=session.get("order_id")
        )


def get_payment_provider() -> PaymentProvider | None:
    """The configured provider, or None while payments are off. Replaced in tests."""
    settings = get_settings()
    if not settings.payments_enabled or settings.klarna_password is None:
        return None
    return KlarnaClient(
        settings.klarna_api_url,
        settings.klarna_username or "",
        settings.klarna_password.get_secret_value(),
        settings.klarna_timeout_seconds,
    )
