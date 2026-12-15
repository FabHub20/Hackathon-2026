"""Generic organizer CRUD: list and create under a parent, read, update and delete by id.

Every route checks that the user belongs to the organization owning the row, and every
foreign key sent in a body must point inside the same organization (and fair, when the
row belongs to one).
"""

import uuid
from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass, field
from types import GenericAlias
from typing import Annotated, Any

from fastapi import APIRouter, Query, Response, status
from pydantic import BaseModel
from sqlalchemy import ColumnElement, select
from sqlalchemy.orm import Session

from app.api.deps import CurrentUser, DbSession
from app.api.scope import Scope, authorized_scope, resolve_scope
from app.core.errors import field_error, not_found
from app.db.base import Entity
from app.models import Exhibitor, Membership, User
from app.services.storage import delete_stored


@dataclass
class WriteContext:
    db: Session
    user: User
    scope: Scope
    obj: Any
    # Validated fields written by this request.
    changes: dict[str, Any]
    is_new: bool


Hook = Callable[[WriteContext], None]


@dataclass(frozen=True)
class ChildFiles:
    """Files of rows removed by ON DELETE CASCADE, to erase from disk with their parent."""

    model: type[Entity]
    parent_fk: str
    column: str


@dataclass(frozen=True)
class Parent:
    """Collection routes live under /{path}/{parent_id}; `fk` is the child's column to it."""

    model: type[Entity]
    path: str
    fk: str


@dataclass(frozen=True)
class Resource:
    model: type[Entity]
    path: str
    tag: str
    read: type[BaseModel]
    parent: Parent
    create: type[BaseModel] | None = None
    update: type[BaseModel] | None = None
    references: Mapping[str, type[Entity]] = field(default_factory=dict)
    before_write: Hook | None = None
    after_create: Hook | None = None
    order_by: tuple[str, ...] = ("created_at",)
    file_columns: tuple[str, ...] = ()
    child_files: tuple[ChildFiles, ...] = ()
    deletable: bool = True
    # GDPR: rows with personal data are flagged deleted and anonymized instead of removed.
    soft_delete: Callable[[Any], None] | None = None
    # False when another resource already serves /{path}/{id} for the same model.
    item_routes: bool = True


def _has_membership(db: Session, user_id: uuid.UUID, organization_id: uuid.UUID) -> bool:
    return (
        db.execute(
            select(Membership.id)
            .join(User, User.id == Membership.user_id)
            .where(
                Membership.user_id == user_id,
                Membership.organization_id == organization_id,
                User.deleted_at.is_(None),
            )
        ).first()
        is not None
    )


def _reference_allowed(db: Session, scope: Scope, target: type[Entity], value: uuid.UUID) -> bool:
    if target is User:
        return _has_membership(db, value, scope.organization_id)
    if target is Exhibitor:
        exhibitor = db.get(Exhibitor, value)
        return exhibitor is not None and exhibitor.deleted_at is None
    referenced = resolve_scope(db, target, value)
    if referenced is None or referenced.organization_id != scope.organization_id:
        return False
    if "deleted_at" in target.__table__.c:
        row = db.get(target, value)
        if row is None or getattr(row, "deleted_at", None) is not None:
            return False
    return scope.fair_id is None or referenced.fair_id in (None, scope.fair_id)


def check_references(
    db: Session, scope: Scope, changes: Mapping[str, Any], references: Mapping[str, type[Entity]]
) -> None:
    for name, target in references.items():
        value = changes.get(name)
        if value is not None and not _reference_allowed(db, scope, target, value):
            raise field_error(name, "invalid_reference")


def reject_nulls(model: type[Entity], changes: Mapping[str, Any]) -> None:
    for name, value in changes.items():
        if value is None and not model.__table__.c[name].nullable:
            raise field_error(name, "missing")


def _check_schema_columns(resource: Resource) -> None:
    """Fail at start-up if a schema exposes a field that is not a column of the model."""
    columns = set(resource.model.__table__.c.keys())
    for schema in (resource.create, resource.update):
        if schema is None:
            continue
        unknown = set(schema.model_fields) - columns
        if unknown:
            msg = f"{schema.__name__} has fields that are not columns: {sorted(unknown)}"
            raise ValueError(msg)


def _live(model: type[Entity]) -> list[ColumnElement[bool]]:
    """Filter hiding soft-deleted rows, for models that have deleted_at."""
    table = model.__table__
    return [table.c.deleted_at.is_(None)] if "deleted_at" in table.c else []


def get_live(db: Session, model: type[Entity], row_id: uuid.UUID) -> Any:
    row = db.get(model, row_id)
    if row is None or getattr(row, "deleted_at", None) is not None:
        raise not_found()
    return row


