"""Exhibitor registration without an account: public form, then a personal link."""

import uuid
from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Form, UploadFile, status
from pydantic import AwareDatetime
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.access_links import by_token, issue_link, send_link
from app.api.crud import reject_nulls
from app.api.deps import AccessToken, DbSession, PublicFormGuard
from app.api.files import check_document_type
from app.api.routes.public_fairs import fair_ref, get_public_fair, registrations_open
from app.core.errors import conflict
from app.models import (
    DocumentType,
    Exhibitor,
    ExhibitorQualityLabel,
    ExhibitorRegistration,
    Fair,
    RegistrationDocument,
    Stand,
)
from app.models.enums import DocumentScope, RegistrationStatus, StandStatus
from app.schemas.public import (
    Accepted,
    PublicDocument,
    PublicDocumentType,
    PublicExhibitor,
    PublicExhibitorFields,
    PublicPayment,
    PublicRegistrationCreate,
    PublicRegistrationFields,
    PublicRegistrationRead,
    PublicRegistrationUpdate,
)
from app.services.emails import LinkKind
from app.services.legal_ids import apply_legal_id, normalize_legal_id
from app.services.payments import payment_summary
from app.services.pricing import registration_fee
from app.services.storage import DOCUMENTS, Folder, save_upload

router = APIRouter(prefix="/public", tags=["public"])

_EDITABLE = {RegistrationStatus.DRAFT, RegistrationStatus.INCOMPLETE}
_CLOSED = {RegistrationStatus.CONFIRMED, RegistrationStatus.REJECTED, RegistrationStatus.CANCELLED}


@router.post(
    "/fairs/{slug}/registrations",
    status_code=status.HTTP_202_ACCEPTED,
    dependencies=[PublicFormGuard],
)
def register_exhibitor(
    slug: str, body: PublicRegistrationCreate, db: DbSession, background: BackgroundTasks
) -> Accepted:
    if body.fax_number:
        return Accepted()
    fair = get_public_fair(db, slug)
    if not registrations_open(fair, datetime.now(UTC).date()):
        raise conflict("registrations_closed")

    exhibitor = None
    if body.legal_id and body.legal_id_type:
        # Reuse an exhibitor only when both e-mail and identifier match: the link then goes
        # to the address already on file, so nobody can read another exhibitor's record.
        exhibitor = db.scalars(
            select(Exhibitor).where(
                Exhibitor.email == body.email,
                Exhibitor.legal_id_type == body.legal_id_type,
                Exhibitor.legal_id == normalize_legal_id(body.legal_id, body.legal_id_type),
                Exhibitor.deleted_at.is_(None),
            )
        ).first()

    registration = None
    if exhibitor is not None:
        registration = db.scalars(
            select(ExhibitorRegistration).where(
                ExhibitorRegistration.exhibitor_id == exhibitor.id,
                ExhibitorRegistration.fair_id == fair.id,
            )
        ).one_or_none()
    else:
        exhibitor_fields = body.model_dump(
            include=set(PublicExhibitorFields.model_fields) | {"company_name", "email"}
        )
        exhibitor = Exhibitor(**exhibitor_fields, consent_at=datetime.now(UTC))
        apply_legal_id(exhibitor, exhibitor_fields, is_new=True)
        db.add(exhibitor)
        db.flush()
        db.add_all(
            ExhibitorQualityLabel(exhibitor_id=exhibitor.id, label=label)
            for label in dict.fromkeys(body.quality_labels)
        )

    if registration is None:
        now = datetime.now(UTC)
        registration = ExhibitorRegistration(
            **body.model_dump(include=set(PublicRegistrationFields.model_fields)),
            exhibitor_id=exhibitor.id,
            fair_id=fair.id,
            status=RegistrationStatus.SUBMITTED,
            submitted_at=now,
        )
        registration.fee_amount = registration_fee(
            db, fair.id, registration.linear_meters, registration.needs_electricity
        )
        db.add(registration)

    token = issue_link(registration)
    db.commit()
    send_link(
        background,
        to=body.email,
        kind=LinkKind.REGISTRATION,
        locale=body.locale,
        fair=fair,
        token=token,
    )
    return Accepted()


