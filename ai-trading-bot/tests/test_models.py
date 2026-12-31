from datetime import datetime, timezone, timedelta

import pytest

from trading_team.models import Bar, Instrument, Timeframe, AssetClass, Signal, SignalKind


def test_bar_requires_utc():
    with pytest.raises(ValueError):
        Bar("EURUSD", Timeframe.H4, datetime(2024, 1, 1), 1, 2, 0.5, 1.5)


def test_bar_rejects_inconsistent_ohlc():
    with pytest.raises(ValueError):
        Bar("EURUSD", Timeframe.H4, datetime(2024, 1, 1, tzinfo=timezone.utc),
            open=1.0, high=0.9, low=0.8, close=0.95)


def test_instrument_round_volume():
    inst = Instrument("X", AssetClass.FOREX, point_size=0.0001, contract_size=100000,
                      min_lot=0.01, lot_step=0.01)
    assert inst.round_volume(1.237) == 1.23
    assert inst.round_volume(0.004) == 0.0


def test_entry_signal_requires_stop():
    sig = Signal(SignalKind.ENTER_LONG, reason="test")
    with pytest.raises(ValueError, match="stop-loss"):
        sig.validate()
    Signal(SignalKind.ENTER_LONG, reason="ok", stop_loss_distance=0.005).validate()


def test_timeframes_never_sub_h1():
    assert all(tf.delta >= timedelta(hours=1) for tf in Timeframe)
