"""Writing assistant for organizers, through any OpenAI-compatible chat API.

The default target is a small open model served by Ollama on the association's own server
(free, and the text never leaves it). Only public fair information and the organizer's own
request are sent: never names, e-mails or phone numbers from the database.
"""

import json
import urllib.error
import urllib.request
from dataclasses import dataclass
from enum import StrEnum
from typing import Any, Protocol

from app.core.config import get_settings
from app.models.enums import Locale


class AssistantTask(StrEnum):
    ANNOUNCEMENT = "announcement"
    VOLUNTEER_CALL = "volunteer_call"
    GRANT_SUMMARY = "grant_summary"
    SOCIAL_POST = "social_post"
    FREE = "free"


class AssistantError(Exception):
    """The model server refused the request or could not be reached."""


_LANGUAGES = {Locale.FR: "français", Locale.IT: "italien", Locale.CO: "corse"}

_TASKS = {
    AssistantTask.ANNOUNCEMENT: "Rédige une annonce publique courte (80 à 150 mots) pour la foire.",
    AssistantTask.VOLUNTEER_CALL: (
        "Rédige un appel chaleureux à de nouveaux bénévoles, en particulier des jeunes, "
        "pour la foire (100 mots au plus). Dis concrètement ce qu'ils feront."
    ),
    AssistantTask.GRANT_SUMMARY: (
        "Rédige la présentation du projet pour un dossier de demande de subvention : "
        "objectifs, public, patrimoine valorisé, retombées locales (200 mots au plus)."
    ),
    AssistantTask.SOCIAL_POST: (
        "Rédige un message court pour les réseaux sociaux (280 caractères au plus), "
        "avec deux ou trois mots-dièse."
    ),
    AssistantTask.FREE: "Aide l'organisateur pour la demande suivante.",
}

_SYSTEM = (
    "Tu aides les bénévoles d'une association corse à organiser leur foire. "
    "Écris simplement, avec des phrases courtes, compréhensibles par des personnes âgées. "
    "N'invente ni chiffre, ni date, ni nom : utilise seulement les informations données. "
    "Réponds en {language}, sans titre ni commentaire sur ta réponse."
)


@dataclass(frozen=True)
class AssistantRequest:
    task: AssistantTask
    locale: Locale
    instructions: str
    # Public facts about the fair (name, dates, places, programme), one per line.
    context: list[str]


class ChatModel(Protocol):
    def complete(self, messages: list[dict[str, str]]) -> str: ...


def build_messages(request: AssistantRequest) -> list[dict[str, str]]:
    facts = "\n".join(f"- {fact}" for fact in request.context) or "- (aucune)"
    user = f"{_TASKS[request.task]}\n\nInformations sur la foire :\n{facts}"
    if request.instructions:
        user += f"\n\nDemande de l'organisateur :\n{request.instructions}"
    return [
        {"role": "system", "content": _SYSTEM.format(language=_LANGUAGES[request.locale])},
        {"role": "user", "content": user},
    ]


class OpenAICompatibleModel:
    def __init__(self, base_url: str, model: str, api_key: str | None, timeout: float) -> None:
        if not base_url.startswith(("http://", "https://")):
            msg = "AI base URL must be an HTTP(S) URL"
            raise ValueError(msg)
        self._url = f"{base_url.rstrip('/')}/chat/completions"
        self._model = model
        self._api_key = api_key
        self._timeout = timeout

    def complete(self, messages: list[dict[str, str]]) -> str:
        headers = {"Content-Type": "application/json"}
        if self._api_key:
            headers["Authorization"] = f"Bearer {self._api_key}"
        body: dict[str, Any] = {"model": self._model, "messages": messages, "temperature": 0.4}
        request = urllib.request.Request(  # noqa: S310  # scheme checked in __init__
            self._url, method="POST", data=json.dumps(body).encode(), headers=headers
        )
        try:
            with urllib.request.urlopen(request, timeout=self._timeout) as response:  # noqa: S310
                answer = json.loads(response.read())
            content: str = answer["choices"][0]["message"]["content"]
        except (urllib.error.URLError, TimeoutError, ValueError, KeyError, IndexError) as exc:
            raise AssistantError("assistant request failed") from exc
        return content


def get_chat_model() -> ChatModel | None:
    """The configured model, or None while the assistant is off. Replaced in tests."""
    settings = get_settings()
    if not settings.ai_base_url:
        return None
    key = settings.ai_api_key.get_secret_value() if settings.ai_api_key else None
    return OpenAICompatibleModel(
        settings.ai_base_url, settings.ai_model, key, settings.ai_timeout_seconds
    )
