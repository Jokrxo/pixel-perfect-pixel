import json

import pytest

from trading_team.preregistration import PreRegistrationError, load


def _doc(status="LOCKED", **overrides):
    d = {
        "identification": {"version": "1", "date_completed_utc": "2026-12-31",
                           "completed_by": "tester", "status": status,
                           "version_hash": "abc123"},
        "strategy": {"hypothesis": "h", "edge_persistence": "e",
                     "instruments": ["EURUSD"], "timeframe": "H4",
                     "entry_rule": "x", "exit_rule": "y", "stop_loss_rule": "z",
                     "strategy_key": "baseline_donchian_breakout"},
        "data": {"source": "csv export", "permission_confirmed": "Y",
                 "in_sample_range": "2022-01-01/2023-01-01",
                 "out_of_sample_range": "2023-01-01/2024-01-01"},
        "costs": {"EURUSD": {"spread_points": 1.0, "commission_per_lot_side": "3.50",
                             "slippage_points": 0.5}},
        "search_space": {"parameters": {"lookback": [10, 20]}},
        "thresholds": {"min_expectancy_r": 0.1, "min_profit_factor": 1.2,
                       "max_drawdown_pct": 12, "min_oos_trades": 30,
                       "min_oos_windows_profitable_pct": 60},
        "walkforward": {"in_sample_days": 270, "oos_days": 90, "step_days": 90},
        "signoff": {"name": "tester", "date_locked_utc": "2026-12-31"},
    }
    d.update(overrides)
    return d


def test_draft_refused(tmp_path):
    p = tmp_path / "prereg.json"
    p.write_text(json.dumps(_doc(status="DRAFT")))
    with pytest.raises(PreRegistrationError, match="LOCKED"):
        load(p)


def test_blank_field_refused(tmp_path):
    doc = _doc()
    doc["thresholds"]["min_expectancy_r"] = None
    p = tmp_path / "prereg.json"
    p.write_text(json.dumps(doc))
    with pytest.raises(PreRegistrationError) as e:
        load(p)
    assert "Minimum expectancy" in str(e.value)


def test_locked_valid_loads(tmp_path):
    p = tmp_path / "prereg.json"
    p.write_text(json.dumps(_doc()))
    pr = load(p)
    assert pr.doc["signoff"]["name"] == "tester"
    assert len(pr.raw_hash) == 16
