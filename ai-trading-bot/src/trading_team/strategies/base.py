"""Strategy contract for the rules-only backtest harness.

A strategy is pure deterministic logic over closed bars. It receives only
bars[0..i] (no look-ahead is possible by construction: the engine slices
the history) and returns at most one Signal per bar.

The engine — never the strategy — owns sizing, costs and exits into
fills. A signal is a request, not an execution.
"""

from __future__ import annotations

from typing import Protocol

from ..models import Bar, Signal


class Strategy(Protocol):
    name: str
    params: dict

    def on_bar(self, i: int, bars: list[Bar], in_position: bool) -> Signal | None:
        """Called once per closed bar.

        `bars` is the full series sliced to [:i+1]; strategies must only
        read indexes <= i. `in_position` tells the strategy whether the
        engine currently holds a position (one position per run max).
        """
        ...
