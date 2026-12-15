import re
import uuid
from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient

from app.main import create_app

# Routes reachable without an organizer account.
_OPEN = re.compile(r"^/api/v1/(public/|health|auth/login$|auth/invitations/accept$)")


def _protected_operations() -> list[tuple[str, str]]:
    paths = create_app().openapi()["paths"]
    return [
        (method, re.sub(r"\{[^}]+\}", str(uuid.uuid4()), path))
        for path, operations in paths.items()
        if not _OPEN.match(path)
        for method in operations
    ]


def test_openapi_lists_every_module() -> None:
    paths = create_app().openapi()["paths"]

    for prefix in (
        "/fairs/",
        "/registrations/",
        "/shifts/",
        "/announcements/",
        "/orders/",
        "/sponsorships/",
        "/grant-calls/",
        "/payments/",
        "/surveys/",
    ):
        assert any(prefix in path for path in paths), prefix


@pytest.fixture(scope="module")
def anonymous() -> Iterator[TestClient]:
    # Authentication fails before any query, so no database session is needed here.
    with TestClient(create_app()) as test_client:
        yield test_client


@pytest.mark.parametrize(("method", "url"), _protected_operations())
def test_every_organizer_route_requires_authentication(
    anonymous: TestClient, method: str, url: str
) -> None:
    response = anonymous.request(method, url)

    assert response.status_code == 401, response.text
