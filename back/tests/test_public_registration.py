import re
from collections.abc import Callable
from typing import Any

from fastapi.testclient import TestClient
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import DocumentType, Exhibitor, ExhibitorRegistration, Fair, Organization
from app.models.enums import DocumentScope, FairStatus, RegistrationStatus
from tests.support import Mailbox

API = "/api/v1/public"
EMAIL = "atelier@example.com"
PDF = b"%PDF-1.7\n%test\n"


def _form(**overrides: Any) -> dict[str, Any]:
    return {
        "company_name": "Atelier du bois",
        "email": EMAIL,
        "contact_name": "Contact",
        "legal_id_type": "siret",
        "legal_id": "732 829 320 00074",
        "linear_meters": "4",
        "needs_electricity": True,
        "quality_labels": ["Fiera di Corsica", "Fiera di Corsica"],
        "consent": True,
        **overrides,
    }


def _token(mailbox: Mailbox) -> str:
    [text] = mailbox.texts_to(EMAIL)
    match = re.search(r"/fr/access/registration#token=([\w-]+)", text)
    assert match is not None
    return match.group(1)


def test_registration_sends_a_personal_link_that_opens_the_file(
    client: TestClient,
    db: Session,
    mailbox: Mailbox,
    make_organization: Callable[[str], Organization],
    make_fair: Callable[..., Fair],
) -> None:
    make_fair(make_organization("a-leva"), "festa")

    response = client.post(f"{API}/fairs/festa/registrations", json=_form())
    mine = client.get(f"{API}/registrations/me", headers={"X-Access-Token": _token(mailbox)})

    assert response.status_code == 202
    assert response.json() == {"detail": "check_your_email"}
    assert mine.status_code == 200
    body = mine.json()
    assert body["status"] == "submitted"
    assert body["editable"] is False
    # 50 for 3 m, 1 extra metre at 10, electricity 30.
    assert body["fee_amount"] == "90.00"
    assert body["exhibitor"]["company_name"] == "Atelier du bois"
    exhibitor = db.scalars(select(Exhibitor).where(Exhibitor.email == EMAIL)).one()
    assert exhibitor.legal_id == "73282932000074"
    assert exhibitor.legal_id_valid is True
    assert exhibitor.consent_at is not None


def test_same_exhibitor_registering_again_reuses_its_record(
    client: TestClient,
    db: Session,
    mailbox: Mailbox,
    make_organization: Callable[[str], Organization],
    make_fair: Callable[..., Fair],
) -> None:
    make_fair(make_organization("a-leva"), "festa")

    client.post(f"{API}/fairs/festa/registrations", json=_form())
    client.post(f"{API}/fairs/festa/registrations", json=_form(legal_id="73282932000074"))

    assert db.scalar(select(func.count()).select_from(Exhibitor)) == 1
    assert db.scalar(select(func.count()).select_from(ExhibitorRegistration)) == 1
    assert len(mailbox.texts_to(EMAIL)) == 2


def test_link_edits_the_file_only_while_incomplete(
    client: TestClient,
    db: Session,
    mailbox: Mailbox,
    make_organization: Callable[[str], Organization],
    make_fair: Callable[..., Fair],
) -> None:
    make_fair(make_organization("a-leva"), "festa")
    client.post(f"{API}/fairs/festa/registrations", json=_form())
    headers = {"X-Access-Token": _token(mailbox)}

    locked = client.patch(f"{API}/registrations/me", json={"linear_meters": "6"}, headers=headers)
    registration = db.scalars(select(ExhibitorRegistration)).one()
    registration.status = RegistrationStatus.INCOMPLETE
    db.commit()
    edited = client.patch(
        f"{API}/registrations/me",
        json={"linear_meters": "6", "needs_electricity": False},
        headers=headers,
    )
    submitted = client.post(f"{API}/registrations/me/submit", headers=headers)

    assert locked.status_code == 409
    assert locked.json() == {"detail": "registration_locked"}
    assert edited.status_code == 200
    assert edited.json()["fee_amount"] == "80.00"
    assert submitted.json()["status"] == "submitted"


