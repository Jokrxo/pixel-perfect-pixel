"""Decision orchestrator — Phase 1 skeleton.

decision_mode (v2.2 §7.3):
- RULES_ONLY: strategy rules → structured proposal. Zero LLM calls.
  This is the only working path until Phase 2.
- AGENTS_ENABLED: three-agent pipeline. Requires an LLMProvider, which
  is Phase 2 — currently raises LLMUnavailable: new proposals suspend,
  the failure is recorded, deterministic risk path is unaffected.

Latency is measured and recorded per cycle (§10: target <60s, a metric
not a promise).
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import datetime, timezone
from enum import Enum

from sqlalchemy.orm import Session

from ..data.provider import validate_bars
from ..db.events import system_event
from ..db.models import TradeProposal
from ..exceptions import LLMUnavailable
from ..logconf import get_logger
from ..models import Instrument, SignalKind, Timeframe
from .contracts import CoordinatorOutput, CycleDecision, ProposalSide

log = get_logger("orchestrator")


class DecisionMode(str, Enum):
    RULES_ONLY = "RULES_ONLY"
    AGENTS_ENABLED = "AGENTS_ENABLED"


class LLMProvider:
    """Phase 2 interface. Kept abstract so Grok/NVIDIA choice stays
    configuration, not code (deviation D-01)."""

    def complete(self, agent: str, prompt: str, schema: type) -> object:
        raise NotImplementedError


@dataclass
class CycleResult:
    cycle_id: str
    mode: DecisionMode
    proposal_id: str | None
    suspended: bool
    latency_ms: int


class DecisionOrchestrator:
    def __init__(
        self,
        session: Session,
        mode: DecisionMode = DecisionMode.RULES_ONLY,
        llm: LLMProvider | None = None,
    ) -> None:
        self.session = session
        self.mode = mode
        self.llm = llm

    def run_cycle(
        self,
        bars,
        instrument: Instrument,
        strategy,
        timeframe: Timeframe,
    ) -> CycleResult:
        """One decision cycle for one instrument on the latest closed bar."""
        cycle_id = uuid.uuid4().hex[:16]
        t0 = datetime.now(timezone.utc)
        system_event(
            self.session, "INFO", "cycle_start",
            f"decision cycle {cycle_id} {instrument.symbol} mode={self.mode.value}",
            cycle_id=cycle_id, mode=self.mode.value, symbol=instrument.symbol,
        )

        clean, issues = validate_bars(bars, timeframe)
        if issues:
            system_event(
                self.session, "WARN", "data_quality",
                f"{instrument.symbol}: {len(issues)} data issues",
                cycle_id=cycle_id, issues=[i.kind for i in issues],
            )

        if self.mode is DecisionMode.AGENTS_ENABLED:
            # Phase 2 implements the real three-agent call. Until then the
            # spec's failure rule applies: suspend new proposals, record it.
            err = LLMUnavailable("LLMProvider not implemented — Phase 2")
            system_event(
                self.session, "ERROR", "llm_unavailable",
                f"AGENTS_ENABLED suspended: {err}", cycle_id=cycle_id,
            )
            return self._finish(cycle_id, None, True, t0)

        proposal_id = self._rules_only_cycle(cycle_id, instrument, strategy, clean)
        return self._finish(cycle_id, proposal_id, False, t0)

    def _rules_only_cycle(self, cycle_id, instrument, strategy, bars) -> str | None:
        """Deterministic strategy → proposal record. No LLM, ever."""
        if not bars:
            return None
        sig = strategy.on_bar(len(bars) - 1, bars, in_position=False)
        if sig is None or sig.kind is SignalKind.EXIT:
            return None
        try:
            sig.validate()
        except ValueError as e:
            system_event(
                self.session, "WARN", "signal_rejected",
                f"signal rejected before proposal: {e}", cycle_id=cycle_id,
            )
            return None

        last = bars[-1].close
        sign = 1 if sig.kind is SignalKind.ENTER_LONG else -1
        if sig.stop_loss_distance is not None:
            sl = last - sign * sig.stop_loss_distance
        else:
            sl = sig.stop_loss_price
        tp = None
        if sig.take_profit_price is not None:
            tp = sig.take_profit_price
        elif sig.take_profit_distance is not None:
            tp = last + sign * sig.take_profit_distance

        row = TradeProposal(
            cycle_id=cycle_id,
            symbol=instrument.symbol,
            side="LONG" if sig.kind is SignalKind.ENTER_LONG else "SHORT",
            stop_loss=sl,
            take_profit=tp,
            rationale=f"{strategy.name}: {sig.reason}",
            decision_mode=self.mode.value,
            status="PENDING",
        )
        self.session.add(row)
        self.session.flush()
        system_event(
            self.session, "INFO", "proposal_created",
            f"proposal {row.id} {row.symbol} {row.side} SL={row.stop_loss}",
            cycle_id=cycle_id, proposal_id=row.id,
        )
        return row.id

    def _finish(self, cycle_id, proposal_id, suspended, t0) -> CycleResult:
        latency = int((datetime.now(timezone.utc) - t0).total_seconds() * 1000)
        system_event(
            self.session, "INFO", "cycle_end",
            f"cycle {cycle_id} done in {latency}ms",
            cycle_id=cycle_id, latency_ms=latency, proposal_id=proposal_id,
            suspended=suspended,
        )
        return CycleResult(
            cycle_id=cycle_id, mode=self.mode, proposal_id=proposal_id,
            suspended=suspended, latency_ms=latency,
        )
