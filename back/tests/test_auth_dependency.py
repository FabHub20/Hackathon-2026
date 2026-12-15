import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.api.deps import CurrentSubject
from app.core.security import create_access_token


@pytest.fixture
def protected_client() -> TestClient:
    app = FastAPI()

    @app.get("/protected")
    def protected(subject: CurrentSubject) -> dict[str, str]:
        return {"subject": subject}

    return TestClient(app)


def test_missing_token_is_unauthorized(protected_client: TestClient) -> None:
    response = protected_client.get("/protected")

    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Bearer"


def test_invalid_token_is_unauthorized(protected_client: TestClient) -> None:
    response = protected_client.get("/protected", headers={"Authorization": "Bearer not-a-jwt"})

    assert response.status_code == 401


def test_valid_token_exposes_subject(protected_client: TestClient) -> None:
    token = create_access_token("organizer-7")

    response = protected_client.get("/protected", headers={"Authorization": f"Bearer {token}"})

    assert response.status_code == 200
    assert response.json() == {"subject": "organizer-7"}
