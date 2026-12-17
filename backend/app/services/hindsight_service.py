"""Real Vectorize Hindsight integration (retain / recall / reflect).

Uses the official `hindsight-client` SDK. Never substitutes a mock memory system.
When credentials or the server are unavailable, methods raise HindsightUnavailableError
and callers must surface that status explicitly.
"""

from __future__ import annotations

import logging
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any, Callable, Optional, TypeVar

from app.core.config import Settings, get_settings

logger = logging.getLogger(__name__)

T = TypeVar("T")


class HindsightUnavailableError(RuntimeError):
    """Raised when Hindsight is not configured or cannot be reached."""


@dataclass
class MemoryHit:
    text: str
    memory_type: Optional[str] = None
    memory_id: Optional[str] = None
    chunk_id: Optional[str] = None
    raw: dict[str, Any] = field(default_factory=dict)


@dataclass
class RecallResult:
    query: str
    results: list[MemoryHit]
    raw: Any = None


@dataclass
class ReflectResult:
    query: str
    text: str
    raw: Any = None


@dataclass
class HindsightStatus:
    configured: bool
    connected: bool
    mode: str
    base_url: str
    bank_id: str
    api_version: Optional[str] = None
    message: str = ""
    last_error: Optional[str] = None


class HindsightService:
    """Thin wrapper around official Hindsight client retain/recall/reflect APIs."""

    def __init__(self, settings: Optional[Settings] = None) -> None:
        self.settings = settings or get_settings()
        self._client = None
        self._last_error: Optional[str] = None

    @property
    def bank_id(self) -> str:
        return self.settings.hindsight_bank_id

    def is_configured(self) -> bool:
        return self.settings.hindsight_configured

    def _build_client(self):
        if not self.is_configured():
            raise HindsightUnavailableError(
                "Hindsight is not configured. Set HINDSIGHT_BASE_URL and, for Cloud, "
                "HINDSIGHT_API_KEY. See .env.example."
            )
        try:
            from hindsight_client import Hindsight
        except ImportError as exc:
            raise HindsightUnavailableError(
                "hindsight-client is not installed. Run: pip install hindsight-client"
            ) from exc

        kwargs: dict[str, Any] = {
            "base_url": self.settings.hindsight_base_url.rstrip("/"),
            "timeout": self.settings.hindsight_timeout_seconds,
        }
        if self.settings.hindsight_api_key.strip():
            kwargs["api_key"] = self.settings.hindsight_api_key.strip()
        return Hindsight(**kwargs)

    def get_client(self):
        if self._client is None:
            self._client = self._build_client()
        return self._client

    def reset_client(self) -> None:
        if self._client is not None:
            try:
                self._client.close()
            except Exception:  # noqa: BLE001
                pass
        self._client = None

    def status(self) -> HindsightStatus:
        mode = "cloud" if "api.hindsight.ai" in self.settings.hindsight_base_url else "self-hosted"
        if not self.is_configured():
            return HindsightStatus(
                configured=False,
                connected=False,
                mode=mode,
                base_url=self.settings.hindsight_base_url,
                bank_id=self.settings.hindsight_bank_id,
                message="Missing Hindsight credentials. Configure .env — do not use a mock.",
                last_error=self._last_error,
            )
        try:
            client = self.get_client()
            version = client.get_version()
            api_version = getattr(version, "api_version", None) or str(version)
            self._last_error = None
            return HindsightStatus(
                configured=True,
                connected=True,
                mode=mode,
                base_url=self.settings.hindsight_base_url,
                bank_id=self.settings.hindsight_bank_id,
                api_version=str(api_version),
                message="Connected to Hindsight. RETAIN/RECALL/REFLECT available.",
            )
        except Exception as exc:  # noqa: BLE001
            self._last_error = str(exc)
            logger.warning("Hindsight connectivity check failed: %s", exc)
            return HindsightStatus(
                configured=True,
                connected=False,
                mode=mode,
                base_url=self.settings.hindsight_base_url,
                bank_id=self.settings.hindsight_bank_id,
                message="Configured but unreachable. Verify server/API key.",
                last_error=self._last_error,
            )

    def ensure_bank(self) -> None:
        client = self.get_client()
        try:
            client.create_bank(
                bank_id=self.bank_id,
                name=self.settings.hindsight_bank_name,
                mission=(
                    "I am SYNAPSE, the organizational memory agent for Nexora Technologies. "
                    "I prioritize verified incident outcomes, failed attempts, successful fixes, "
                    "and human-confirmed feedback. I never invent evidence. I cite retrieved memories. "
                    "I flag insufficient evidence explicitly. I never recommend automatically executing "
                    "production changes."
                ),
                disposition={"skepticism": 4, "literalism": 4, "empathy": 2},
            )
        except Exception as exc:  # noqa: BLE001
            # Bank may already exist — treat as success if subsequent ops work
            logger.info("create_bank result/note: %s", exc)

    def _call_isolated(self, fn: Callable[[], T]) -> T:
        """Run Hindsight SDK calls in an isolated thread with a fresh client.

        FastAPI sync routes run in a threadpool; the Hindsight/aiohttp client can
        raise 'Timeout context manager should be used inside a task' when reused
        across those contexts. Isolating avoids that without mocking.
        """

        def _runner() -> T:
            # Fresh client bound to this thread's event loop/context
            self.reset_client()
            try:
                return fn()
            finally:
                self.reset_client()

        with ThreadPoolExecutor(max_workers=1) as pool:
            return pool.submit(_runner).result(timeout=max(60.0, self.settings.hindsight_timeout_seconds + 30))

    def retain(
        self,
        content: str,
        *,
        context: Optional[str] = None,
        document_id: Optional[str] = None,
        metadata: Optional[dict[str, Any]] = None,
        timestamp: Optional[datetime] = None,
        retain_async: bool = False,
    ) -> Any:
        def _do() -> Any:
            client = self.get_client()
            kwargs: dict[str, Any] = {
                "bank_id": self.bank_id,
                "content": content,
                "retain_async": retain_async,
            }
            if context:
                kwargs["context"] = context
            if document_id:
                kwargs["document_id"] = document_id
            if metadata:
                kwargs["metadata"] = metadata
            if timestamp:
                kwargs["timestamp"] = timestamp
            return client.retain(**kwargs)

        return self._call_isolated(_do)

    def retain_batch(
        self,
        items: list[dict[str, Any]],
        *,
        document_id: Optional[str] = None,
        retain_async: bool = False,
    ) -> Any:
        def _do() -> Any:
            client = self.get_client()
            kwargs: dict[str, Any] = {
                "bank_id": self.bank_id,
                "items": items,
                "retain_async": retain_async,
            }
            if document_id:
                kwargs["document_id"] = document_id
            return client.retain_batch(**kwargs)

        return self._call_isolated(_do)

    def recall(
        self,
        query: str,
        *,
        budget: str = "mid",
        max_tokens: int = 4096,
        types: Optional[list[str]] = None,
        include_chunks: bool = True,
    ) -> RecallResult:
        def _do() -> RecallResult:
            client = self.get_client()
            kwargs: dict[str, Any] = {
                "bank_id": self.bank_id,
                "query": query,
                "budget": budget,
                "max_tokens": max_tokens,
                "include_chunks": include_chunks,
            }
            if types:
                kwargs["types"] = types
            response = client.recall(**kwargs)
            hits: list[MemoryHit] = []
            for r in getattr(response, "results", None) or []:
                hits.append(
                    MemoryHit(
                        text=getattr(r, "text", "") or "",
                        memory_type=str(getattr(r, "type", None)) if getattr(r, "type", None) else None,
                        memory_id=getattr(r, "id", None) or getattr(r, "memory_id", None),
                        chunk_id=getattr(r, "chunk_id", None),
                        raw=r.model_dump() if hasattr(r, "model_dump") else {"text": getattr(r, "text", "")},
                    )
                )
            return RecallResult(query=query, results=hits, raw=response)

        return self._call_isolated(_do)

    def reflect(
        self,
        query: str,
        *,
        context: Optional[str] = None,
        budget: str = "mid",
    ) -> ReflectResult:
        def _do() -> ReflectResult:
            client = self.get_client()
            kwargs: dict[str, Any] = {
                "bank_id": self.bank_id,
                "query": query,
                "budget": budget,
            }
            if context:
                kwargs["context"] = context
            response = client.reflect(**kwargs)
            text = getattr(response, "text", None) or str(response)
            return ReflectResult(query=query, text=text, raw=response)

        return self._call_isolated(_do)

    def list_memories(self, *, limit: int = 50, offset: int = 0, search_query: Optional[str] = None) -> Any:
        client = self.get_client()
        kwargs: dict[str, Any] = {
            "bank_id": self.bank_id,
            "limit": limit,
            "offset": offset,
        }
        if search_query:
            kwargs["search_query"] = search_query
        return client.list_memories(**kwargs)


_hindsight_singleton: Optional[HindsightService] = None


def get_hindsight_service() -> HindsightService:
    global _hindsight_singleton
    if _hindsight_singleton is None:
        _hindsight_singleton = HindsightService()
    return _hindsight_singleton
