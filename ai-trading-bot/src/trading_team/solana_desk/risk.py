"""AGENT 5: RISK — runs FIRST every cycle, before any new buys.

Blueprint: hard stop -6% from entry; once unrealised PnL >= +12% the
trailing stop arms, exiting at -6% below the peak price.

Known limitation (blueprint's own vulnerability notes): stops are judged
per-cycle on whatever price feed we have — new pairs whipsaw far faster
than a 60s poll, so paper results understate real stop-outs.
"""

from __future__ import annotations

from . import config as cfg
from .models import ExitEvent, Position


def manage(positions: dict[str, Position], prices: dict[str, float],
           balance: float) -> tuple[list[ExitEvent], float]:
    """Check every open position; returns (exits, new_balance)."""
    exits: list[ExitEvent] = []
    for mint, pos in list(positions.items()):
        price = prices.get(mint)
        if price is None or price <= 0:
            continue
        if price > pos.peak_price:
            pos.peak_price = price
        pnl_pct = (price - pos.entry_price) / pos.entry_price
        if pnl_pct >= cfg.TRAIL_TRIGGER_PCT:
            pos.trailing_active = True
        drawdown = (price - pos.peak_price) / pos.peak_price

        reason = None
        if pnl_pct <= cfg.HARD_STOP_PCT:
            reason = "HARD_STOP -6%"
        elif pos.trailing_active and drawdown <= cfg.TRAIL_DISTANCE_PCT:
            reason = "TRAILING_STOP -6% from peak"
        if reason:
            exit_value = round(pos.size_usd * (1 + pnl_pct), 2)
            balance = round(balance + exit_value, 2)
            exits.append(ExitEvent(
                mint=mint, symbol=pos.symbol, exit_price=price,
                pnl_pct=round(pnl_pct, 6), reason=reason,
            ))
            del positions[mint]
    return exits, balance
