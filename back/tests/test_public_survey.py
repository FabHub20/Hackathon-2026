from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Survey, SurveyAnswer, SurveyResponse
from app.models.enums import SurveyStatus
from app.services.demo_data import FAIR_SLUG, seed_demo

URL = f"/api/v1/public/surveys/{FAIR_SLUG}"


# Positions of the demo template questions.
AGE, DISCOVERY, ORIGIN, SATISFACTION, NEXT_YEAR = 0, 1, 2, 6, 7


@pytest.fixture
def questions(client: TestClient, db: Session) -> list[dict[str, Any]]:
    seed_demo(db)
    return list(client.get(URL).json()["questions"])


def _option(question: dict[str, Any], index: int = 0) -> str:
    return str(question["options"][index]["id"])


def test_survey_lists_questions_in_order_with_options(client: TestClient, db: Session) -> None:
    seed_demo(db)

    response = client.get(URL)

    assert response.status_code == 200
    body = response.json()
    assert body["fair"]["slug"] == FAIR_SLUG
    assert [q["position"] for q in body["questions"]] == list(range(8))
    assert len(body["questions"][AGE]["options"]) == 6
    assert body["questions"][SATISFACTION]["type"] == "scale_1_5"
    assert body["questions"][NEXT_YEAR]["type"] == "short_text"


def test_valid_answers_are_stored_without_time_or_identity(
    client: TestClient, db: Session, questions: list[dict[str, Any]]
) -> None:
    discovery = questions[DISCOVERY]
    answers = [
        {"question_id": questions[AGE]["id"], "option_ids": [_option(questions[AGE])]},
        {
            "question_id": discovery["id"],
            "option_ids": [_option(discovery, 0), _option(discovery, 1)],
        },
        {"question_id": questions[SATISFACTION]["id"], "value_number": 4},
        {"question_id": questions[NEXT_YEAR]["id"], "value_text": "  Plus de musique  "},
    ]

    response = client.post(
        f"{URL}/responses", json={"locale": "it", "channel": "qr_code", "answers": answers}
    )

    assert response.status_code == 204
    stored = db.scalars(select(SurveyResponse)).one()
    assert stored.locale == "it"
    assert set(SurveyResponse.__table__.c.keys()) == {
        "id",
        "survey_id",
        "submitted_on",
        "locale",
        "channel",
    }
    rows = db.scalars(select(SurveyAnswer).where(SurveyAnswer.response_id == stored.id)).all()
    assert len(rows) == 5
    assert "Plus de musique" in [row.value_text for row in rows]


@pytest.mark.parametrize(
    ("key", "answer"),
    [
        (AGE, {"option_ids": ["first", "second"]}),
        (SATISFACTION, {"value_number": 6}),
        (SATISFACTION, {"value_number": 2.5}),
        (NEXT_YEAR, {"value_text": "   "}),
        (NEXT_YEAR, {"value_text": "x" * 301}),
    ],
)
def test_answers_must_fit_the_question_type(
    client: TestClient, questions: list[dict[str, Any]], key: int, answer: dict[str, Any]
) -> None:
    question = questions[key]
    if answer.get("option_ids") == ["first", "second"]:
        answer = {"option_ids": [_option(question, 0), _option(question, 1)]}

    response = client.post(
        f"{URL}/responses", json={"answers": [{"question_id": question["id"], **answer}]}
    )

    assert response.status_code == 422


def test_option_of_another_question_is_rejected(
    client: TestClient, questions: list[dict[str, Any]]
) -> None:
    answer = {
        "question_id": questions[AGE]["id"],
        "option_ids": [_option(questions[ORIGIN])],
    }

    response = client.post(f"{URL}/responses", json={"answers": [answer]})

    assert response.status_code == 422
    assert response.json()["detail"][0]["type"] == "invalid_option"


def test_same_question_twice_and_empty_responses_are_rejected(
    client: TestClient, questions: list[dict[str, Any]]
) -> None:
    answer = {"question_id": questions[SATISFACTION]["id"], "value_number": 5}

    twice = client.post(f"{URL}/responses", json={"answers": [answer, answer]})
    empty = client.post(f"{URL}/responses", json={"answers": []})

    assert twice.status_code == 422
    assert empty.status_code == 422


def test_closed_survey_is_not_found(client: TestClient, db: Session) -> None:
    seed_demo(db)
    survey = db.scalars(select(Survey).where(Survey.public_slug == FAIR_SLUG)).one()
    survey.status = SurveyStatus.CLOSED
    db.commit()

    assert client.get(URL).status_code == 404
    assert client.post(f"{URL}/responses", json={"answers": []}).status_code == 404
