from functools import lru_cache
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    synapse_env: str = "development"
    synapse_secret_key: str = "dev-secret-change-me"
    synapse_database_url: str = "sqlite:///./synapse.db"
    synapse_cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    synapse_access_token_expire_minutes: int = 1440

    groq_api_key: str = ""
    groq_model: str = "openai/gpt-oss-20b"
    groq_base_url: str = "https://api.groq.com/openai/v1"

    hindsight_base_url: str = "https://api.hindsight.ai"
    hindsight_api_key: str = ""
    hindsight_bank_id: str = "nexora-org-memory"
    hindsight_bank_name: str = "Nexora Organizational Memory"
    hindsight_timeout_seconds: float = 120.0
    hindsight_auto_create_bank: bool = True
    hindsight_seed_on_startup: bool = True

    # Agentic runtime
    synapse_agent_max_rounds: int = 8
    synapse_agent_max_tool_calls: int = 16
    synapse_webhook_secret: str = "dev-webhook-secret-change-me"
    synapse_webhook_require_auth: bool = True

    @property
    def cors_origins(self) -> List[str]:
        return [o.strip() for o in self.synapse_cors_origins.split(",") if o.strip()]

    @property
    def database_url(self) -> str:
        """Normalize provider URLs for SQLAlchemy + psycopg (Neon/Render SSL)."""
        url = self.synapse_database_url.strip()
        if url.startswith("postgres://"):
            url = "postgresql+psycopg://" + url[len("postgres://") :]
        elif url.startswith("postgresql://") and "+psycopg" not in url:
            url = "postgresql+psycopg://" + url[len("postgresql://") :]
        # Cloud Postgres (e.g. Neon) requires TLS; leave local/sqlite unchanged
        if (
            url.startswith("postgresql+psycopg://")
            and "sslmode=" not in url
            and "localhost" not in url
            and "127.0.0.1" not in url
        ):
            url = f"{url}{'&' if '?' in url else '?'}sslmode=require"
        return url

    @property
    def groq_configured(self) -> bool:
        return bool(self.groq_api_key.strip())

    @property
    def hindsight_configured(self) -> bool:
        # Local server needs base URL; cloud needs base URL + API key
        base = self.hindsight_base_url.strip()
        if not base:
            return False
        if "api.hindsight.ai" in base:
            return bool(self.hindsight_api_key.strip())
        return True


@lru_cache
def get_settings() -> Settings:
    return Settings()
