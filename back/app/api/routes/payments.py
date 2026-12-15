"""Online payment from a personal link, and the provider's status notifications."""

from decimal import Decimal
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import BaseModel, ConfigDict, StringConstraints

from app.api.access_links import by_token
from app.api.deps import AccessToken, DbSession, PublicFormGuard
from app.models import ExhibitorRegistration, Sponsorship, VisitorBooking
from app.models.enums import Locale
from app.schemas.common import InputModel
from app.services.klarna import PaymentProvider, PaymentProviderError, get_payment_provider
from app.services.payments import (
    payment_by_session,
    payment_summary,
    start_payment,
    sync_payment,
    sync_pending_payments,
)

router = APIRouter(tags=["payments"])

OptionalProvider = Annotated[PaymentProvider | None, Depends(get_payment_provider)]


def require_provider(provider: OptionalProvider) -> PaymentProvider:
    if provider is None:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, detail="payments_unavailable")
    return provider


Provider = Annotated[PaymentProvider, Depends(require_provider)]


class PaymentStart(InputModel):
    locale: Locale = Locale.FR


class PaymentRedirect(BaseModel):
    # Klarna's hosted page: the browser goes there to pay.
    redirect_url: str


class PaymentState(BaseModel):
    paid: bool
    amount_due: Decimal | None


def _provider_error() -> HTTPException:
    return HTTPException(status.HTTP_502_BAD_GATEWAY, detail="payment_provider_error")


PayableModel = type[ExhibitorRegistration | Sponsorship | VisitorBooking]

_PAYABLES: dict[str, PayableModel] = {
    "registrations": ExhibitorRegistration,
    "sponsorships": Sponsorship,
    "bookings": VisitorBooking,
}


def _add_routes(path: str, model: PayableModel) -> None:
    def pay(
        body: PaymentStart, token: AccessToken, db: DbSession, provider: Provider
    ) -> PaymentRedirect:
        row = by_token(db, model, token)
        try:
            return PaymentRedirect(redirect_url=start_payment(db, provider, row, body.locale))
        except PaymentProviderError as exc:
            raise _provider_error() from exc

    def refresh(token: AccessToken, db: DbSession, provider: OptionalProvider) -> PaymentState:
        """Called when the payer comes back from the hosted page, before any notification."""
        row = by_token(db, model, token)
        if provider is not None:
            try:
                sync_pending_payments(db, provider, row)
            except PaymentProviderError as exc:
                raise _provider_error() from exc
        summary = payment_summary(db, row)
        return PaymentState(paid=summary.paid, amount_due=summary.amount_due)

    router.add_api_route(
        f"/public/{path}/me/payment",
        pay,
        methods=["POST"],
        dependencies=[PublicFormGuard],
        name=f"pay_{path}",
        tags=["public"],
    )
    router.add_api_route(
        f"/public/{path}/me/payment/refresh",
        refresh,
        methods=["POST"],
        name=f"refresh_{path}_payment",
        tags=["public"],
    )


for _path, _model in _PAYABLES.items():
    _add_routes(_path, _model)


class _NotifiedSession(BaseModel):
    model_config = ConfigDict(extra="ignore")
    session_id: Annotated[str, StringConstraints(min_length=1, max_length=100)]


class KlarnaNotification(BaseModel):
    """Status callback of the hosted payment page; only the session id is used."""

    model_config = ConfigDict(extra="ignore")
    session: _NotifiedSession


@router.post(
    "/public/payments/klarna/notifications",
    status_code=status.HTTP_204_NO_CONTENT,
    response_class=Response,
)
def klarna_notification(
    body: KlarnaNotification, db: DbSession, provider: OptionalProvider
) -> Response:
    """Unsigned callback: the outcome is read again from Klarna with our own credentials."""
    payment = payment_by_session(db, body.session.session_id)
    if payment is not None and provider is not None:
        try:
            sync_payment(db, provider, payment)
        except PaymentProviderError as exc:
            # A 5xx makes Klarna retry the notification a few seconds later.
            raise _provider_error() from exc
    # Same answer for unknown sessions: the endpoint reveals nothing.
    return Response(status_code=status.HTTP_204_NO_CONTENT)
