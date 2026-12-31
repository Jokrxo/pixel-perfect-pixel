"""BASELINE strategy — Donchian breakout trend follower.

Exists purely to exercise the Phase 0 harness while no user strategy
hypothesis is registered. It is labelled BASELINE in every report and
carries no claim of edge.

Rules:
- Entry: close breaks the prior N-bar high (long) or low (short).
- Stop: atr_mult * ATR(atr_period) from fill (engine resolves distance).
- Target: rr_multiple * stop distance (optional; 0 = none).
- Exit: opposite-band touch OR max_holding_bars elapsed.
"""

from __future__ import annotations

from ..models import Bar, Signal, SignalKind
from . import indicators as ind


class DonchianBreakout:
    name = "baseline_donchian_breakout"

    DEFAULTS = {
        "lookback": 20,
        "atr_period": 14,
        "atr_mult": 2.0,
        "rr_multiple": 2.0,
        "max_holding_bars": 60,
        "allow_short": True,
    }

    def __init__(self, **overrides) -> None:
        self.params = {**self.DEFAULTS, **overrides}
        self._entry_bar: int | None = None
        self._entry_side: int = 0

    def on_bar(self, i: int, bars: list[Bar], in_position: bool) -> Signal | None:
        p = self.params
        bar = bars[i]

        if in_position:
            if self._entry_bar is not None and i - self._entry_bar >= p["max_holding_bars"]:
                return Signal(SignalKind.EXIT, reason="time stop: max holding bars reached")
            # trailing exit on opposite band touch
            if self._entry_side == 1:
                band = ind.lowest_low(bars, p["lookback"], exclude_last=False)
                if band is not None and bar.close <= band:
                    return Signal(SignalKind.EXIT, reason="opposite band touched")
            elif self._entry_side == -1:
                band = ind.highest_high(bars, p["lookback"], exclude_last=False)
                if band is not None and bar.close >= band:
                    return Signal(SignalKind.EXIT, reason="opposite band touched")
            return None

        atr_val = ind.atr(bars, p["atr_period"])
        hh = ind.highest_high(bars, p["lookback"])
        ll = ind.lowest_low(bars, p["lookback"])
        if atr_val is None or hh is None or ll is None:
            return None

        stop_dist = p["atr_mult"] * atr_val
        tp_dist = p["rr_multiple"] * stop_dist if p["rr_multiple"] else None

        if bar.close > hh:
            self._entry_bar = i
            self._entry_side = 1
            return Signal(
                SignalKind.ENTER_LONG,
                reason=f"close {bar.close} > {p['lookback']}b high {hh}",
                stop_loss_distance=stop_dist,
                take_profit_distance=tp_dist,
            )
        if p["allow_short"] and bar.close < ll:
            self._entry_bar = i
            self._entry_side = -1
            return Signal(
                SignalKind.ENTER_SHORT,
                reason=f"close {bar.close} < {p['lookback']}b low {ll}",
                stop_loss_distance=stop_dist,
                take_profit_distance=tp_dist,
            )
        return None
