"""Authorised historical CSV provider.

Loads user-supplied exports. Expected file layout:
    <data_dir>/<SYMBOL>_<TIMEFRAME>.csv        e.g. EURUSD_H4.csv
    columns: timestamp,open,high,low,close[,volume]
Timestamps must be UTC (ISO-8601; naive timestamps are assumed UTC and
flagged in issues via validate_bars output).

Use of any file requires the source and licence to be declared in the
locked Phase 0 pre-registration (section 3).
"""

from __future__ import annotations

import csv
from datetime import datetime, timezone
from pathlib import Path

from ..models import Bar, Timeframe


class CsvProvider:
    def __init__(self, data_dir: str | Path) -> None:
        self.data_dir = Path(data_dir)
        self.source_name = f"csv:{self.data_dir}"

    def get_bars(
        self,
        symbol: str,
        timeframe: Timeframe,
        start: datetime,
        end: datetime,
    ) -> list[Bar]:
        path = self.data_dir / f"{symbol}_{timeframe.value}.csv"
        if not path.exists():
            raise FileNotFoundError(
                f"No data file {path}. Supply authorised historical CSV exports "
                "and declare the source in the pre-registration document."
            )
        bars: list[Bar] = []
        with path.open(newline="", encoding="utf-8") as f:
            for row in csv.DictReader(f):
                ts = _parse_ts(row["timestamp"])
                if ts < start or ts >= end:
                    continue
                bars.append(
                    Bar(
                        symbol=symbol,
                        timeframe=timeframe,
                        timestamp=ts,
                        open=float(row["open"]),
                        high=float(row["high"]),
                        low=float(row["low"]),
                        close=float(row["close"]),
                        volume=float(row.get("volume") or 0.0),
                    )
                )
        return bars


def _parse_ts(raw: str) -> datetime:
    ts = datetime.fromisoformat(raw.strip().replace("Z", "+00:00"))
    if ts.tzinfo is None:
        ts = ts.replace(tzinfo=timezone.utc)
    return ts.astimezone(timezone.utc)
