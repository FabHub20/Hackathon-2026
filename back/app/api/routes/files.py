"""Organizer uploads and downloads: covers, logos, sponsor visuals and documents."""

import uuid
from datetime import date
from typing import Annotated

from fastapi import APIRouter, Form, UploadFile, status
from fastapi.responses import FileResponse
from pydantic import AwareDatetime

from app.api.crud import get_live
from app.api.deps import CurrentUser, DbSession
from app.api.files import check_document_type, file_response, remove_file, swap_file
from app.api.scope import authorized_scope
from app.models import (
    ExhibitorRegistration,
    Fair,
    GrantApplication,
    GrantApplicationDocument,
    Order,
    OrderDocument,
    Organization,
    OrganizationDocument,
    RegistrationDocument,
    Sponsorship,
)
from app.models.enums import DocumentScope, OrderDocumentType
from app.schemas.exhibitor import RegistrationDocumentRead
from app.schemas.fair import FairRead
from app.schemas.grant import GrantApplicationDocumentRead, OrganizationDocumentRead
from app.schemas.logistics import OrderDocumentRead
from app.schemas.organization import OrganizationRead
from app.schemas.sponsor import SponsorshipRead
from app.services.storage import DOCUMENTS, IMAGES, Folder, save_upload

router = APIRouter(tags=["files"])

_ORGANIZATION_SCOPES = (DocumentScope.ORGANIZATION, DocumentScope.GRANT)


@router.put("/fairs/{fair_id}/cover-image", response_model=FairRead)
def upload_fair_cover(
    fair_id: uuid.UUID, file: UploadFile, user: CurrentUser, db: DbSession
) -> Fair:
    authorized_scope(db, user, Fair, fair_id)
    fair = db.get_one(Fair, fair_id)
    swap_file(db, fair, "cover_image_path", file, Folder.FAIR_COVERS, IMAGES)
    return fair


@router.delete("/fairs/{fair_id}/cover-image", response_model=FairRead)
def delete_fair_cover(fair_id: uuid.UUID, user: CurrentUser, db: DbSession) -> Fair:
    authorized_scope(db, user, Fair, fair_id)
    fair = db.get_one(Fair, fair_id)
    remove_file(db, fair, "cover_image_path")
    return fair


@router.put("/organizations/{organization_id}/logo", response_model=OrganizationRead)
def upload_organization_logo(
    organization_id: uuid.UUID, file: UploadFile, user: CurrentUser, db: DbSession
) -> Organization:
    authorized_scope(db, user, Organization, organization_id)
    organization = db.get_one(Organization, organization_id)
    swap_file(db, organization, "logo_path", file, Folder.ORGANIZATION_LOGOS, IMAGES)
    return organization


@router.get("/organizations/{organization_id}/logo")
def download_organization_logo(
    organization_id: uuid.UUID, user: CurrentUser, db: DbSession
) -> FileResponse:
    authorized_scope(db, user, Organization, organization_id)
    organization = db.get_one(Organization, organization_id)
    return file_response(organization.logo_path, download_name="logo", inline=True)


@router.put("/sponsorships/{sponsorship_id}/logo", response_model=SponsorshipRead)
def upload_sponsorship_logo(
    sponsorship_id: uuid.UUID, file: UploadFile, user: CurrentUser, db: DbSession
) -> Sponsorship:
    authorized_scope(db, user, Sponsorship, sponsorship_id)
    sponsorship = db.get_one(Sponsorship, sponsorship_id)
    swap_file(db, sponsorship, "logo_path", file, Folder.SPONSOR_LOGOS, IMAGES)
    return sponsorship


@router.put("/sponsorships/{sponsorship_id}/visual", response_model=SponsorshipRead)
def upload_sponsorship_visual(
    sponsorship_id: uuid.UUID, file: UploadFile, user: CurrentUser, db: DbSession
) -> Sponsorship:
    authorized_scope(db, user, Sponsorship, sponsorship_id)
    sponsorship = db.get_one(Sponsorship, sponsorship_id)
    swap_file(db, sponsorship, "visual_path", file, Folder.SPONSOR_VISUALS, DOCUMENTS)
    return sponsorship


@router.get("/sponsorships/{sponsorship_id}/logo")
def download_sponsorship_logo(
    sponsorship_id: uuid.UUID, user: CurrentUser, db: DbSession
) -> FileResponse:
    authorized_scope(db, user, Sponsorship, sponsorship_id)
    sponsorship = db.get_one(Sponsorship, sponsorship_id)
    return file_response(sponsorship.logo_path, download_name="logo", inline=True)


@router.get("/sponsorships/{sponsorship_id}/visual")
def download_sponsorship_visual(
    sponsorship_id: uuid.UUID, user: CurrentUser, db: DbSession
) -> FileResponse:
    authorized_scope(db, user, Sponsorship, sponsorship_id)
    sponsorship = db.get_one(Sponsorship, sponsorship_id)
    return file_response(sponsorship.visual_path, download_name="visual", inline=False)


