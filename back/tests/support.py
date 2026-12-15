"""Test helpers without side effects, importable from any test module."""

import os

import httpx2

from app.core.security import create_access_token
from app.models import User

# Every test sends its e-mails to Mailpit (docker compose service, or CI service).
MAILPIT_API_URL = os.environ.get("MAILPIT_API_URL", "http://127.0.0.1:8025/api/v1")

PASSWORD = "a-long-enough-password"


def auth_header(user: User) -> dict[str, str]:
    return {"Authorization": f"Bearer {create_access_token(str(user.id))}"}


class Mailbox:
    """Reads the e-mails caught by Mailpit."""

    def __init__(self) -> None:
        self._http = httpx2.Client(base_url=MAILPIT_API_URL, timeout=5)

    def clear(self) -> None:
        self._http.delete("/messages").raise_for_status()

    def close(self) -> None:
        self._http.close()

    def texts_to(self, address: str) -> list[str]:
        found = self._http.get("/search", params={"query": f"to:{address}"})
        found.raise_for_status()
        return [
            self._http.get(f"/message/{message['ID']}").raise_for_status().json()["Text"]
            for message in found.json()["messages"]
        ]