def test_documents_are_checked_by_content(
    client: TestClient,
    db: Session,
    mailbox: Mailbox,
    make_organization: Callable[[str], Organization],
    make_fair: Callable[..., Fair],
) -> None:
    organization = make_organization("a-leva")
    make_fair(organization, "festa")
    kbis = DocumentType(
        organization_id=organization.id,
        code="kbis",
        label={"fr": "Kbis"},
        applies_to=DocumentScope.EXHIBITOR,
    )
    db.add(kbis)
    db.commit()
    client.post(f"{API}/fairs/festa/registrations", json=_form())
    headers = {"X-Access-Token": _token(mailbox)}
    data = {"document_type_id": str(kbis.id)}

    accepted = client.post(
        f"{API}/registrations/me/documents",
        data=data,
        files={"file": ("kbis.pdf", PDF, "application/pdf")},
        headers=headers,
    )
    disguised = client.post(
        f"{API}/registrations/me/documents",
        data=data,
        files={"file": ("kbis.pdf", b"<script>alert(1)</script>", "application/pdf")},
        headers=headers,
    )

    assert accepted.status_code == 201
    assert [d["document_type_id"] for d in accepted.json()["documents"]] == [str(kbis.id)]
    assert disguised.status_code == 422
    assert disguised.json() == {"detail": "unsupported_file_type"}


def test_invalid_link_is_rejected(client: TestClient) -> None:
    response = client.get(f"{API}/registrations/me", headers={"X-Access-Token": "x" * 43})

    assert response.status_code == 404
    assert response.json() == {"detail": "link_invalid_or_expired"}


def test_honeypot_answers_like_a_success_and_stores_nothing(
    client: TestClient,
    db: Session,
    mailbox: Mailbox,
    make_organization: Callable[[str], Organization],
    make_fair: Callable[..., Fair],
) -> None:
    make_fair(make_organization("a-leva"), "festa")

    response = client.post(f"{API}/fairs/festa/registrations", json=_form(fax_number="0102"))

    assert response.status_code == 202
    assert db.scalar(select(func.count()).select_from(Exhibitor)) == 0
    assert mailbox.texts_to(EMAIL) == []


def test_registration_requires_open_registrations_and_consent(
    client: TestClient,
    make_organization: Callable[[str], Organization],
    make_fair: Callable[..., Fair],
) -> None:
    organization = make_organization("a-leva")
    make_fair(organization, "live", status=FairStatus.LIVE)
    make_fair(organization, "draft", status=FairStatus.DRAFT)
    make_fair(organization, "open")

    closed = client.post(f"{API}/fairs/live/registrations", json=_form())
    hidden = client.post(f"{API}/fairs/draft/registrations", json=_form())
    no_consent = client.post(f"{API}/fairs/open/registrations", json=_form(consent=False))

    assert closed.status_code == 409
    assert closed.json() == {"detail": "registrations_closed"}
    assert hidden.status_code == 404
    assert no_consent.status_code == 422


def test_resend_answers_the_same_whether_or_not_the_file_exists(
    client: TestClient,
    mailbox: Mailbox,
    make_organization: Callable[[str], Organization],
    make_fair: Callable[..., Fair],
) -> None:
    make_fair(make_organization("a-leva"), "festa")
    client.post(f"{API}/fairs/festa/registrations", json=_form())
    mailbox.clear()

    known = client.post(
        f"{API}/access-links/resend",
        json={"kind": "registration", "fair_slug": "festa", "email": EMAIL},
    )
    unknown = client.post(
        f"{API}/access-links/resend",
        json={"kind": "registration", "fair_slug": "festa", "email": "nobody@example.com"},
    )

    assert known.status_code == unknown.status_code == 202
    assert known.json() == unknown.json()
    assert len(mailbox.texts_to(EMAIL)) == 1
    assert mailbox.texts_to("nobody@example.com") == []


def test_public_forms_are_rate_limited(client: TestClient) -> None:
    body = _form(fax_number="bot")

    statuses = [
        client.post(f"{API}/fairs/festa/registrations", json=body).status_code for _ in range(21)
    ]

    assert statuses[:20] == [202] * 20
    assert statuses[20] == 429