@router.post(
    "/registrations/{registration_id}/registration-documents",
    response_model=RegistrationDocumentRead,
    status_code=status.HTTP_201_CREATED,
)
def upload_registration_document(
    registration_id: uuid.UUID,
    document_type_id: Annotated[uuid.UUID, Form()],
    file: UploadFile,
    user: CurrentUser,
    db: DbSession,
    expires_at: Annotated[AwareDatetime | None, Form()] = None,
) -> RegistrationDocument:
    scope = authorized_scope(db, user, ExhibitorRegistration, registration_id)
    check_document_type(db, document_type_id, scope.organization_id, (DocumentScope.EXHIBITOR,))
    document = RegistrationDocument(
        registration_id=registration_id,
        document_type_id=document_type_id,
        expires_at=expires_at,
        file_path=save_upload(file, Folder.REGISTRATION_DOCUMENTS, DOCUMENTS),
    )
    db.add(document)
    db.commit()
    return document


@router.get("/registration-documents/{document_id}/file")
def download_registration_document(
    document_id: uuid.UUID, user: CurrentUser, db: DbSession
) -> FileResponse:
    authorized_scope(db, user, RegistrationDocument, document_id)
    document = db.get_one(RegistrationDocument, document_id)
    return file_response(document.file_path, download_name="document", inline=False)


@router.post(
    "/organizations/{organization_id}/organization-documents",
    response_model=OrganizationDocumentRead,
    status_code=status.HTTP_201_CREATED,
)
def upload_organization_document(
    organization_id: uuid.UUID,
    document_type_id: Annotated[uuid.UUID, Form()],
    file: UploadFile,
    user: CurrentUser,
    db: DbSession,
    valid_from: Annotated[date | None, Form()] = None,
    expires_at: Annotated[AwareDatetime | None, Form()] = None,
) -> OrganizationDocument:
    authorized_scope(db, user, Organization, organization_id)
    check_document_type(db, document_type_id, organization_id, _ORGANIZATION_SCOPES)
    document = OrganizationDocument(
        organization_id=organization_id,
        document_type_id=document_type_id,
        valid_from=valid_from,
        expires_at=expires_at,
        file_path=save_upload(file, Folder.ORGANIZATION_DOCUMENTS, DOCUMENTS),
    )
    db.add(document)
    db.commit()
    return document


@router.get("/organization-documents/{document_id}/file")
def download_organization_document(
    document_id: uuid.UUID, user: CurrentUser, db: DbSession
) -> FileResponse:
    authorized_scope(db, user, OrganizationDocument, document_id)
    document = db.get_one(OrganizationDocument, document_id)
    return file_response(document.file_path, download_name="document", inline=False)


@router.post(
    "/orders/{order_id}/order-documents",
    response_model=OrderDocumentRead,
    status_code=status.HTTP_201_CREATED,
)
def upload_order_document(
    order_id: uuid.UUID,
    type: Annotated[OrderDocumentType, Form()],
    file: UploadFile,
    user: CurrentUser,
    db: DbSession,
) -> OrderDocument:
    authorized_scope(db, user, Order, order_id)
    document = OrderDocument(
        order_id=order_id,
        type=type,
        file_path=save_upload(file, Folder.ORDER_DOCUMENTS, DOCUMENTS),
    )
    db.add(document)
    db.commit()
    return document


@router.get("/order-documents/{document_id}/file")
def download_order_document(
    document_id: uuid.UUID, user: CurrentUser, db: DbSession
) -> FileResponse:
    authorized_scope(db, user, OrderDocument, document_id)
    document = db.get_one(OrderDocument, document_id)
    return file_response(document.file_path, download_name=document.type.value, inline=False)


@router.post(
    "/grant-applications/{application_id}/grant-application-documents/upload",
    response_model=GrantApplicationDocumentRead,
    status_code=status.HTTP_201_CREATED,
)
def upload_grant_application_document(
    application_id: uuid.UUID,
    document_type_id: Annotated[uuid.UUID, Form()],
    file: UploadFile,
    user: CurrentUser,
    db: DbSession,
) -> GrantApplicationDocument:
    scope = authorized_scope(db, user, GrantApplication, application_id)
    check_document_type(db, document_type_id, scope.organization_id, _ORGANIZATION_SCOPES)
    document = GrantApplicationDocument(
        grant_application_id=application_id,
        document_type_id=document_type_id,
        file_path=save_upload(file, Folder.GRANT_DOCUMENTS, DOCUMENTS),
    )
    db.add(document)
    db.commit()
    return document


@router.get("/grant-application-documents/{document_id}/file")
def download_grant_application_document(
    document_id: uuid.UUID, user: CurrentUser, db: DbSession
) -> FileResponse:
    authorized_scope(db, user, GrantApplicationDocument, document_id)
    document = db.get_one(GrantApplicationDocument, document_id)
    path = document.file_path
    if path is None and document.organization_document_id is not None:
        # Attached reusable document: served from the organization's documents.
        path = get_live(db, OrganizationDocument, document.organization_document_id).file_path
    return file_response(path, download_name="document", inline=False)


@router.get("/fairs/{fair_id}/cover-image")
def download_fair_cover(fair_id: uuid.UUID, user: CurrentUser, db: DbSession) -> FileResponse:
    authorized_scope(db, user, Fair, fair_id)
    fair = db.get_one(Fair, fair_id)
    return file_response(fair.cover_image_path, download_name="cover", inline=True)


@router.delete("/organizations/{organization_id}/logo", response_model=OrganizationRead)
def delete_organization_logo(
    organization_id: uuid.UUID, user: CurrentUser, db: DbSession
) -> Organization:
    authorized_scope(db, user, Organization, organization_id)
    organization = db.get_one(Organization, organization_id)
    remove_file(db, organization, "logo_path")
    return organization
