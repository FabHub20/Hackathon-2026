from collections.abc import Callable
from typing import Any

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Organization, Survey, User
from app.services.demo_data import FAIR_SLUG, ORGANIZATION_SLUG, seed_demo
from tests.support import auth_header

API = "/api/v1"

# Positions of the demo template questions.
AGE, ORIGIN, SATISFACTION, NEXT_YEAR = 0, 2, 6, 7


def _answer(client: TestClient, questions: list[dict[str, Any]], age: int, score: int) -> None:
    answers = [
        {"question_id": questions[AGE]["id"], "option_ids": [questions[AGE]["options"][age]["id"]]},
        {"question_id": questions[SATISFACTION]["id"], "value_number": score},
        {"question_id": questions[NEXT_YEAR]["id"], "value_text": f"Idea {score}{age}"},
    ]
    response = client.post(f"{API}/public/surveys/{FAIR_SLUG}/responses", json={"answers": answers})
    assert response.status_code == 204


def _by_position(results: dict[str, Any], position: int) -> dict[str, Any]:
    return next(q for q in results["questions"] if q["position"] == position)


def test_results_give_no_detail_below_five_answers(
    client: TestClient, db: Session, make_user: Callable[..., User]
) -> None:
    seed_demo(db)
    organization = db.scalars(
        select(Organization).where(Organization.slug == ORGANIZATION_SLUG)
    ).one()
    headers = auth_header(make_user(organization=organization))
    survey = db.scalars(select(Survey)).one()
    questions = client.get(f"{API}/public/surveys/{FAIR_SLUG}").json()["questions"]
    for _ in range(4):
        _answer(client, questions, age=0, score=4)

    early = client.get(f"{API}/surveys/{survey.id}/results", headers=headers).json()
    early_stats = client.get(
        f"{API}/organizations/{organization.id}/survey-statistics", headers=headers
    ).json()
    _answer(client, questions, age=1, score=5)
    results = client.get(f"{API}/surveys/{survey.id}/results", headers=headers).json()
    stats = client.get(
        f"{API}/organizations/{organization.id}/survey-statistics", headers=headers
    ).json()

    assert early["response_count"] == 4
    age_early = _by_position(early, AGE)
    assert age_early["suppressed"] is True
    assert age_early["options"] == []
    assert _by_position(early, NEXT_YEAR)["texts"] == []
    assert _by_position(early, SATISFACTION)["average"] is None
    [early_age_series] = [s for s in early_stats["series"] if s["stat_key"] == "age_bracket"]
    assert early_age_series["editions"][0]["suppressed"] is True
    assert early_age_series["editions"][0]["options"] == []

    assert results["min_answers"] == 5
    age = _by_position(results, AGE)
    assert age["suppressed"] is False
    counts = {option["code"]: option["count"] for option in age["options"]}
    assert counts["under_18"] == 4
    assert counts["18_25"] == 1
    assert counts["over_75"] == 0
    satisfaction = _by_position(results, SATISFACTION)
    assert satisfaction["average"] == "4.20"
    assert [option["count"] for option in satisfaction["options"]] == [0, 0, 0, 4, 1]
    assert _by_position(results, NEXT_YEAR)["texts"] == ["Idea 40"] * 4 + ["Idea 51"]
    assert _by_position(results, ORIGIN)["suppressed"] is True

    [age_series] = [s for s in stats["series"] if s["stat_key"] == "age_bracket"]
    [edition] = age_series["editions"]
    assert edition["edition"] == 30
    assert edition["answer_count"] == 5
    assert {o["code"]: o["count"] for o in edition["options"]}["under_18"] == 4
    [satisfaction_series] = [s for s in stats["series"] if s["stat_key"] == "satisfaction"]
    assert satisfaction_series["editions"][0]["average"] == "4.20"


def test_public_link_and_results_stay_within_the_organization(
    client: TestClient,
    db: Session,
    make_organization: Callable[[str], Organization],
    make_user: Callable[..., User],
) -> None:
    seed_demo(db)
    organization = db.scalars(
        select(Organization).where(Organization.slug == ORGANIZATION_SLUG)
    ).one()
    member = auth_header(make_user(organization=organization))
    outsider = auth_header(make_user(organization=make_organization("other")))
    survey = db.scalars(select(Survey)).one()

    link = client.get(
        f"{API}/surveys/{survey.id}/public-link",
        headers=member,
        params={"locale": "it", "channel": "volunteer_tablet"},
    ).json()
    hidden = [
        client.get(f"{API}/surveys/{survey.id}/results", headers=outsider),
        client.get(f"{API}/surveys/{survey.id}/public-link", headers=outsider),
        client.get(f"{API}/organizations/{organization.id}/survey-statistics", headers=outsider),
    ]

    assert link["url"].endswith(f"/it/surveys/{FAIR_SLUG}?channel=volunteer_tablet")
    assert link["qr_code_svg"].startswith("data:image/svg+xml")
    assert [response.status_code for response in hidden] == [404, 404, 404]
