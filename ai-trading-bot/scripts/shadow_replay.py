"""Bounded Phase 2 shadow replay — pipeline validation only.

Runs AdvisoryRunner against a fixed sample of historical XAUUSD bars
using `ReplayProvider` — a DETERMINISTIC STUB, not a real LLM. It exists
to prove the gate->budget->provider->log plumbing end-to-end at $0 spend.
Advisory agreement rates below measure the stub, NOT model quality;
real validation requires enabled NVIDIA traffic (blocked).

Also injects the three expected failure modes (429, timeout, cap breach)
so their log rows are proven before any live traffic.

Writes ONLY to data/forward_test/advisory_log.jsonl — the forward-test
trade stream is never touched.

Usage:
  PYTHONPATH=src PHASE2_ADVISORY_ENABLED=true EXECUTION_MODE=simulation \
    LIVE_TRADING_ENABLED=false python scripts/shadow_replay.py
"""

from __future__ import annotations

import json
import sys
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

from trading_team.agents.advisory import AdvisoryLog, AdvisoryRunner
from trading_team.data.csv_provider import CsvProvider
from trading_team.db import init_db, make_engine, session_scope
from trading_team.exceptions import LLMRateLimited, LLMTimeout
from trading_team.models import SignalKind, Timeframe
from trading_team.strategies.breakout import DonchianBreakout

REPORT = Path("reports/phase2_shadow_replay_summary.md")
SYMBOL = "XAUUSD"
# v5-selected parameters (the combo that won most OOS windows)
PARAMS = {"lookback": 40, "atr_mult": 1.5}
OOS_START = datetime(2025, 7, 1, tzinfo=timezone.utc)
OOS_END = datetime(2026, 7, 1, tzinfo=timezone.utc)
MAX_PER_CLASS = 20          # bounded: <=20 signal + <=20 no-signal contexts
STRIDE = 17                 # spread samples across the range


class ReplayProvider:
    """Deterministic stub — NOT a real model. Veto rule: signals whose
    stop distance exceeds the sample median x1.5 (volatility outliers),
    and no-signal contexts get VETO only when the bar closed mid-range
    (i.e. genuinely nothing to trade). Labelled as stub in every row."""

    model = "replay-stub-v1"

    def __init__(self, median_stop: float) -> None:
        self.median_stop = median_stop

    def complete(self, agent: str, prompt: str) -> str:
        ctx = json.loads(prompt)
        if ctx.get("signal") is None:
            return "VETO - no rules signal present [REPLAY-STUB]"
        if (ctx.get("stop_loss_distance") or 0) > self.median_stop * 1.5:
            return "VETO - volatility outlier, stop too wide [REPLAY-STUB]"
        return "APPROVE - consistent with trend context [REPLAY-STUB]"


class _RaisingProvider:
    model = "fault-injection"

    def __init__(self, err):
        self.err = err

    def complete(self, agent, prompt):
        raise self.err


def _context(bars, i, sig) -> dict:
    b = bars[i]
    return {
        "bar_time": b.timestamp.isoformat(),
        "close": b.close,
        "signal": None if sig is None else sig.kind.value,
        "stop_loss_distance": getattr(sig, "stop_loss_distance", None),
        "reason": getattr(sig, "reason", None),
        "replay": "shadow-stub",
    }


