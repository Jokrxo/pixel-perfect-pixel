"""Market-data provider abstraction.

Market-data acquisition is separate from broker execution (spec §5).
Phase 0 uses synthetic data (deterministic tests) and authorised
historical CSV exports only — no scraping, no paid feed without approval.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Protocol

from ..models import Bar, Timeframe


class MarketDataProvider(Protocol):
    """Provider-neutral interface for historical bars.

    Implementations must return bars sorted ascending by timestamp with
    UTC-aware timestamps. The provider documents its source; the source's
    permitted use is recorded in the pre-registration document.
    """

    source_name: str

    def get_bars(
        self,
        symbol: str,
        timeframe: Timeframe,
        start: datetime,
        end: datetime,
    ) -> list[Bar]: ...


@dataclass(frozen=True)
class DataIssue:
    kind: str  # "duplicate_timestamp" | "out_of_order" | "gap" | "invalid_bar"
    detail: str
    timestamp: datetime | None = None


def validate_bars(bars: list[Bar], timeframe: Timeframe) -> tuple[list[Bar], list[DataIssue]]:
    """Clean and check a bar series.

    - Drops exact-duplicate timestamps (keeps first).
    - Sorts ascending; records out-of-order deliveries as issues.
    - Flags gaps larger than the timeframe interval (weekend/holiday gaps
      are expected on real data — flagged, not fatal).
    Returns (cleaned_bars, issues). Raises on structurally invalid bars
    (Bar's own validation already rejects bad OHLC).
    """
    issues: list[DataIssue] = []
    seen: set[datetime] = set()
    deduped: list[Bar] = []
    for b in bars:
        if b.timestamp in seen:
            issues.append(DataIssue("duplicate_timestamp", f"{b.symbol} {b.timestamp}", b.timestamp))
            continue
        seen.add(b.timestamp)
        deduped.append(b)

    sorted_bars = sorted(deduped, key=lambda b: b.timestamp)
    if [b.timestamp for b in sorted_bars] != [b.timestamp for b in deduped]:
        issues.append(DataIssue("out_of_order", "input was not sorted; sorted now"))

    interval = timeframe.delta
    for prev, cur in zip(sorted_bars, sorted_bars[1:]):
        gap = cur.timestamp - prev.timestamp
        if gap > interval * 2:
            issues.append(
                DataIssue(
                    "gap",
                    f"{cur.symbol} {prev.timestamp} -> {cur.timestamp} ({gap})",
                    cur.timestamp,
                )
            )
    return sorted_bars, issues
