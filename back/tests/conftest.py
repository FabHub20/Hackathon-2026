import os
import shutil
import subprocess
import sys
import tempfile
from collections.abc import Callable, Iterator
from datetime import date, timedelta
from decimal import Decimal
from typing import Any

import psycopg
import pytest
from fastapi.testclient import TestClient
from psycopg import sql
from sqlalchemy import Connection, create_engine
from sqlalchemy.orm import Session

# Must run before any app module reads the settings. Database settings come from the
# root .env locally and from the job environment in CI.
os.environ.setdefault("ENVIRONMENT", "test")
os.environ.setdefault("JWT_SECRET_KEY", "test-secret-key-that-is-long-enough-for-hs256")
os.environ["UPLOAD_DIR"] = tempfile.mkdtemp(prefix="fierelink-uploads-")

from app.api.deps import get_public_form_limiter, get_survey_limiter
from app.core.config import BACK_DIR, get_settings
from app.core.security import hash_password
from app.db.session import get_db
from app.main import create_app
from app.models import Fair, FairPricing, Membership, Organization, User
from app.models.enums import FairStatus, MemberRole
from tests.support import PASSWORD, Mailbox

# The tests run against a dedicated database, recreated and migrated once per session.
_base = get_settings()
TEST_DB = f"{_base.postgres_db}_test"
os.environ["POSTGRES_DB"] = TEST_DB
get_settings.cache_clear()


def _admin_connection() -> psycopg.Connection[Any]:
    return psycopg.connect(
        host=_base.postgres_host,
        port=_base.postgres_port,
        user=_base.postgres_user,
        password=_base.postgres_password.get_secret_value(),
        dbname="postgres",
        autocommit=True,
    )


@pytest.fixture(scope="session", autouse=True)
def _upload_dir() -> Iterator[None]:
    yield
    shutil.rmtree(get_settings().upload_dir, ignore_errors=True)


@pytest.fixture(scope="session")
def connection() -> Iterator[Connection]:
    with _admin_connection() as admin:
        admin.execute(
            sql.SQL("DROP DATABASE IF EXISTS {} WITH (FORCE)").format(sql.Identifier(TEST_DB))
        )
        admin.execute(sql.SQL("CREATE DATABASE {}").format(sql.Identifier(TEST_DB)))
    # Same command as in production, in a child process so Alembic's logging setup stays out.
    subprocess.run(
        [sys.executable, "-m", "alembic", "upgrade", "head"],
        cwd=BACK_DIR,
        env=os.environ,
        check=True,
    )
    engine = create_engine(get_settings().database_url)
    with engine.connect() as conn:
        yield conn
    engine.dispose()


@pytest.fixture
def db(connection: Connection) -> Iterator[Session]:
    """A session whose commits become savepoints, all rolled back after the test."""
    transaction = connection.begin()
    session = Session(
        bind=connection,
        join_transaction_mode="create_savepoint",
        autoflush=False,
        expire_on_commit=False,
    )
    yield session
    session.close()
    transaction.rollback()


@pytest.fixture
def client(db: Session) -> Iterator[TestClient]:
    get_public_form_limiter.cache_clear()
    get_survey_limiter.cache_clear()
    app = create_app()

    def test_db() -> Iterator[Session]:
        # Like the real dependency, whose session rolls back uncommitted work on close.
        try:
            yield db
        finally:
            db.rollback()

    app.dependency_overrides[get_db] = test_db
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def make_user(db: Session) -> Callable[..., User]:
    counter = iter(range(1_000_000))

    def make(
        *,
        admin: bool = False,
        organization: Organization | None = None,
        role: MemberRole = MemberRole.ORGANIZER,
    ) -> User:
        user = User(
            email=f"user{next(counter)}@example.com",
            full_name="Test User",
            password_hash=hash_password(PASSWORD),
            is_platform_admin=admin,
        )
        db.add(user)
        db.flush()
        if organization is not None:
            db.add(Membership(user_id=user.id, organization_id=organization.id, role=role))
        db.commit()
        return user

    return make


@pytest.fixture
def make_organization(db: Session) -> Callable[[str], Organization]:
    def make(slug: str) -> Organization:
        organization = Organization(name=slug.title(), slug=slug, country="FR")
        db.add(organization)
        db.commit()
        return organization

    return make


@pytest.fixture
def make_fair(db: Session) -> Callable[..., Fair]:
    """A fair one month ahead, priced 50 for 3 m, 10 per extra metre, 30 for electricity."""

    def make(
        organization: Organization,
        slug: str,
        status: FairStatus = FairStatus.REGISTRATIONS_OPEN,
    ) -> Fair:
        start = date.today() + timedelta(days=30)
        fair = Fair(
            organization_id=organization.id,
            name={"fr": slug},
            slug=slug,
            start_date=start,
            end_date=start + timedelta(days=1),
            status=status,
        )
        db.add(fair)
        db.flush()
        db.add(
            FairPricing(
                fair_id=fair.id,
                base_fee=Decimal(50),
                base_meters=Decimal(3),
                extra_meter_fee=Decimal(10),
                electricity_fee=Decimal(30),
                entry_fee=Decimal(3),
            )
        )
        db.commit()
        return fair

    return make


@pytest.fixture
def mailbox() -> Iterator[Mailbox]:
    box = Mailbox()
    box.clear()
    yield box
    box.close()