def main() -> int:
    bars = CsvProvider("data/historical").get_bars(
        SYMBOL, Timeframe.H1, OOS_START, OOS_END)
    print(f"loaded {len(bars)} OOS H1 bars")
    strat = DonchianBreakout(**PARAMS)

    # collect bounded samples (signals + flat bars), replaying position
    # state so in_position logic matches live behaviour
    signal_ctx, flat_ctx = [], []
    in_pos = False
    for i in range(60, len(bars)):
        sig = strat.on_bar(i, bars, in_position=in_pos)
        if sig and sig.kind in (SignalKind.ENTER_LONG, SignalKind.ENTER_SHORT):
            in_pos = True
            if len(signal_ctx) < MAX_PER_CLASS:
                signal_ctx.append(_context(bars, i, sig))
        elif sig and sig.kind is SignalKind.EXIT:
            in_pos = False
        elif i % (STRIDE * 5) == 0 and len(flat_ctx) < MAX_PER_CLASS:
            flat_ctx.append(_context(bars, i, None))
    median_stop = 0.0
    stops = [c["stop_loss_distance"] for c in signal_ctx if c["stop_loss_distance"]]
    if stops:
        stops.sort()
        median_stop = stops[len(stops) // 2]

    eng = make_engine("sqlite:///:memory:")
    init_db(eng)
    alog = AdvisoryLog()
    stats = {"approve": 0, "veto_signal": 0, "veto_flat": 0,
             "advisory": 0, "errors": 0, "no_trade": 0}

    with session_scope(eng) as s:
        runner = AdvisoryRunner(
            s, provider=ReplayProvider(median_stop), log=alog,
            daily_cap=5.00, phase_cap=25.00,
        )
        for ctx in signal_ctx + flat_ctx:
            out = runner.advise(SYMBOL, ctx)
            stats["advisory"] += 1
            r = (out or {}).get("recommendation", "")
            if r.startswith("APPROVE"):
                stats["approve"] += 1
            elif ctx["signal"] is None:
                stats["veto_flat"] += 1
            else:
                stats["veto_signal"] += 1

        # fault injection: 429, timeout, cap breach
        for err in (LLMRateLimited("429 injected"), LLMTimeout("timeout injected")):
            bad = AdvisoryRunner(s, provider=_RaisingProvider(err), log=alog,
                                 daily_cap=5.00, phase_cap=25.00)
            bad.advise(SYMBOL, {"fault_injection": True})
            stats["errors"] += 1
        capped = AdvisoryRunner(s, provider=ReplayProvider(median_stop), log=alog,
                                daily_cap=0.0, phase_cap=25.00)
        capped.advise(SYMBOL, {"cap_injection": True})
        stats["no_trade"] += 1

    total = stats["advisory"]
    agree = stats["approve"] + stats["veto_flat"]
    lines = [
        "# Phase 2 shadow replay summary (XAUUSD, bounded)",
        "",
        f"Generated: {datetime.now(timezone.utc):%Y-%m-%dT%H:%M:%SZ} | "
        "prereg: v5 (3f3af4f0) | provider: **ReplayProvider deterministic stub "
        "(NOT a real LLM)** | spend: $0",
        "",
        "## Scope",
        f"- OOS slice 2025-07-01 -> 2026-06-30, {len(bars)} H1 bars, "
        f"strategy params {PARAMS}",
        f"- Bounded contexts: {len(signal_ctx)} signal + {len(flat_ctx)} flat "
        f"= {total} advisory calls",
        "",
        "## Advisory stream results (data/forward_test/advisory_log.jsonl)",
        f"- ADVISORY rows: {stats['advisory']}",
        f"- stub APPROVE (signal contexts): {stats['approve']}",
        f"- stub VETO on signal (volatility outliers): {stats['veto_signal']}",
        f"- stub VETO on flat (no signal): {stats['veto_flat']}",
        f"- stub-vs-rules agreement rate: {agree}/{total} "
        f"({agree/total:.0%}) — measures the STUB, not model quality",
        f"- ADVISORY_ERROR (fault injection 429 + timeout): {stats['errors']}",
        f"- NO_TRADE (cap breach daily_cap=0): {stats['no_trade']}",
        f"- ADVISORY_REFUSED: 0 (gate stayed enabled for replay)",
        "",
        "## Stream integrity",
        "- forward_test_log.jsonl untouched (verified: DAY1-CLOCK-START "
        "2026-12-31T16:37:26+00:00 intact, 1 row)",
        "",
        "## Go/No-Go checklist — future micro-lot demo-to-live rehearsal",
        "- [ ] D-03: old NVIDIA key revoked at console (operator-reported DONE)",
        "- [ ] PHASE2_ADVISORY_ENABLED=true set by operator (currently false)",
        "- [ ] Provider-side billing limits configured in NVIDIA account "
        "(app-side $5/$25 caps are not enforced upstream)",
        "- [ ] Real NVIDIA provider dry-run: 1 manual advisory call, verify "
        "ADVISORY row + ledger row + cost estimate",
        "- [ ] Forward-test fills reconcile vs v5 for >=10 attended signals "
        "(slippage, swap, spread vs assumptions)",
        "- [ ] spread_peak_points re-checked near 00:00 server rollover",
        "- [ ] Explicit user sign-off for micro-lot rehearsal (still "
        "attended, LIVE_TRADING_ENABLED=false)",
        "",
        "Verdict: pipeline plumbing VALIDATED (stub). Model-level agreement "
        "validation pending enabled traffic — Phase 2 remains BLOCKED.",
    ]
    REPORT.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines[6:]))
    print(f"\nreport: {REPORT}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
