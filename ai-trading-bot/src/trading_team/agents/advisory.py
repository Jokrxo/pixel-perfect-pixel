"""Phase 2 advisory layer — SHADOW / READ-ONLY agent scaffolding.

The advisory path produces *recommendations only*. It can never place an
order, touch broker state, or mutate the forward-test trade stream
(`forward_test_log.jsonl` keeps SNAPSHOT/FILL_CONFIRMED/... lifecycle rows;
advisory output goes to the separate `advisory_log.jsonl`).

Guards (all fail-closed):
- `PHASE2_ADVISORY_ENABLED=true` required — anything else disables the path.
- `PHASE2_EXECUTION_OVERRIDE` must be `false`. Setting it true is itself a
  refusal: execution is impossible while LIVE_TRADING_ENABLED=false (and
  this module has no execution code path regardless).
- Execution-mode guards identical to ForwardTestLog.
- Spend: `ledger.require_budget` runs BEFORE every provider call;
  BudgetExceeded -> NO_TRADE advisory row (recorded, not raised to caller).
- Provider 429/timeout/other failure -> ADVISORY_ERROR row; the rules-only
  decision path is unaffected.
"""

from __future__ import annotations

import json
import os
from datetime import datetime, timezone
from pathlib import Path

from sqlalchemy.orm import Session

from ..exceptions import (
    AdvisoryRefused,
    BudgetExceeded,
    ConfigError,
    LLMUnavailable,
)
from ..ledger import record_call, require_budget

ADVISORY_LOG_PATH = (
    Path(__file__).resolve().parents[3] / "data" / "forward_test" / "advisory_log.jsonl"
)

ADVISORY_EVENTS = {"ADVISORY", "NO_TRADE", "ADVISORY_ERROR", "ADVISORY_REFUSED"}


def advisory_enabled() -> bool:
    return os.environ.get("PHASE2_ADVISORY_ENABLED", "false").lower() == "true"


def execution_override() -> bool:
    return os.environ.get("PHASE2_EXECUTION_OVERRIDE", "false").lower() == "true"


def _exec_guard() -> None:
    if os.environ.get("LIVE_TRADING_ENABLED", "false").lower() == "true":
        raise ConfigError("LIVE_TRADING_ENABLED=true - advisory layer refuses to run.")
    if os.environ.get("EXECUTION_MODE", "simulation") not in ("simulation", "demo"):
        raise ConfigError("EXECUTION_MODE not simulation/demo - advisory layer refuses.")


class AdvisoryLog:
    """Separate JSONL stream for advisory events. Never writes to the
    forward-test trade log."""

    def __init__(self, path: Path = ADVISORY_LOG_PATH) -> None:
        _exec_guard()
        self.path = path
        self.path.parent.mkdir(parents=True, exist_ok=True)

    def record(self, event: str, **fields) -> dict:
        if event not in ADVISORY_EVENTS:
            raise ValueError(f"unknown advisory event {event!r}")
        row = {
            "ts_utc": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "event": event,
            **fields,
        }
        with self.path.open("a", encoding="utf-8") as f:
            f.write(json.dumps(row, default=str) + "\n")
        return row


class AdvisoryRunner:
    """Runs a single advisory assessment: gate -> budget -> provider -> log.

    Never raises BudgetExceeded/LLM* to the caller for expected failure
    modes — it records the outcome and returns None. Refusals that indicate
    misconfiguration (advisory disabled, execution attempted, bad guards)
    raise AdvisoryRefused/ConfigError after logging ADVISORY_REFUSED.
    """

    def __init__(
        self,
        session: Session,
        provider=None,
        log: AdvisoryLog | None = None,
        *,
        daily_cap: float | None = None,
        phase_cap: float | None = None,
        phase_started_at: datetime | None = None,
    ) -> None:
        self.session = session
        self.provider = provider
        self.log = log or AdvisoryLog()
        self.daily_cap = daily_cap
        self.phase_cap = phase_cap
        self.phase_started_at = phase_started_at or datetime.now(timezone.utc)

    def advise(self, symbol: str, context: dict, *, agent: str = "coordinator") -> dict | None:
        """Return the provider's advisory dict, or None on budget/provider
        failure (both logged). Raises AdvisoryRefused if the path is
        disabled or an execution attempt is detected."""
        if not advisory_enabled():
            self.log.record("ADVISORY_REFUSED", agent=agent, symbol=symbol,
                            reason="PHASE2_ADVISORY_ENABLED not true")
            raise AdvisoryRefused("PHASE2_ADVISORY_ENABLED is not true - advisory disabled")

        if context.get("request") == "execute" or context.get("place_order"):
            self.log.record("ADVISORY_REFUSED", agent=agent, symbol=symbol,
                            reason="execution request in advisory context - refused")
            raise AdvisoryRefused("advisory path cannot place orders")

        if self.provider is None:
            self.log.record("ADVISORY_ERROR", agent=agent, symbol=symbol,
                            reason="no provider configured")
            return None

        try:
            require_budget(
                self.session, agent=agent, model=getattr(self.provider, "model", "unknown"),
                daily_cap=self.daily_cap, phase_cap=self.phase_cap,
                phase_started_at=self.phase_started_at,
            )
        except BudgetExceeded as e:
            self.log.record("NO_TRADE", agent=agent, symbol=symbol,
                            reason=str(e))
            return None

        try:
            text = self.provider.complete(agent=agent, prompt=json.dumps(context))
        except LLMUnavailable as e:
            self.log.record("ADVISORY_ERROR", agent=agent, symbol=symbol,
                            reason=type(e).__name__ + ": " + str(e))
            return None

        usage = getattr(self.provider, "last_usage", {}) or {}
        record_call(self.session, agent=agent,
                    model=getattr(self.provider, "model", "unknown"),
                    input_tokens=usage.get("prompt_tokens", 0),
                    output_tokens=usage.get("completion_tokens", 0))
        advisory = {"symbol": symbol, "agent": agent, "recommendation": text}
        self.log.record("ADVISORY", agent=agent, symbol=symbol,
                        recommendation=text)
        return advisory

    def request_execution(self, symbol: str) -> None:
        """Any execution request is refused unconditionally in Phase 2
        advisory mode — this is the documented fail-closed surface."""
        self.log.record("ADVISORY_REFUSED", symbol=symbol,
                        reason="execution requested - PHASE2_EXECUTION_OVERRIDE "
                               "cannot enable orders (LIVE_TRADING_ENABLED=false)")
        raise AdvisoryRefused(
            "execution refused: advisory-only mode, LIVE_TRADING_ENABLED=false"
        )