def _with_body[F: Callable[..., Any]](endpoint: F, schema: type[BaseModel]) -> F:
    """Tell FastAPI which model validates the request body of a generated endpoint."""
    endpoint.__annotations__["body"] = schema
    return endpoint


def _register(router: APIRouter, res: Resource) -> None:
    _check_schema_columns(res)
    model = res.model
    table = model.__table__
    parent_column = table.c[res.parent.fk]
    ordering = [table.c[name] for name in res.order_by]
    collection = f"/{res.parent.path}/{{parent_id}}/{res.path}"
    item = f"/{res.path}/{{item_id}}"
    read_list = GenericAlias(list, (res.read,))

    def list_items(
        parent_id: uuid.UUID,
        db: DbSession,
        user: CurrentUser,
        limit: Annotated[int, Query(ge=1, le=500)] = 100,
        offset: Annotated[int, Query(ge=0)] = 0,
    ) -> Sequence[Any]:
        authorized_scope(db, user, res.parent.model, parent_id)
        statement = (
            select(model)
            .where(parent_column == parent_id, *_live(model))
            .order_by(*ordering)
            .offset(offset)
        )
        return db.scalars(statement.limit(limit)).all()

    router.add_api_route(
        collection,
        list_items,
        methods=["GET"],
        response_model=read_list,
        tags=[res.tag],
        name=f"list_{res.path}",
    )

    if res.create is not None:

        def create_item(
            parent_id: uuid.UUID, body: BaseModel, db: DbSession, user: CurrentUser
        ) -> Any:
            scope = authorized_scope(db, user, res.parent.model, parent_id)
            changes = body.model_dump()
            reject_nulls(model, changes)
            check_references(db, scope, changes, res.references)
            obj = model(**changes)
            setattr(obj, res.parent.fk, parent_id)
            context = WriteContext(db, user, scope, obj, changes, is_new=True)
            if res.before_write is not None:
                res.before_write(context)
            db.add(obj)
            db.flush()
            if res.after_create is not None:
                res.after_create(context)
            db.commit()
            return obj

        router.add_api_route(
            collection,
            _with_body(create_item, res.create),
            methods=["POST"],
            response_model=res.read,
            status_code=status.HTTP_201_CREATED,
            tags=[res.tag],
            name=f"create_{res.path}",
        )

    if not res.item_routes:
        return

    def read_item(item_id: uuid.UUID, db: DbSession, user: CurrentUser) -> Any:
        authorized_scope(db, user, model, item_id)
        return get_live(db, model, item_id)

    router.add_api_route(
        item,
        read_item,
        methods=["GET"],
        response_model=res.read,
        tags=[res.tag],
        name=f"read_{res.path}",
    )

    if res.update is not None:

        def update_item(
            item_id: uuid.UUID, body: BaseModel, db: DbSession, user: CurrentUser
        ) -> Any:
            scope = authorized_scope(db, user, model, item_id)
            obj = get_live(db, model, item_id)
            changes = body.model_dump(exclude_unset=True)
            reject_nulls(model, changes)
            check_references(db, scope, changes, res.references)
            for name, value in changes.items():
                setattr(obj, name, value)
            if res.before_write is not None:
                res.before_write(WriteContext(db, user, scope, obj, changes, is_new=False))
            db.commit()
            return obj

        router.add_api_route(
            item,
            _with_body(update_item, res.update),
            methods=["PATCH"],
            response_model=res.read,
            tags=[res.tag],
            name=f"update_{res.path}",
        )

    if res.deletable:

        def delete_item(item_id: uuid.UUID, db: DbSession, user: CurrentUser) -> Response:
            authorized_scope(db, user, model, item_id)
            obj = get_live(db, model, item_id)
            if res.soft_delete is not None:
                res.soft_delete(obj)
                db.commit()
                return Response(status_code=status.HTTP_204_NO_CONTENT)
            files = [getattr(obj, column) for column in res.file_columns]
            for child in res.child_files:
                child_table = child.model.__table__
                files.extend(
                    db.scalars(
                        select(child_table.c[child.column]).where(
                            child_table.c[child.parent_fk] == item_id
                        )
                    ).all()
                )
            db.delete(obj)
            db.commit()
            for path in files:
                delete_stored(path)
            return Response(status_code=status.HTTP_204_NO_CONTENT)

        router.add_api_route(
            item,
            delete_item,
            methods=["DELETE"],
            status_code=status.HTTP_204_NO_CONTENT,
            response_class=Response,
            tags=[res.tag],
            name=f"delete_{res.path}",
        )


def build_router(resources: Sequence[Resource]) -> APIRouter:
    router = APIRouter()
    for resource in resources:
        _register(router, resource)
    return router
