from collections.abc import Callable
from datetime import UTC, datetime, timedelta

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models import Fair, Organization, ProgramEvent, Site, User
from app.models.enums import ProgramCategory
from app.services.assistant import AssistantError, get_chat_model
from tests.support import auth_header


class FakeModel:
    def __init__(self, fail: bool = False) -> None:
        self.messages: list[dict[str, str]] = []
        self.fail = fail

    def complete(self, messages: list[dict[str, str]]) -> str:
        if self.fail:
            raise AssistantError("down")
        self.messages = messages
        return "  Venez nombreux !  "


def test_assistant_drafts_from_public_fair_facts_only(
    client: TestClient,
    db: Session,
    make_user: Callable[..., User],
    make_organization: Callable[[str], Organization],
    make_fair: Callable[..., Fair],
) -> None:
    organization = make_organization("a-leva")
    fair = make_fair(organization, "festa")
    user = make_user(organization=organization)
    start = datetime(2027, 7, 10, 18, tzinfo=UTC)
    db.add_all(
        [
            Site(fair_id=fair.id, name="Vezzani"),
            ProgramEvent(
                fair_id=fair.id,
                title={"fr": "Concert"},
                category=ProgramCategory.CONCERT,
                starts_at=start,
                ends_at=start + timedelta(hours=2),
            ),
        ]
    )
    db.commit()
    model = FakeModel()
    client.app.dependency_overrides[get_chat_model] = lambda: model  # type: ignore[attr-defined]

    status = client.get("/api/v1/assistant", headers=auth_header(user))
    draft = client.post(
        f"/api/v1/fairs/{fair.id}/assistant",
        json={"task": "announcement", "instructions": "Ton joyeux", "locale": "it"},
        headers=auth_header(user),
    )

    assert status.json() == {"enabled": True}
    assert draft.json() == {"text": "Venez nombreux !"}
    system, prompt = model.messages
    assert "italien" in system["content"]
    assert "Lieu : Vezzani" in prompt["content"]
    assert "10/07 20:00 Concert" in prompt["content"]
    assert "Ton joyeux" in prompt["content"]
    assert user.email not in prompt["content"]


def test_assistant_is_off_or_failing(
    client: TestClient,
    make_user: Callable[..., User],
    make_organization: Callable[[str], Organization],
    make_fair: Callable[..., Fair],
) -> None:
    organization = make_organization("a-leva")
    fair = make_fair(organization, "festa")
    headers = auth_header(make_user(organization=organization))
    body = {"task": "free", "instructions": "Bonjour"}

    off = client.post(f"/api/v1/fairs/{fair.id}/assistant", json=body, headers=headers)
    client.app.dependency_overrides[get_chat_model] = lambda: FakeModel(fail=True)  # type: ignore[attr-defined]
    failing = client.post(f"/api/v1/fairs/{fair.id}/assistant", json=body, headers=headers)

    assert off.status_code == 503
    assert off.json()["detail"] == "assistant_unavailable"
    assert failing.status_code == 502
