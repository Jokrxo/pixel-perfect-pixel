import json
from pathlib import Path

import pytest

from trading_team.forwardtest.accuracy_audit import audit, render


def _write(path: Path, rows: list[dict]):
    path.write_text("\n".join(json.dumps(r) for r in rows) + "\n")


def test_empty_logs_no_go(tmp_path):
    s = audit(tmp_path / "ft.jsonl", tmp_path / "adv.jsonl")
    assert s["verdict"] == "NO-GO / PENDING"
    assert s["fills"] == 0
    assert all(v is False for v in s["gates"].values())


def test_stub_and_real_advisory_separated(tmp_path):
    ft = tmp_path / "ft.jsonl"
    adv = tmp_path / "adv.jsonl"
    _write(ft, [{"event": "SNAPSHOT", "ticket_id": "DAY1-CLOCK-START"}])
    _write(adv, [
        {"event": "ADVISORY", "recommendation": "APPROVE [REPLAY-STUB]"},
        {"event": "ADVISORY", "recommendation": "APPROVE - real model"},
        {"event": "ADVISORY_ERROR", "reason": "LLMRateLimited: 429 injected"},
        {"event": "NO_TRADE", "reason": "daily cap"},
    ])
    s = audit(ft, adv)
    assert s["advisory_stub"] == 1
    assert s["advisory_real"] == 1
    assert s["advisory_real_valid"] == 1
    assert s["advisory_errors"] == 1
    assert s["advisory_no_trade"] == 1
    assert s["verdict"] == "NO-GO / PENDING"   # no fills, <5 real advisory


def test_gate_needs_fills_and_clean_unprotected(tmp_path):
    ft = tmp_path / "ft.jsonl"
    adv = tmp_path / "adv.jsonl"
    fills = [{"event": "FILL_CONFIRMED", "broker_stop_confirmed": True,
              "entered_by": "op", "slippage_points": 0.5}
             for _ in range(10)]
    fills.append({"event": "FILL_CONFIRMED", "broker_stop_confirmed": False,
                  "entered_by": "op"})
    signals = [{"event": "SIGNAL"} for _ in range(11)]
    _write(ft, signals + fills)
    _write(adv, [{"event": "ADVISORY", "recommendation": "APPROVE - real"}
                 for _ in range(5)])
    s = audit(ft, adv)
    assert s["unprotected"] == 1
    assert s["gates"]["unprotected==0"] is False
    assert s["verdict"] == "NO-GO / PENDING"


def test_rollover_spread_flagged(tmp_path):
    ft = tmp_path / "ft.jsonl"
    _write(ft, [{"event": "SNAPSHOT", "ts_utc": "2027-01-01T22:05:00+00:00",
                 "observed_spread_points": 150}])
    s = audit(ft, tmp_path / "adv.jsonl")
    assert s["rollover_over_peak"] == 1
    assert s["gates"]["rollover_spreads_reconciled"] is False


def test_go_verdict_when_all_gates_pass(tmp_path):
    ft = tmp_path / "ft.jsonl"
    adv = tmp_path / "adv.jsonl"
    _write(ft, [{"event": "FILL_CONFIRMED", "broker_stop_confirmed": True,
                 "entered_by": "op"} for _ in range(10)]
             + [{"event": "SNAPSHOT", "ts_utc": "2027-01-01T22:05:00+00:00",
                 "observed_spread_points": 20}])
    _write(adv, [{"event": "ADVISORY", "recommendation": "APPROVE - real"}
                 for _ in range(5)])
    s = audit(ft, adv)
    assert s["verdict"] == "GO"


def test_render_includes_non_equivalence(tmp_path):
    s = audit(tmp_path / "a", tmp_path / "b")
    text = render(s)
    assert "Non-equivalence" in text
    assert "NO-GO / PENDING" in text
