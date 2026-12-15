"""Uploaded files: content-sniffed, size-limited, renamed, stored outside any public folder."""

import uuid
from dataclasses import dataclass
from enum import StrEnum
from pathlib import Path

from fastapi import UploadFile

from app.core.config import get_settings
from app.core.errors import not_found, unprocessable


@dataclass(frozen=True)
class FileKind:
    extension: str
    media_type: str
    signature: bytes
    # WebP files start with "RIFF", then 4 size bytes, then "WEBP".
    secondary: tuple[int, bytes] | None = None


PDF = FileKind("pdf", "application/pdf", b"%PDF-")
PNG = FileKind("png", "image/png", b"\x89PNG\r\n\x1a\n")
JPEG = FileKind("jpg", "image/jpeg", b"\xff\xd8\xff")
WEBP = FileKind("webp", "image/webp", b"RIFF", secondary=(8, b"WEBP"))

IMAGES = (PNG, JPEG, WEBP)
DOCUMENTS = (PDF, PNG, JPEG, WEBP)

_MEDIA_TYPES = {kind.extension: kind.media_type for kind in DOCUMENTS}


class Folder(StrEnum):
    REGISTRATION_DOCUMENTS = "registration-documents"
    ORGANIZATION_DOCUMENTS = "organization-documents"
    GRANT_DOCUMENTS = "grant-documents"
    ORDER_DOCUMENTS = "order-documents"
    FAIR_COVERS = "fair-covers"
    ORGANIZATION_LOGOS = "organization-logos"
    SPONSOR_LOGOS = "sponsor-logos"
    SPONSOR_VISUALS = "sponsor-visuals"


def _detect(head: bytes, allowed: tuple[FileKind, ...]) -> FileKind | None:
    for kind in allowed:
        if not head.startswith(kind.signature):
            continue
        if kind.secondary is None:
            return kind
        offset, marker = kind.secondary
        if head[offset : offset + len(marker)] == marker:
            return kind
    return None


def save_upload(upload: UploadFile, folder: Folder, allowed: tuple[FileKind, ...]) -> str:
    """Store the upload and return its path relative to the upload directory."""
    settings = get_settings()
    content = upload.file.read(settings.max_upload_bytes + 1)
    if len(content) > settings.max_upload_bytes:
        raise unprocessable("file_too_large")
    kind = _detect(content[:16], allowed)
    if kind is None:
        raise unprocessable("unsupported_file_type")

    relative = Path(folder.value) / f"{uuid.uuid4().hex}.{kind.extension}"
    target = settings.upload_dir / relative
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(content)
    return relative.as_posix()


def resolve_stored(relative_path: str) -> tuple[Path, str]:
    """Absolute path and media type of a stored file; refuses anything outside the directory."""
    root = get_settings().upload_dir.resolve()
    path = (root / relative_path).resolve()
    if not path.is_relative_to(root) or not path.is_file():
        raise not_found()
    media_type = _MEDIA_TYPES.get(path.suffix.removeprefix("."), "application/octet-stream")
    return path, media_type


def delete_stored(relative_path: str | None) -> None:
    if relative_path is None:
        return
    root = get_settings().upload_dir.resolve()
    path = (root / relative_path).resolve()
    if path.is_relative_to(root):
        path.unlink(missing_ok=True)
