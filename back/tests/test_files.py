from collections.abc import Callable

from fastapi.testclient import TestClient

from app.models import Organization, User
from tests.support import auth_header

PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 32


def test_logo_is_stored_and_served_safely(
    client: TestClient,
    make_user: Callable[..., User],
    make_organization: Callable[[str], Organization],
) -> None:
    organization = make_organization("a-leva")
    headers = auth_header(make_user(organization=organization))
    url = f"/api/v1/organizations/{organization.id}/logo"

    uploaded = client.put(
        url, files={"file": ("../../evil.png", PNG, "image/png")}, headers=headers
    )
    served = client.get(url, headers=headers)

    assert uploaded.status_code == 200
    assert served.status_code == 200
    assert served.content == PNG
    assert served.headers["content-type"] == "image/png"
    assert served.headers["x-content-type-options"] == "nosniff"
    assert served.headers["cache-control"] == "private, no-store"


def test_upload_is_rejected_when_content_is_not_an_image(
    client: TestClient,
    make_user: Callable[..., User],
    make_organization: Callable[[str], Organization],
) -> None:
    organization = make_organization("a-leva")

    response = client.put(
        f"/api/v1/organizations/{organization.id}/logo",
        files={"file": ("logo.png", b"%PDF-1.7", "image/png")},
        headers=auth_header(make_user(organization=organization)),
    )

    assert response.status_code == 422
    assert response.json() == {"detail": "unsupported_file_type"}


def test_files_of_other_organizations_are_hidden(
    client: TestClient,
    make_user: Callable[..., User],
    make_organization: Callable[[str], Organization],
) -> None:
    other = make_organization("other")

    response = client.get(
        f"/api/v1/organizations/{other.id}/logo",
        headers=auth_header(make_user(organization=make_organization("a-leva"))),
    )

    assert response.status_code == 404
