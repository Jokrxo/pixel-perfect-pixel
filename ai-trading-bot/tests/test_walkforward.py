from datetime import datetime, timezone

import pytest

from trading_team.backtest import DEFAULT_COST_MODEL, RunConfig, make_windows, run_walkforward
from trading_team.backtest.engine import run_backtest
from trading_team.data import SyntheticProvider
from trading_team.models import INSTRUMENTS, Timeframe
from trading_team.strategies import DonchianBreakout

START = datetime(2023, 1, 2, tzinfo=timezone.utc)
END = datetime(2024, 1, 2, tzinfo=timezone.utc)


def test_make_windows_no_overlap():
    ws = make_windows(START, END, in_sample_days=180, oos_days=90, step_days=90)
    assert len(ws) >= 2
    for w in ws:
        assert w.is_end == w.oos_start and w.oos_start < w.oos_end
    # windows roll forward
    assert ws[1].is_start > ws[0].is_start


def test_walkforward_runs_and_oos_trades_tagged():
    provider = SyntheticProvider(seed=5)
    windows = make_windows(START, END, 240, 90, 90)
    res = run_walkforward(
        provider, "XAUUSD", INSTRUMENTS["XAUUSD"], Timeframe.H4,
        DonchianBreakout, {"lookback": [10, 20], "atr_mult": [2.0]},
        DEFAULT_COST_MODEL, RunConfig(), windows, start=START, end=END,
    )
    assert len(res.windows) == len(windows)
    assert res.total_combos_tested == 2 * len(windows)
    for t in res.oos_trades:
        assert t.window_tag.startswith("OOS:")


def test_no_lookahead_smoke():
    """A strategy must not be able to see future bars — slice contract."""
    seen_lengths = []

    class Probe:
        name = "probe"
        params = {}

        def on_bar(self, i, bars, in_position):
            seen_lengths.append(len(bars))
            return None

    bars = SyntheticProvider(3).get_bars(
        "EURUSD", Timeframe.H4, START, datetime(2023, 2, 1, tzinfo=timezone.utc))
    run_backtest(bars, INSTRUMENTS["EURUSD"], Probe(), DEFAULT_COST_MODEL, RunConfig())
    assert seen_lengths == list(range(1, len(bars) + 1))
