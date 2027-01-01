"""Forward-test logger — attended forward-test record of truth (Phase 6 prep).

Appends one JSONL row per lifecycle event to
`data/forward_test/forward_test_log.jsonl`. This is the baseline against
which ticket fills, slippage, realised costs, skips and drawdown are
compared to the locked preregistration's backtest expectations (v5 as of
Day-1 clock start).

GUARD: refuses to write unless EXECUTION_MODE is 'simulation' or 'demo'
AND LIVE_TRADING_ENABLED=false. There is no live path; this guard keeps
it that way.
"""

from __future__ import annotations

import json
import os
from datetime import datetime, timezone
from pathlib import Path

from ..exceptions import ConfigError

LOG_PATH = Path(__file__).resolve().parents[3] / "data" / "forward_test" / "forward_test_log.jsonl"

REQUIRED_FIELDS = {
    "event",          # SIGNAL | TICKET_ISSUED | FILL_CONFIRMED | TICKET_EXPIRED |
                      # TICKET_REJECTED | SKIPPED | POSITION_CLOSED | SNAPSHOT
    "ticket_id",
    "symbol",
}
OPTIONAL_FIELDS = {
    "side", "signal_id", "strategy", "planned_entry", "stop_loss", "take_profit",
    "volume_lots", "fill_price", "fill_time_utc", "broker_ref",
    "slippage_points", "commission_usd", "swap_usd", "realised_pnl",
    "observed_spread_points",
    "skip_reason",          # "position_overlap" | "below_min_lot" | "risk_rejected"
    "broker_stop_confirmed", # True required for FILL_CONFIRMED; False -> UNPROTECTED
    "equity", "balance", "drawdown_pct",
    "vs_prereg_expectancy_r", "vs_v4_expectancy_r", "note",  # vs_v4_* kept for back-compat
    "entered_by",           # human attribution — mandatory for confirmations
}


def _guard() -> None:
    if os.environ.get("LIVE_TRADING_ENABLED", "false").lower() == "true":
        raise ConfigError("LIVE_TRADING_ENABLED=true — forward-test logger refuses to run.")
    mode = os.environ.get("EXECUTION_MODE", "simulation")
    if mode not in ("simulation", "demo"):
        raise ConfigError(f"EXECUTION_MODE={mode} not permitted for forward-test logging.")


class ForwardTestLog:
    def __init__(self, path: Path = LOG_PATH) -> None:
        _guard()
        self.path = path
        self.path.parent.mkdir(parents=True, exist_ok=True)

    def record(self, **fields) -> dict:
        missing = REQUIRED_FIELDS - set(fields)
        if missing:
            raise ValueError(f"missing required fields: {sorted(missing)}")
        unknown = set(fields) - REQUIRED_FIELDS - OPTIONAL_FIELDS
        if unknown:
            raise ValueError(f"unknown fields (extend schema first): {sorted(unknown)}")
        if fields["event"] == "FILL_CONFIRMED":
            if not fields.get("entered_by"):
                raise ValueError("FILL_CONFIRMED requires human attribution 'entered_by'")
            if fields.get("broker_stop_confirmed") is not True:
                fields["note"] = (fields.get("note") or "") + " [UNPROTECTED POSITION]"
        row = {"ts_utc": datetime.now(timezone.utc).isoformat(timespec="seconds"), **fields}
        with self.path.open("a", encoding="utf-8") as f:
            f.write(json.dumps(row, default=str) + "\n")
        return row
