"""Deterministic synthetic market data.

Used ONLY for harness verification and unit tests — labelled SYNTHETIC
everywhere. It is not a substitute for authorised historical data and no
Phase 0 verdict may be issued on it.
"""

from __future__ import annotations

import math
import random
from datetime import datetime, timedelta

from ..models import Bar, Timeframe

# Per-symbol regime parameters: (start_price, daily_drift, daily_vol)
_DEFAULTS: dict[str, tuple[float, float, float]] = {
    "EURUSD": (1.0850, 0.00002, 0.0050),
    "GBPUSD": (1.2700, 0.00001, 0.0060),
    "XAUUSD": (2380.0, 0.00035, 0.0110),
    "US500": (5400.0, 0.00030, 0.0090),
}


class SyntheticProvider:
    """Seeded geometric random walk with intrabar OHLC construction.

    Deterministic for a given seed — same inputs always produce the same
    series, so tests and reports are reproducible.
    """

    source_name = "synthetic-seeded"

    def __init__(self, seed: int = 42) -> None:
        self.seed = seed

    def get_bars(
        self,
        symbol: str,
        timeframe: Timeframe,
        start: datetime,
        end: datetime,
    ) -> list[Bar]:
        start_price, daily_drift, daily_vol = _DEFAULTS.get(symbol, (100.0, 0.0, 0.01))
        steps_per_day = timedelta(days=1) / timeframe.delta
        step_drift = daily_drift / steps_per_day
        step_vol = daily_vol / math.sqrt(steps_per_day)

        rng = random.Random(f"{self.seed}:{symbol}:{timeframe.value}")
        bars: list[Bar] = []
        price = start_price
        t = start
        while t < end:
            o = price
            # 4 intra-bar steps give a plausible high/low path
            path = [o]
            for _ in range(4):
                shock = rng.gauss(step_drift, step_vol / 2)
                path.append(path[-1] * (1 + shock))
            h = max(path)
            l = min(path)
            c = path[-1]
            price = c
            bars.append(
                Bar(
                    symbol=symbol,
                    timeframe=timeframe,
                    timestamp=t,
                    open=round(o, 6),
                    high=round(h, 6),
                    low=round(l, 6),
                    close=round(c, 6),
                )
            )
            t += timeframe.delta
        return bars
