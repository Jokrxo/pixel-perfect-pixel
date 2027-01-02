"""BASELINE strategy — Bollinger mean reversion.

Exists purely to exercise the Phase 0 harness while no user strategy
hypothesis is registered. Labelled BASELINE in every report; carries no
claim of edge.

Rules:
- Entry: close below lower Bollinger band (long) or above upper (short).
- Stop: atr_mult * ATR(atr_period) from fill.
- Exit: close back through the mid-band (SMA), or time stop.
"""

from __future__ import annotations

from ..models import Bar, Signal, SignalKind
from . import indicators as ind


class BollingerMeanReversion:
    name = "baseline_bollinger_mean_reversion"

    DEFAULTS = {
        "bb_period": 20,
        "bb_std": 2.0,
        "atr_period": 14,
        "atr_mult": 1.5,
        "max_holding_bars": 30,
        "allow_short": True,
    }

    def __init__(self, **overrides) -> None:
        self.params = {**self.DEFAULTS, **overrides}
        self._entry_bar: int | None = None

    def on_bar(self, i: int, bars: list[Bar], in_position: bool) -> Signal | None:
        p = self.params
        bar = bars[i]
        closes = [b.close for b in bars[: i + 1]]

        mid = ind.sma(closes, p["bb_period"])
        sd = ind.rolling_std(closes, p["bb_period"])
        if mid is None or sd is None:
            return None
        upper = mid + p["bb_std"] * sd
        lower = mid - p["bb_std"] * sd

        if in_position:
            if self._entry_bar is not None and i - self._entry_bar >= p["max_holding_bars"]:
                return Signal(SignalKind.EXIT, reason="time stop: max holding bars reached")
            return None  # mean-reversion exit is the take_profit at the mid-band

        atr_val = ind.atr(bars, p["atr_period"])
        if atr_val is None:
            return None
        stop_dist = p["atr_mult"] * atr_val

        if bar.close < lower:
            self._entry_bar = i
            return Signal(
                SignalKind.ENTER_LONG,
                reason=f"close {bar.close} < lower band {lower:.5f}",
                stop_loss_distance=stop_dist,
                take_profit_price=mid,
            )
        if p["allow_short"] and bar.close > upper:
            self._entry_bar = i
            return Signal(
                SignalKind.ENTER_SHORT,
                reason=f"close {bar.close} > upper band {upper:.5f}",
                stop_loss_distance=stop_dist,
                take_profit_price=mid,
            )
        return None
