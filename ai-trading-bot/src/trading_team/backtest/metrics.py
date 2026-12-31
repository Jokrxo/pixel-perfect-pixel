"""Backtest statistics — honest reporting, no curve-fitting helpers."""

from __future__ import annotations

import math
from dataclasses import dataclass
from decimal import Decimal

from ..models import EquityPoint, Trade


@dataclass
class Metrics:
    n_trades: int
    n_wins: int
    n_losses: int
    win_rate: float
    gross_profit: Decimal
    gross_loss: Decimal
    profit_factor: float | None      # None if no losses
    expectancy_money: Decimal        # mean pnl per trade
    expectancy_r: float | None       # mean R multiple
    max_drawdown_pct: float
    final_equity: Decimal
    skipped_signals: int = 0
    skipped_position_overlap: int = 0
    skipped_below_min_lot: int = 0
    rejected_signals: int = 0
    expired_signals: int = 0

    @property
    def profit_factor_display(self) -> str:
        if self.profit_factor is None:
            return "inf" if self.gross_profit > 0 else "n/a"
        return f"{self.profit_factor:.3f}"


def compute_metrics(
    trades: list[Trade],
    equity_curve: list[EquityPoint],
    skipped: int = 0,
    rejected: int = 0,
    expired: int = 0,
    skipped_position_overlap: int = 0,
    skipped_below_min_lot: int = 0,
) -> Metrics:
    n = len(trades)
    wins = [t for t in trades if t.pnl > 0]
    losses = [t for t in trades if t.pnl < 0]
    gross_profit = sum((t.pnl for t in wins), Decimal("0"))
    gross_loss = -sum((t.pnl for t in losses), Decimal("0"))
    pf = float(gross_profit / gross_loss) if gross_loss > 0 else None
    r_mults = [t.r_multiple for t in trades if t.r_multiple is not None]

    peak = None
    max_dd = 0.0
    for pt in equity_curve:
        e = float(pt.equity)
        if peak is None or e > peak:
            peak = e
        if peak > 0:
            max_dd = max(max_dd, (peak - e) / peak)

    return Metrics(
        n_trades=n,
        n_wins=len(wins),
        n_losses=len(losses),
        win_rate=len(wins) / n if n else 0.0,
        gross_profit=gross_profit,
        gross_loss=gross_loss,
        profit_factor=pf,
        expectancy_money=(sum((t.pnl for t in trades), Decimal("0")) / n) if n else Decimal("0"),
        expectancy_r=(sum(r_mults) / len(r_mults)) if r_mults else None,
        max_drawdown_pct=max_dd * 100,
        final_equity=equity_curve[-1].equity if equity_curve else Decimal("0"),
        skipped_signals=skipped,
        skipped_position_overlap=skipped_position_overlap,
        skipped_below_min_lot=skipped_below_min_lot,
        rejected_signals=rejected,
        expired_signals=expired,
    )


def max_losing_streak(trades: list[Trade]) -> int:
    best = cur = 0
    for t in trades:
        cur = cur + 1 if t.pnl < 0 else 0
        best = max(best, cur)
    return best
