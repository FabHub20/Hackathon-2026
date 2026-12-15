"""API errors carry a stable snake_case code in `detail`; the front end translates it."""

from fastapi import FastAPI, HTTPException, Request, status
from fastapi.responses import JSONResponse
from psycopg import errors as pg_errors
from sqlalchemy.exc import IntegrityError


def not_found() -> HTTPException:
    # Also used when the resource exists but belongs to another organization, to hide it.
    return HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="not_found")


def forbidden() -> HTTPException:
    return HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="forbidden")


def conflict(code: str) -> HTTPException:
    return HTTPException(status_code=status.HTTP_409_CONFLICT, detail=code)


def unprocessable(code: str) -> HTTPException:
    return HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail=code)


# SQLSTATE class 23 (integrity constraint violation) mapped to an HTTP status and a code.
_INTEGRITY_ERRORS: dict[type[pg_errors.IntegrityError], tuple[int, str]] = {
    pg_errors.UniqueViolation: (status.HTTP_409_CONFLICT, "already_exists"),
    pg_errors.ForeignKeyViolation: (status.HTTP_409_CONFLICT, "reference_conflict"),
    pg_errors.CheckViolation: (status.HTTP_422_UNPROCESSABLE_CONTENT, "check_violation"),
    pg_errors.NotNullViolation: (status.HTTP_422_UNPROCESSABLE_CONTENT, "missing_value"),
}


async def _integrity_error_handler(_: Request, exc: Exception) -> JSONResponse:
    origin = exc.orig if isinstance(exc, IntegrityError) else None
    for error_class, (status_code, code) in _INTEGRITY_ERRORS.items():
        if isinstance(origin, error_class):
            return JSONResponse(
                status_code=status_code,
                content={"detail": code, "constraint": origin.diag.constraint_name},
            )
    raise exc


def register_error_handlers(app: FastAPI) -> None:
    app.add_exception_handler(IntegrityError, _integrity_error_handler)


def field_error(field: str, code: str) -> HTTPException:
    """Same shape as FastAPI request validation errors, so the front end handles one format."""
    return HTTPException(
        status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
        detail=[{"type": code, "loc": ["body", field], "msg": code}],
    )
