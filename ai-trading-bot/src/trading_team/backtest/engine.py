"""Event-driven backtest engine — deterministic, no look-ahead.

Conventions (documented, conservative):
- Signals are generated on the CLOSE of bar i and filled at the OPEN of
  bar i+1 (spread + slippage applied). A signal on the last bar expires.
- Stop-loss and take-profit are checked on every held bar INCLUDING the
  entry bar. If a single bar touches both SL and TP the SL is assumed hit
  (worst case) — the order of intra-bar touches is unknowable.
- Every entry carries a broker-side stop-loss. A signal without one is
  rejected (spec §6.1/§12 — hard precondition, not a warning).
- Sizing: risk_per_trade * equity / (stop_distance * value_per_point),
  floored to lot step and capped by the leverage/margin limit. If the
  risk-compliant size is below min_lot the signal is skipped and counted.
- Swap is charged once per rollover date a position is held past
  rollover_hour_utc.
- If equity <= 0 the run stops (ruin).
"""

from __future__ import annotations

import itertools
from dataclasses import dataclass, field
from datetime import date, timedelta
from decimal import Decimal
from typing import Optional

from ..models import Bar, EquityPoint, Instrument, Signal, SignalKind, Side, Trade
from .costs import CostModel


@dataclass(frozen=True)
class RunConfig:
    initial_equity: Decimal = Decimal("10000")
    risk_per_trade: float = 0.01   # fraction of equity risked per trade
    leverage: float = 20.0         # notional cap = leverage * equity
    window_tag: str = ""


@dataclass
class RunResult:
    symbol: str
    strategy_name: str
    params: dict
    trades: list[Trade] = field(default_factory=list)
    equity_curve: list[EquityPoint] = field(default_factory=list)
    skipped_signals: int = 0
    skipped_position_overlap: int = 0   # entry skipped: a position was already open
    skipped_below_min_lot: int = 0      # entry skipped: risk/margin-compliant size < min_lot
    rejected_signals: int = 0
    expired_signals: int = 0
    stopped_early_reason: str = ""
    n_bars: int = 0


def _rollover_date(ts, rollover_hour: int) -> date:
    """Which rollover a bar has passed: today's if hour >= rollover, else yesterday's."""
    return ts.date() if ts.hour >= rollover_hour else (ts.date() - timedelta(days=1))


