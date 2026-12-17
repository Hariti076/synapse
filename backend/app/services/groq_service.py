"""GroqCloud LLM client for SYNAPSE agent reasoning."""

from __future__ import annotations

import json
import logging
import re
import time
from typing import Any, Optional

from app.core.config import Settings, get_settings

logger = logging.getLogger(__name__)


class GroqUnavailableError(RuntimeError):
    pass


class GroqService:
    def __init__(self, settings: Optional[Settings] = None) -> None:
        self.settings = settings or get_settings()

    def is_configured(self) -> bool:
        return self.settings.groq_configured

    def status(self) -> dict[str, Any]:
        return {
            "configured": self.is_configured(),
            "model": self.settings.groq_model,
            "base_url": self.settings.groq_base_url,
            "message": (
                "Groq ready"
                if self.is_configured()
                else "Set GROQ_API_KEY from https://console.groq.com/keys"
            ),
        }

    def chat(
        self,
        messages: list[dict[str, str]],
        *,
        temperature: float = 0.2,
        max_tokens: int = 2048,
        json_mode: bool = False,
        max_retries: int = 3,
    ) -> str:
        if not self.is_configured():
            raise GroqUnavailableError(
                "GROQ_API_KEY is not set. Get a free key at https://console.groq.com/keys"
            )
        from groq import Groq

        client = Groq(api_key=self.settings.groq_api_key)
        kwargs: dict[str, Any] = {
            "model": self.settings.groq_model,
            "messages": messages,
            "temperature": temperature,
            "max_tokens": max_tokens,
        }
        if json_mode:
            kwargs["response_format"] = {"type": "json_object"}

        last_exc: Exception | None = None
        for attempt in range(max_retries):
            try:
                completion = client.chat.completions.create(**kwargs)
                return completion.choices[0].message.content or ""
            except Exception as exc:  # noqa: BLE001
                last_exc = exc
                msg = str(exc).lower()
                retryable = any(
                    token in msg
                    for token in ("429", "rate limit", "timeout", "temporarily", "overloaded")
                )
                if not retryable or attempt >= max_retries - 1:
                    raise
                sleep_s = 1.5 * (attempt + 1)
                logger.warning(
                    "Groq transient error (attempt %s/%s); retrying in %.1fs: %s",
                    attempt + 1,
                    max_retries,
                    sleep_s,
                    type(exc).__name__,
                )
                time.sleep(sleep_s)
        raise last_exc or GroqUnavailableError("Groq request failed")

    def chat_json(
        self,
        system: str,
        user: str,
        *,
        temperature: float = 0.1,
    ) -> dict[str, Any]:
        raw = self.chat(
            [
                {"role": "system", "content": system},
                {"role": "user", "content": user},
            ],
            temperature=temperature,
            json_mode=True,
        )
        try:
            return json.loads(raw)
        except json.JSONDecodeError:
            match = re.search(r"\{[\s\S]*\}", raw)
            if match:
                return json.loads(match.group(0))
            logger.error("Groq returned non-JSON: %s", raw[:500])
            raise

    def chat_with_tools(
        self,
        messages: list[dict[str, Any]],
        tools: list[dict[str, Any]],
        *,
        temperature: float = 0.2,
        max_tokens: int = 2048,
        tool_choice: str | dict[str, Any] = "auto",
        max_retries: int = 3,
    ) -> Any:
        """Groq function-calling turn. Returns the raw assistant message object."""
        if not self.is_configured():
            raise GroqUnavailableError(
                "GROQ_API_KEY is not set. Get a free key at https://console.groq.com/keys"
            )
        from groq import Groq

        client = Groq(api_key=self.settings.groq_api_key)
        kwargs: dict[str, Any] = {
            "model": self.settings.groq_model,
            "messages": messages,
            "temperature": temperature,
            "max_tokens": max_tokens,
            "tools": tools,
            "tool_choice": tool_choice,
        }
        last_exc: Exception | None = None
        for attempt in range(max_retries):
            try:
                completion = client.chat.completions.create(**kwargs)
                return completion.choices[0].message
            except Exception as exc:  # noqa: BLE001
                last_exc = exc
                msg = str(exc).lower()
                retryable = any(
                    token in msg
                    for token in ("429", "rate limit", "timeout", "temporarily", "overloaded")
                )
                if not retryable or attempt >= max_retries - 1:
                    raise
                sleep_s = 1.5 * (attempt + 1)
                logger.warning(
                    "Groq tools transient error (attempt %s/%s); retrying in %.1fs: %s",
                    attempt + 1,
                    max_retries,
                    sleep_s,
                    type(exc).__name__,
                )
                time.sleep(sleep_s)
        raise last_exc or GroqUnavailableError("Groq tools request failed")


_groq_singleton: Optional[GroqService] = None


def get_groq_service() -> GroqService:
    global _groq_singleton
    if _groq_singleton is None:
        _groq_singleton = GroqService()
    return _groq_singleton
