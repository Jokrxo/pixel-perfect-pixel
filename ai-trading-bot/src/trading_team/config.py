"""Environment and secrets loading.

Secrets come from .env (gitignored) or the process environment. Nothing
secret is ever logged or written to reports. The LLM block is configured
now but unused until Phase 2 — Phase 0 is rules-only by spec.
"""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

_REPO_ROOT = Path(__file__).resolve().parents[2]
load_dotenv(_REPO_ROOT / ".env")


@dataclass(frozen=True)
class Settings:
    app_env: str
    llm_provider: str
    llm_base_url: str
    llm_model: str
    llm_api_key: str | None       # None => LLM layer disabled (fail-closed)
    llm_timeout_seconds: int
    database_url: str | None
    api_daily_cap_usd: float | None
    api_phase_cap_usd: float | None
    phase2_advisory_enabled: bool
    phase2_execution_override: bool

    @property
    def llm_enabled(self) -> bool:
        return bool(self.llm_api_key)


def get_settings() -> Settings:
    def _f(name: str) -> float | None:
        v = os.environ.get(name, "").strip()
        return float(v) if v else None

    return Settings(
        app_env=os.environ.get("APP_ENV", "development"),
        llm_provider=os.environ.get("LLM_PROVIDER", "nvidia"),
        llm_base_url=os.environ.get("LLM_BASE_URL", "https://integrate.api.nvidia.com/v1"),
        llm_model=os.environ.get("LLM_MODEL", "meta/llama-3.3-70b-instruct"),
        llm_api_key=os.environ.get("LLM_API_KEY") or None,
        llm_timeout_seconds=int(os.environ.get("LLM_TIMEOUT_SECONDS", "30")),
        database_url=os.environ.get("DATABASE_URL") or None,
        api_daily_cap_usd=_f("API_DAILY_CAP_USD"),
        api_phase_cap_usd=_f("API_PHASE_CAP_USD"),
        phase2_advisory_enabled=os.environ.get("PHASE2_ADVISORY_ENABLED", "false").lower() == "true",
        phase2_execution_override=os.environ.get("PHASE2_EXECUTION_OVERRIDE", "false").lower() == "true",
    )
