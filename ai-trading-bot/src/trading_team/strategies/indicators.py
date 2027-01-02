"""Minimal deterministic indicators for rules-only strategies.

Pure functions over closed bars — no look-ahead: indicator at index i
uses bars[0..i] only.
"""

from __future__ import annotations

from ..models import Bar


def atr(bars: list[Bar], period: int) -> float | None:
    """Wilder-style ATR over `period` bars ending at the last bar."""
    if len(bars) < period + 1:
        return None
    trs = []
    for i in range(len(bars) - period, len(bars)):
        prev_close = bars[i - 1].close
        b = bars[i]
        trs.append(max(b.high - b.low, abs(b.high - prev_close), abs(b.low - prev_close)))
    return sum(trs) / period


def sma(values: list[float], period: int) -> float | None:
    if len(values) < period:
        return None
    return sum(values[-period:]) / period


def rolling_std(values: list[float], period: int) -> float | None:
    if len(values) < period:
        return None
    window = values[-period:]
    mean = sum(window) / period
    return (sum((v - mean) ** 2 for v in window) / period) ** 0.5


def highest_high(bars: list[Bar], period: int, exclude_last: bool = True) -> float | None:
    end = len(bars) - 1 if exclude_last else len(bars)
    if end - period < 0:
        return None
    return max(b.high for b in bars[end - period : end])


def lowest_low(bars: list[Bar], period: int, exclude_last: bool = True) -> float | None:
    end = len(bars) - 1 if exclude_last else len(bars)
    if end - period < 0:
        return None
    return min(b.low for b in bars[end - period : end])