def _registration_view(db: Session, registration: ExhibitorRegistration) -> PublicRegistrationRead:
    fair = db.get_one(Fair, registration.fair_id)
    exhibitor = db.get_one(Exhibitor, registration.exhibitor_id)
    stand_number = None
    if registration.stand_status == StandStatus.ASSIGNED and registration.stand_id is not None:
        stand_number = db.get_one(Stand, registration.stand_id).number
    documents = db.scalars(
        select(RegistrationDocument)
        .where(RegistrationDocument.registration_id == registration.id)
        .order_by(RegistrationDocument.uploaded_at)
    ).all()
    document_types = db.scalars(
        select(DocumentType)
        .where(
            DocumentType.organization_id == fair.organization_id,
            DocumentType.applies_to == DocumentScope.EXHIBITOR,
        )
        .order_by(DocumentType.code)
    ).all()
    return PublicRegistrationRead(
        fair=fair_ref(fair),
        exhibitor=PublicExhibitor.model_validate(exhibitor),
        status=registration.status,
        editable=registration.status in _EDITABLE,
        products=registration.products,
        linear_meters=registration.linear_meters,
        needs_gazebo=registration.needs_gazebo,
        needs_electricity=registration.needs_electricity,
        electricity_voltage=registration.electricity_voltage,
        does_demonstration=registration.does_demonstration,
        demonstration_description=registration.demonstration_description,
        fee_amount=registration.fee_amount,
        submitted_at=registration.submitted_at,
        stand_status=(
            registration.stand_status
            if registration.stand_status == StandStatus.ASSIGNED
            else StandStatus.UNASSIGNED
        ),
        stand_number=stand_number,
        documents=[PublicDocument.model_validate(document) for document in documents],
        document_types=[PublicDocumentType.model_validate(t) for t in document_types],
        payment=PublicPayment.model_validate(payment_summary(db, registration)),
    )


@router.get("/registrations/me")
def read_my_registration(token: AccessToken, db: DbSession) -> PublicRegistrationRead:
    return _registration_view(db, by_token(db, ExhibitorRegistration, token))


@router.patch("/registrations/me")
def update_my_registration(
    body: PublicRegistrationUpdate, token: AccessToken, db: DbSession
) -> PublicRegistrationRead:
    registration = by_token(db, ExhibitorRegistration, token)
    if registration.status not in _EDITABLE:
        raise conflict("registration_locked")
    exhibitor = db.get_one(Exhibitor, registration.exhibitor_id)
    changes = body.model_dump(exclude_unset=True)
    registration_changes = {
        k: v for k, v in changes.items() if k in PublicRegistrationFields.model_fields
    }
    exhibitor_changes = {k: v for k, v in changes.items() if k not in registration_changes}
    reject_nulls(ExhibitorRegistration, registration_changes)
    reject_nulls(Exhibitor, exhibitor_changes)
    for name, value in registration_changes.items():
        setattr(registration, name, value)
    for name, value in exhibitor_changes.items():
        setattr(exhibitor, name, value)
    apply_legal_id(exhibitor, exhibitor_changes, is_new=False)
    if {"linear_meters", "needs_electricity"} & registration_changes.keys():
        registration.fee_amount = registration_fee(
            db, registration.fair_id, registration.linear_meters, registration.needs_electricity
        )
    db.commit()
    return _registration_view(db, registration)


@router.post("/registrations/me/submit")
def submit_my_registration(token: AccessToken, db: DbSession) -> PublicRegistrationRead:
    registration = by_token(db, ExhibitorRegistration, token)
    if registration.status not in _EDITABLE:
        raise conflict("registration_locked")
    registration.status = RegistrationStatus.SUBMITTED
    registration.submitted_at = datetime.now(UTC)
    db.commit()
    return _registration_view(db, registration)


@router.post("/registrations/me/documents", status_code=status.HTTP_201_CREATED)
def upload_my_document(
    token: AccessToken,
    document_type_id: Annotated[uuid.UUID, Form()],
    file: UploadFile,
    db: DbSession,
    expires_at: Annotated[AwareDatetime | None, Form()] = None,
) -> PublicRegistrationRead:
    registration = by_token(db, ExhibitorRegistration, token)
    if registration.status in _CLOSED:
        raise conflict("registration_locked")
    fair = db.get_one(Fair, registration.fair_id)
    check_document_type(db, document_type_id, fair.organization_id, (DocumentScope.EXHIBITOR,))
    db.add(
        RegistrationDocument(
            registration_id=registration.id,
            document_type_id=document_type_id,
            expires_at=expires_at,
            file_path=save_upload(file, Folder.REGISTRATION_DOCUMENTS, DOCUMENTS),
        )
    )
    db.commit()
    return _registration_view(db, registration)
