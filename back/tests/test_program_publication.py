from collections.abc import Callable
from datetime import UTC, datetime, timedelta

from fastapi.testclient import TestClient

from app.models import Fair, Organization, User
from tests.support import auth_header

API = "/api/v1"


def _event(title: str, *, is_public: bool) -> dict[str, object]:
    start = datetime.now(UTC) + timedelta(days=30)
    return {
        "title": {"fr": title, "it": f"{title} (it)"},
        "category": "concert",
        "starts_at": start.isoformat(),
        "ends_at": (start + timedelta(hours=2)).isoformat(),
        "is_public": is_public,
    }


def _public_titles(client: TestClient, slug: str) -> list[str]:
    program = client.get(f"{API}/public/fairs/{slug}").json()["program"]
    return [event["title"]["fr"] for event in program]


def test_programme_reaches_the_public_page_only_once_published(
    client: TestClient,
    make_organization: Callable[[str], Organization],
    make_user: Callable[..., User],
    make_fair: Callable[..., Fair],
) -> None:
    organization = make_organization("a-leva")
    headers = auth_header(make_user(organization=organization))
    fair = make_fair(organization, "festa")
    for body in (_event("Concert", is_public=True), _event("Briefing", is_public=False)):
        created = client.post(f"{API}/fairs/{fair.id}/program-events", headers=headers, json=body)
        assert created.status_code == 201

    before = _public_titles(client, "festa")
    published = client.patch(
        f"{API}/fairs/{fair.id}",
        headers=headers,
        json={"program_published_at": datetime.now(UTC).isoformat()},
    )
    after = _public_titles(client, "festa")
    client.patch(f"{API}/fairs/{fair.id}", headers=headers, json={"program_published_at": None})
    withdrawn = _public_titles(client, "festa")

    assert before == []
    assert published.status_code == 200
    assert published.json()["program_published_at"] is not None
    # Internal events, such as volunteer briefings, never reach the public page.
    assert after == ["Concert"]
    assert withdrawn == []
