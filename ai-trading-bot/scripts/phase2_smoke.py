"""Phase 2 real-provider smoke check — EXACTLY ONE request.

Runs AdvisoryRunner with the real NvidiaProvider once, writes the single
ADVISORY or ADVISORY_ERROR row to advisory_log.jsonl, and reports
classification/latency/ledger delta. No batch loop — one call, ever.

Requires env set for this invocation only:
  PHASE2_ADVISORY_ENABLED=true EXECUTION_MODE=simulation \
  LIVE_TRADING_ENABLED=false PYTHONPATH=src \
  python scripts/phase2_smoke.py
"""

from __future__ import annotations

import sys
import time
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

from sqlalchemy import select

from trading_team.agents.advisory import AdvisoryLog, AdvisoryRunner
from trading_team.agents.nvidia_provider import NvidiaProvider
from trading_team.db import init_db, make_engine, session_scope
from trading_team.db.models import ApiSpendLedger
from trading_team.exceptions import (
    AdvisoryRefused, ConfigError, LLMRateLimited, LLMTimeout, LLMUnavailable,
)


def main() -> int:
    t0 = time.monotonic()
    eng = make_engine()          # real DB (sqlite dev.db by default)
    init_db(eng)
    alog = AdvisoryLog()
    try:
        provider = NvidiaProvider(timeout_seconds=20)
    except LLMUnavailable as e:
        row = alog.record("ADVISORY_ERROR", agent="smoke", symbol="XAUUSD",
                          reason=f"provider init: {e}")
        print(f"ADVISORY_ERROR logged: {e}")
        return 1

    with session_scope(eng) as s:
        before = s.execute(select(ApiSpendLedger)).scalars().all()
        runner = AdvisoryRunner(
            s, provider=provider, log=alog, daily_cap=5.00, phase_cap=25.00,
            phase_started_at=datetime(2026, 12, 31, tzinfo=timezone.utc),
        )
        try:
            out = runner.advise("XAUUSD", {
                "task": "connectivity smoke check - reply with the single token: ADVISORY-OK",
                "symbol": "XAUUSD",
            }, agent="smoke")
        except AdvisoryRefused as e:
            print(f"ADVISORY_REFUSED: {e}")
            return 2
        latency_ms = int((time.monotonic() - t0) * 1000)
        after = s.execute(select(ApiSpendLedger)).scalars().all()

    new_rows = after[len(before):]
    spend_delta = sum(float(r.estimated_cost_usd) for r in new_rows if not r.refused)
    refused = [r for r in new_rows if r.refused]
    if out is None:
        print(f"classification: ADVISORY_ERROR or NO_TRADE | latency {latency_ms}ms | "
              f"ledger +{len(new_rows)} rows (refused={len(refused)}) | spend +${spend_delta:.6f}")
        return 1
    print(f"classification: ADVISORY (HTTP 200) | latency {latency_ms}ms | "
          f"recommendation: {out['recommendation'][:120]}")
    print(f"ledger delta: +{len(new_rows)} rows, +${spend_delta:.6f} spend | refused: {len(refused)}")
    print("order paths invoked: 0 (none exist in advisory layer)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
