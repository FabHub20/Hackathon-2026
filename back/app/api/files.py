"""Shared helpers for upload and download routes."""

import uuid
from collections.abc import Collection

from fastapi import UploadFile
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.core.errors import field_error, not_found
from app.models import DocumentType
from app.models.enums import DocumentScope
from app.services.storage import FileKind, Folder, delete_stored, resolve_stored, save_upload


def file_response(relative_path: str | None, *, download_name: str, inline: bool) -> FileResponse:
    """Serve a stored file; documents are downloaded, images may be displayed inline."""
    if relative_path is None:
        raise not_found()
    path, media_type = resolve_stored(relative_path)
    return FileResponse(
        path,
        media_type=media_type,
        filename=f"{download_name}{path.suffix}",
        content_disposition_type="inline" if inline else "attachment",
        headers={"X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store"},
    )


def swap_file(
    db: Session,
    row: object,
    column: str,
    upload: UploadFile,
    folder: Folder,
    allowed: tuple[FileKind, ...],
) -> None:
    """Store the new file and commit; the replaced file is erased only once the commit is done."""
    previous: str | None = getattr(row, column)
    setattr(row, column, save_upload(upload, folder, allowed))
    db.commit()
    delete_stored(previous)


def remove_file(db: Session, row: object, column: str) -> None:
    previous: str | None = getattr(row, column)
    setattr(row, column, None)
    db.commit()
    delete_stored(previous)


def check_document_type(
    db: Session,
    document_type_id: uuid.UUID,
    organization_id: uuid.UUID,
    scopes: Collection[DocumentScope],
) -> None:
    document_type = db.get(DocumentType, document_type_id)
    if (
        document_type is None
        or document_type.organization_id != organization_id
        or document_type.applies_to not in scopes
    ):
        raise field_error("document_type_id", "invalid_reference")
