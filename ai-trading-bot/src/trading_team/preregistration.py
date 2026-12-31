"""Phase 0 pre-registration — the acceptance contract.

The evaluation run is gated on a LOCKED pre-registration document
(JSON). Every field the template requires must be present and non-blank;
anything missing fails closed — the runner refuses to evaluate.

The user fills config/phase0_preregistration.template.json, locks it
(status=LOCKED, date + version hash), and points the runner at it.
"""

from __future__ import annotations

import json
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any


class PreRegistrationError(Exception):
    def __init__(self, missing: list[str], status: str) -> None:
        self.missing = missing
        self.status = status
        super().__init__(
            f"Pre-registration is not usable: status={status!r}, "
            f"missing/blank fields: {', '.join(missing) or 'none'}"
        )


REQUIRED_FIELDS = [
    # (dotted path, human label)
    ("identification.status", "Document status (must be LOCKED)"),
    ("identification.date_completed_utc", "Date completed (UTC)"),
    ("identification.completed_by", "Completed by"),
    ("identification.version_hash", "Version hash / checksum at lock"),
    ("strategy.hypothesis", "2.1 Market behaviour exploited"),
    ("strategy.edge_persistence", "2.2 Why the edge persists"),
    ("strategy.instruments", "2.3 Instruments"),
    ("strategy.timeframe", "2.4 Decision timeframe"),
    ("strategy.entry_rule", "2.5 Entry rule"),
    ("strategy.exit_rule", "2.6 Exit rule"),
    ("strategy.stop_loss_rule", "2.7 Stop-loss rule"),
    ("strategy.strategy_key", "Strategy implementation key (registry name)"),
    ("data.source", "3.1 Data source and provider"),
    ("data.permission_confirmed", "3.2 Permission to use the data"),
    ("data.in_sample_range", "3.3 In-sample date range"),
    ("data.out_of_sample_range", "3.4 Out-of-sample date range"),
    ("costs", "4.x Cost model (per-instrument spread/commission/slippage/swap)"),
    ("search_space.parameters", "5.1 Parameters and ranges"),
    ("thresholds.min_expectancy_r", "6.1 Minimum expectancy per trade (R)"),
    ("thresholds.min_profit_factor", "6.2 Minimum profit factor"),
    ("thresholds.max_drawdown_pct", "6.3 Maximum drawdown (%)"),
    ("thresholds.min_oos_trades", "6.4 Minimum OOS trade count"),
    ("thresholds.min_oos_windows_profitable_pct", "6.6 Min share of profitable OOS windows"),
    ("walkforward.in_sample_days", "6.5 IS window (days)"),
    ("walkforward.oos_days", "6.5 OOS window (days)"),
    ("walkforward.step_days", "6.5 Step (days)"),
    ("signoff.name", "7.1 Signature / name"),
    ("signoff.date_locked_utc", "7.2 Date locked (UTC)"),
]


def _dig(doc: dict, dotted: str) -> Any:
    cur: Any = doc
    for part in dotted.split("."):
        if not isinstance(cur, dict) or part not in cur:
            return None
        cur = cur[part]
    return cur


def _blank(v: Any) -> bool:
    return v is None or (isinstance(v, str) and not v.strip()) or v == [] or v == {}


@dataclass
class PreRegistration:
    """Validated locked document. Access fields via .doc['section']['x']."""

    doc: dict
    path: Path
    raw_hash: str


def load(path: str | Path) -> PreRegistration:
    """Load and validate. Fails closed on any missing/blank field or if
    the document is not LOCKED."""
    p = Path(path)
    doc = json.loads(p.read_text(encoding="utf-8"))

    missing = [label for dotted, label in REQUIRED_FIELDS if _blank(_dig(doc, dotted))]

    import hashlib

    raw_hash = hashlib.sha256(p.read_bytes()).hexdigest()[:16]

    status = str(_dig(doc, "identification.status") or "")
    if status.upper() != "LOCKED":
        missing.insert(0, "identification.status must be 'LOCKED' before any run")
        raise PreRegistrationError(missing, status or "MISSING")
    if missing:
        raise PreRegistrationError(missing, status)

    return PreRegistration(doc=doc, path=p, raw_hash=raw_hash)
