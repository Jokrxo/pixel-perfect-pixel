"""Desk settings — env-driven, fail-closed defaults.

No secrets are logged. Missing XAI_API_KEY simply leaves the ANALYST
agent disabled; FILTER still runs deterministically.
"""

from __future__ import annotations

import os
from dataclasses import dataclass

# Blueprint thresholds (Grok 6-agent guide, verbatim).
MIN_H1_VOLUME_USD = 50_000.0
MIN_LP_LOCKED_PCT = 95.0
MAX_TOP10_HOLDERS_PCT = 20.0
MIN_ANALYST_SCORE = 0.60
MAX_POSITION_PCT = 0.08          # 8% of current balance per trade, never more
HARD_STOP_PCT = -0.06          # -6% from entry
TRAIL_TRIGGER_PCT = 0.12       # trailing arms only after +12%
TRAIL_DISTANCE_PCT = -0.06     # exit at 6% below peak once trailing
PAPER_SLIPPAGE_PCT = 0.015     # ~1.5% simulated slippage + swap fees


@dataclass(frozen=True)
class DeskSettings:
    desk_enabled: bool
    paper_mode: bool
    live_enabled: bool
    xai_api_key: str | None      # None => ANALYST disabled (fail-closed)
    xai_base_url: str
    xai_model: str
    xai_timeout_seconds: int
    cycle_seconds: int
    max_candidates: int
    http_timeout_seconds: int


def get_desk_settings() -> DeskSettings:
    def _b(name: str, default: str) -> bool:
        return os.environ.get(name, default).strip().lower() == "true"

    return DeskSettings(
        desk_enabled=_b("SOLANA_DESK_ENABLED", "false"),
        paper_mode=_b("SOLANA_PAPER_MODE", "true"),
        live_enabled=_b("SOLANA_LIVE_ENABLED", "false"),
        xai_api_key=os.environ.get("XAI_API_KEY") or None,
        xai_base_url=os.environ.get("XAI_BASE_URL", "https://api.x.ai/v1"),
        xai_model=os.environ.get("XAI_MODEL", "grok-3"),
        xai_timeout_seconds=int(os.environ.get("XAI_TIMEOUT_SECONDS", "30")),
        cycle_seconds=int(os.environ.get("SOLANA_CYCLE_SECONDS", "60")),
        max_candidates=int(os.environ.get("SOLANA_MAX_CANDIDATES", "25")),
        http_timeout_seconds=int(os.environ.get("SOLANA_HTTP_TIMEOUT_SECONDS", "10")),
    )
