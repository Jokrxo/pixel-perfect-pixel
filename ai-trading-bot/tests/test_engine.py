from datetime import datetime, timezone
from decimal import Decimal

import pytest

from trading_team.backtest import DEFAULT_COST_MODEL, RunConfig, run_backtest
from trading_team.models import INSTRUMENTS, Bar, Signal, SignalKind, Side, Timeframe


def _bars(closes, symbol="EURUSD", start=None):
    """Flat-range bars at the given closes (open=prev close)."""
    start = start or datetime(2024, 1, 1, tzinfo=timezone.utc)
    bars, prev = [], closes[0]
    for i, c in enumerate(closes):
        t = start + Timeframe.H4.delta * i
        o = prev
        bars.append(Bar(symbol, Timeframe.H4, t, o, max(o, c) * 1.0001,
                        min(o, c) * 0.9999, c))
        prev = c
    return bars


class AlwaysLong:
    name = "test_always_long"
    params = {}

    def __init__(self):
        self.fired = False

    def on_bar(self, i, bars, in_position):
        if not self.fired and not in_position:
            self.fired = True
            return Signal(SignalKind.ENTER_LONG, reason="test",
                          stop_loss_distance=0.0010, take_profit_distance=0.0020)
        return None


class NoStop:
    name = "test_no_stop"
    params = {}

    def on_bar(self, i, bars, in_position):
        if not in_position:
            return Signal(SignalKind.ENTER_LONG, reason="no stop")
        return None


class ExitAtBar3:
    name = "test_exit"
    params = {}

    def __init__(self):
        self.fired = False

    def on_bar(self, i, bars, in_position):
        if not self.fired and not in_position:
            self.fired = True
            return Signal(SignalKind.ENTER_LONG, reason="in",
                          stop_loss_distance=0.0500)
        if in_position and i == 4:
            return Signal(SignalKind.EXIT, reason="planned exit")
        return None


CFG = RunConfig(initial_equity=Decimal("10000"), risk_per_trade=0.01)


def test_entry_fills_at_next_open_with_costs():
    bars = _bars([1.1000, 1.1000, 1.1000, 1.1000])
    res = run_backtest(bars, INSTRUMENTS["EURUSD"], AlwaysLong(), DEFAULT_COST_MODEL, CFG)
    assert len(res.trades) == 1
    t = res.trades[0]
    # entry at bar 2 open + half spread + slippage
    inst = INSTRUMENTS["EURUSD"]
    expected_min = 1.1000  # raw open; actual is open + costs
    assert t.entry_price > expected_min
    assert t.stop_loss < t.entry_price  # SL below entry for long
    assert t.exit_reason == "end_of_data"


def test_no_stop_signal_rejected_not_traded():
    bars = _bars([1.1] * 10)
    res = run_backtest(bars, INSTRUMENTS["EURUSD"], NoStop(), DEFAULT_COST_MODEL, CFG)
    assert res.trades == []
    assert res.rejected_signals > 0


def test_signal_exit_at_next_open():
    bars = _bars([1.1, 1.1, 1.1, 1.1, 1.1, 1.1, 1.1])
    res = run_backtest(bars, INSTRUMENTS["EURUSD"], ExitAtBar3(), DEFAULT_COST_MODEL, CFG)
    assert len(res.trades) == 1
    assert "planned exit" in res.trades[0].exit_reason


def test_stop_loss_hit_conservative():
    # bar 3 dips below stop → SL exit (conservative)
    closes = [1.1, 1.1, 1.1, 1.09]
    bars = _bars(closes)
    # force low below stop: bar 3 low = min(o,c)*0.9999 = ~1.0899 < sl(1.1+costs-0.001)
    res = run_backtest(bars, INSTRUMENTS["EURUSD"], AlwaysLong(), DEFAULT_COST_MODEL, CFG)
    assert len(res.trades) == 1
    assert res.trades[0].exit_reason == "stop_loss"


def test_volume_respects_risk_and_min_lot():
    bars = _bars([1.1] * 6)
    res = run_backtest(bars, INSTRUMENTS["EURUSD"], AlwaysLong(), DEFAULT_COST_MODEL, CFG)
    t = res.trades[0]
    inst = INSTRUMENTS["EURUSD"]
    sl_dist = t.entry_price - t.stop_loss
    risk_realised = sl_dist * t.volume_lots * inst.contract_size
    # realised risk <= planned risk (volume floored to lot step)
    assert Decimal(str(risk_realised)) <= t.risk_planned * Decimal("1.000001")


def test_zero_cost_multiplier_flag():
    cm = DEFAULT_COST_MODEL
    from dataclasses import replace
    stressed = replace(cm, cost_multiplier=1.5)
    bars = _bars([1.1] * 6)
    r1 = run_backtest(bars, INSTRUMENTS["EURUSD"], AlwaysLong(), cm, CFG)
    r2 = run_backtest(bars, INSTRUMENTS["EURUSD"], AlwaysLong(), stressed, CFG)
    assert r2.trades[0].pnl < r1.trades[0].pnl  # higher costs → lower pnl
