import json
import os

import pytest

from trading_team.exceptions import ConfigError
from trading_team.forwardtest import ForwardTestLog
from trading_team.forwardtest.parity import required_volume_lots
from trading_team.models import INSTRUMENTS


@pytest.fixture(autouse=True)
def _guards(monkeypatch):
    monkeypatch.setenv("EXECUTION_MODE", "simulation")
    monkeypatch.setenv("LIVE_TRADING_ENABLED", "false")


def test_minlot_sizing_floors_below_min():
    inst = INSTRUMENTS["XAUUSD"]
    # $50 risk, $100 stop distance => 0.005 lots < 0.01 min -> skipped
    assert required_volume_lots(10_000, 0.005, 100.0, inst) < inst.min_lot
    # $50k equity at same stop => 0.02 lots -> ok
    assert required_volume_lots(50_000, 0.005, 100.0, inst) == 0.02


def test_logger_writes_and_guard(tmp_path):
    log = ForwardTestLog(tmp_path / "ft.jsonl")
    row = log.record(event="SIGNAL", ticket_id="t1", symbol="XAUUSD", side="LONG")
    assert row["event"] == "SIGNAL" and "ts_utc" in row
    assert tmp_path.joinpath("ft.jsonl").read_text().count("\n") == 1


def test_logger_requires_attribution_on_fill(tmp_path):
    log = ForwardTestLog(tmp_path / "ft.jsonl")
    with pytest.raises(ValueError, match="entered_by"):
        log.record(event="FILL_CONFIRMED", ticket_id="t1", symbol="XAUUSD")
    row = log.record(event="FILL_CONFIRMED", ticket_id="t1", symbol="XAUUSD",
                     entered_by="lz", broker_stop_confirmed=False)
    assert "UNPROTECTED" in row["note"]


def test_logger_refuses_when_live(monkeypatch, tmp_path):
    monkeypatch.setenv("LIVE_TRADING_ENABLED", "true")
    with pytest.raises(ConfigError):
        ForwardTestLog(tmp_path / "ft.jsonl")


def test_logger_schema_validation(tmp_path):
    log = ForwardTestLog(tmp_path / "ft.jsonl")
    with pytest.raises(ValueError, match="missing required"):
            log.record(event="SIGNAL")
    with pytest.raises(ValueError, match="unknown fields"):
            log.record(event="SIGNAL", ticket_id="t", symbol="X", bogus=1)
