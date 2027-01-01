"""Bounded Phase 2 real-provider shadow cycle (~30-min wall-clock cap).

Max MAX_CALLS real NVIDIA advisory calls on recent XAUUSD contexts
(strategy tail replay, v5 params). Aborts on FIRST provider error
(429/timeout/other) or budget refusal. Advisory-only; no order paths.

  PYTHONPATH=src EXECUTION_MODE=simulation LIVE_TRADING_ENABLED=false \
    python scripts/shadow_cycle.py
"""
from __future__ import annotations

import sys, time
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

from sqlalchemy import select
from trading_team.agents.advisory import AdvisoryLog, AdvisoryRunner
from trading_team.agents.nvidia_provider import NvidiaProvider
from trading_team.data.csv_provider import CsvProvider
from trading_team.db import init_db, make_engine, session_scope
from trading_team.db.models import ApiSpendLedger
from trading_team.exceptions import AdvisoryRefused, BudgetExceeded
from trading_team.models import SignalKind, Timeframe
from trading_team.strategies.breakout import DonchianBreakout

MAX_CALLS = 8
WALL_CAP_SEC = 30 * 60
SYMBOL = "XAUUSD"
PARAMS = {"lookback": 40, "atr_mult": 1.5}
REPORT = Path("reports/phase2_shadow_cycle.md")


def build_contexts(bars, max_n):
    strat = DonchianBreakout(**PARAMS)
    out, in_pos = [], False
    i = max(60, len(bars) - 400)          # recent tail only
    for j in range(i, len(bars)):
        if len(out) >= max_n:
            break
        sig = strat.on_bar(j, bars, in_position=in_pos)
        b = bars[j]
        if sig and sig.kind in (SignalKind.ENTER_LONG, SignalKind.ENTER_SHORT):
            in_pos = True
            out.append({"bar_time": b.timestamp.isoformat(), "close": b.close,
                        "signal": sig.kind.value,
                        "stop_loss_distance": sig.stop_loss_distance,
                        "reason": sig.reason,
                        "task": "reply APPROVE or VETO with one-line rationale"})
        elif sig and sig.kind is SignalKind.EXIT:
            in_pos = False
        elif j % 40 == 0 and len(out) < max_n:
            out.append({"bar_time": b.timestamp.isoformat(), "close": b.close,
                        "signal": None,
                        "task": "reply APPROVE or VETO with one-line rationale"})
    return out


def main() -> int:
    t0 = time.monotonic()
    bars = CsvProvider("data/historical").get_bars(
        SYMBOL, Timeframe.H1,
        datetime(2025, 7, 1, tzinfo=timezone.utc),
        datetime(2026, 7, 1, tzinfo=timezone.utc))
    ctxs = build_contexts(bars, MAX_CALLS)
    print(f"{len(bars)} OOS bars | {len(ctxs)} contexts (cap {MAX_CALLS})")

    eng = make_engine(); init_db(eng)
    alog = AdvisoryLog()
    provider = NvidiaProvider(timeout_seconds=25)
    results, aborted = [], None
    with session_scope(eng) as s:
        before = s.execute(select(ApiSpendLedger)).scalars().all()
        runner = AdvisoryRunner(s, provider=provider, log=alog,
                                daily_cap=5.00, phase_cap=25.00)
        for ctx in ctxs:
            if time.monotonic() - t0 > WALL_CAP_SEC:
                aborted = "wall-clock cap"
                break
            t1 = time.monotonic()
            try:
                out = runner.advise(SYMBOL, ctx)
            except AdvisoryRefused as e:
                aborted = f"refused: {e}"
                break
            lat = time.monotonic() - t1
            if out is None:
                aborted = "provider error / cap breach (aborted per policy)"
                break
            results.append({"rec": out["recommendation"], "lat_s": round(lat, 1),
                            "signal": ctx["signal"]})
        after = s.execute(select(ApiSpendLedger)).scalars().all()

    new = after[len(before):]
    spend = sum(float(r.estimated_cost_usd) for r in new if not r.refused)
    ok = [r for r in results if r["rec"].upper().startswith("APPROVE")]
    veto = [r for r in results if r["rec"].upper().startswith("VETO")]
    avg_lat = sum(r["lat_s"] for r in results) / len(results) if results else 0
    lines = [
        "# Phase 2 real-provider shadow cycle (bounded)",
        "",
        f"Generated: {datetime.now(timezone.utc):%Y-%m-%dT%H:%M:%SZ} | "
        f"model: {provider.model} | SHADOW ADVISORY ONLY - not live alpha",
        "",
        f"- contexts sent: {len(results)} / {len(ctxs)} (cap {MAX_CALLS})",
        f"- aborted: {aborted or 'no'}",
        f"- APPROVE: {len(ok)} | VETO: {len(veto)} | other: {len(results)-len(ok)-len(veto)}",
        f"- avg latency: {avg_lat:.1f}s",
        f"- ledger: +{len(new)} rows, +${spend:.6f} spend this cycle",
        "",
        "## Per-call",
    ]
    for r in results:
        lines.append(f"- signal={r['signal']} -> {r['rec'][:100]} ({r['lat_s']}s)")
    REPORT.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines[3:]))
    print(f"report: {REPORT}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