def run_backtest(
    bars: list[Bar],
    instrument: Instrument,
    strategy,
    cost_model: CostModel,
    cfg: RunConfig,
) -> RunResult:
    result = RunResult(
        symbol=instrument.symbol,
        strategy_name=strategy.name,
        params=dict(strategy.params),
        n_bars=len(bars),
    )
    equity = cfg.initial_equity
    position: Optional[Trade] = None
    pending: Optional[Signal] = None
    last_swap_rollover: Optional[date] = None
    margin_blocked = False

    def _close(pos: Trade, ts, price: float, reason: str) -> None:
        nonlocal equity
        exit_comm = cost_model.commission(instrument.symbol, pos.volume_lots)
        gross = Decimal(str((price - pos.entry_price) * pos.side.value)) * Decimal(
            str(pos.volume_lots * instrument.contract_size * instrument.quote_to_account_rate)
        )
        pos.exit_time, pos.exit_price, pos.exit_reason = ts, price, reason
        pos.gross_pnl = gross.quantize(Decimal("0.01"))
        pos.commission += exit_comm
        pos.pnl = (pos.gross_pnl + pos.swap - pos.commission).quantize(Decimal("0.01"))
        equity += pos.pnl
        result.trades.append(pos)

    for i, bar in enumerate(bars):
        # --- 1. Fill a signal taken at the previous bar's close ---
        if pending is not None:
            if pending.kind is SignalKind.EXIT and position is not None:
                px = cost_model.market_exit_price(
                    instrument.symbol, instrument, position.side, bar.open
                )
                _close(position, bar.timestamp, px, f"signal_exit: {pending.reason}")
                position = None
            elif pending.kind in (SignalKind.ENTER_LONG, SignalKind.ENTER_SHORT):
                if position is not None:
                    result.skipped_signals += 1
                    result.skipped_position_overlap += 1
                    pending = None
                else:
                    side = Side.LONG if pending.kind is SignalKind.ENTER_LONG else Side.SHORT
                    entry = cost_model.market_entry_price(
                        instrument.symbol, instrument, side, bar.open
                    )
                    if pending.stop_loss_price is not None:
                        sl = pending.stop_loss_price
                    else:
                        sl = entry - side.value * pending.stop_loss_distance
                    if pending.take_profit_price is not None:
                        tp = pending.take_profit_price
                    elif pending.take_profit_distance is not None:
                        tp = entry + side.value * pending.take_profit_distance
                    else:
                        tp = None

                    sl_dist = (entry - sl) * side.value
                    tp_dist = (tp - entry) * side.value if tp is not None else 1.0
                    if sl_dist <= 0 or (tp is not None and tp_dist <= 0):
                        result.rejected_signals += 1
                    else:
                        risk_amount = equity * Decimal(str(cfg.risk_per_trade))
                        per_lot_risk = Decimal(
                            str(sl_dist * instrument.contract_size * instrument.quote_to_account_rate)
                        )
                        risk_vol = float(risk_amount / per_lot_risk) if per_lot_risk > 0 else 0.0
                        margin_vol = float(
                            equity * Decimal(str(cfg.leverage))
                            / Decimal(str(entry * instrument.contract_size * instrument.quote_to_account_rate))
                        )
                        volume = instrument.round_volume(min(risk_vol, margin_vol))
                        if volume < instrument.min_lot:
                            result.skipped_signals += 1
                            result.skipped_below_min_lot += 1
                        else:
                            entry_comm = cost_model.commission(instrument.symbol, volume)
                            position = Trade(
                                trade_id=f"{instrument.symbol}-{i}",
                                symbol=instrument.symbol,
                                side=side,
                                entry_time=bar.timestamp,
                                entry_price=entry,
                                volume_lots=volume,
                                stop_loss=sl,
                                take_profit=tp,
                                commission=entry_comm,
                                risk_planned=risk_amount.quantize(Decimal("0.01")),
                                window_tag=cfg.window_tag,
                            )
                            last_swap_rollover = _rollover_date(
                                bar.timestamp, cost_model.rollover_hour_utc
                            )
            pending = None

        # --- 2. Intrabar SL/TP + swap on the open position ---
        if position is not None:
            # financing: charge once per rollover date held past rollover
            rd = _rollover_date(bar.timestamp, cost_model.rollover_hour_utc)
            if last_swap_rollover is not None and rd > last_swap_rollover:
                position.swap += cost_model.swap_charge(
                    instrument.symbol, instrument, position.side, position.volume_lots
                )
                last_swap_rollover = rd

            sl_hit = (
                bar.low <= position.stop_loss
                if position.side is Side.LONG
                else bar.high >= position.stop_loss
            )
            tp_hit = (
                position.take_profit is not None
                and (
                    bar.high >= position.take_profit
                    if position.side is Side.LONG
                    else bar.low <= position.take_profit
                )
            )
            if sl_hit:  # both-hit => stop wins (worst case)
                px = cost_model.stop_exit_price(
                    instrument.symbol, instrument, position.side, position.stop_loss
                )
                _close(position, bar.timestamp, px, "stop_loss")
                position = None
            elif tp_hit:
                px = cost_model.limit_exit_price(position.side, position.take_profit)
                _close(position, bar.timestamp, px, "take_profit")
                position = None

        # --- 3. Ruin check ---
        if equity <= 0:
            result.stopped_early_reason = f"equity exhausted at {bar.timestamp}"
            result.equity_curve.append(EquityPoint(bar.timestamp, equity, 0))
            break

        # --- 4. New signal on this closed bar (bars sliced: no look-ahead) ---
        sig = strategy.on_bar(i, bars[: i + 1], in_position=position is not None)
        if sig is not None:
            try:
                sig.validate()
                pending = sig
            except ValueError:
                result.rejected_signals += 1

        # --- 5. Mark-to-market ---
        unreal = Decimal("0")
        if position is not None:
            unreal = Decimal(
                str(
                    (bar.close - position.entry_price)
                    * position.side.value
                    * position.volume_lots
                    * instrument.contract_size
                    * instrument.quote_to_account_rate
                )
            ).quantize(Decimal("0.01"))
        result.equity_curve.append(
            EquityPoint(bar.timestamp, equity + unreal, 1 if position else 0)
        )

    # A signal on the final bar never fills — record it as expired.
    if pending is not None:
        result.expired_signals += 1

    # Force-close any open position at the final close.
    if position is not None:
        px = cost_model.market_exit_price(
            instrument.symbol, instrument, position.side, bars[-1].close
        )
        _close(position, bars[-1].timestamp, px, "end_of_data")

    result.equity_curve.append(
        EquityPoint(bars[-1].timestamp, equity, 0)
    )
    return result


def param_grid(grid: dict[str, list]) -> list[dict]:
    """Expand {'a': [1,2], 'b': [3]} -> [{'a':1,'b':3}, {'a':2,'b':3}]."""
    keys = list(grid.keys())
    return [dict(zip(keys, combo)) for combo in itertools.product(*(grid[k] for k in keys))]
