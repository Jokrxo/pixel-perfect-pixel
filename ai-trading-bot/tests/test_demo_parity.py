import json
import subprocess
import sys
from pathlib import Path

import pytest

from trading_team.demo_parity import reconcile, v5_checklist

FIXTURE = Path(__file__).parent / "fixtures" / "xauusd_demo_symbol_spec.fixture.json"
TEMPLATE = Path(__file__).parents[1] / "config" / "xauusd_demo_symbol_spec.template.json"


def _spec(actual_map):
    return {"symbol": "XAUUSD", "fields": {
        k: {"v4_assumption": v, "actual": actual_map.get(k)}
        for k, v in {"contract_size_oz": 100.0, "min_lot": 0.01}.items()
    }}


def test_unverified_fail_closed():
    rows = reconcile(_spec({}))
    assert all(r["status"] == "UNVERIFIED" for r in rows)


def test_mismatch_detected():
    rows = reconcile(_spec({"contract_size_oz": 50.0, "min_lot": 0.01}))
    statuses = {r["field"]: r["status"] for r in rows}
    assert statuses["contract_size_oz"] == "MISMATCH"
    assert statuses["min_lot"] == "MATCH"


def test_fixture_parses_and_flags_divergence():
    spec = json.loads(FIXTURE.read_text())
    rows = reconcile(spec)
    statuses = {r["field"]: r["status"] for r in rows}
    # fixture: 3 mismatches (spread, both swaps), rest MATCH/INFO
    assert statuses["spread_typical_points"] == "MISMATCH"
    assert statuses["swap_long_points"] == "MISMATCH"
    assert statuses["swap_short_points"] == "MISMATCH"
    assert statuses["contract_size_oz"] == "MATCH"
    # 'unknown' v4 value + filled actual -> INFO, not a crash
    assert statuses["swap_3day_day"] == "INFO"
    assert statuses["stops_level_points"] == "INFO"
    checklist = v5_checklist(rows)
    assert len(checklist) == 3
    assert any("spread_typical_points" in c for c in checklist)


def test_template_all_unverified():
    spec = json.loads(TEMPLATE.read_text())
    rows = reconcile(spec)
    assert all(r["status"] == "UNVERIFIED" for r in rows)
    assert v5_checklist(rows) == []


def _cli(spec_path):
    return subprocess.run(
        [sys.executable, "-m", "trading_team.demo_parity", "--spec", str(spec_path)],
        capture_output=True, text=True, cwd=Path(__file__).parents[1],
        env={"PYTHONPATH": "src", "PATH": "/usr/bin:/bin"},
    )


def test_cli_fixture_exits_1_with_v5_checklist():
    r = _cli(FIXTURE)
    assert r.returncode == 1
    assert "V5 LOCK REQUIRED" in r.stdout
    assert "spread_typical_points" in r.stdout


def test_cli_template_exits_2_unverified():
    r = _cli(TEMPLATE)
    assert r.returncode == 2
    assert "UNVERIFIED" in r.stdout


POPULATE = Path(__file__).parents[1] / "scripts" / "populate_demo_spec.py"


def _populate(tmp_path, *args):
    return subprocess.run(
        [sys.executable, str(POPULATE), "--spec", str(tmp_path / "spec.json"), *args],
        capture_output=True, text=True,
    )


def test_populate_partial_exits_2(tmp_path):
    r = _populate(tmp_path, "--contract-size", "100", "--digits", "2",
                  "--captured-by", "test")
    assert r.returncode == 2
    assert "SPEC INCOMPLETE" in r.stdout
    spec = json.loads((tmp_path / "spec.json").read_text())
    assert spec["fields"]["contract_size_oz"]["actual"] == 100
    assert spec["captured_by"] == "test"


def test_populate_all_fields_exits_0(tmp_path):
    r = _populate(
        tmp_path,
        "--contract-size", "100", "--digits", "2", "--point", "0.01",
        "--volume-step", "0.01", "--min-lot", "0.01", "--max-lot", "100",
        "--typical-spread-points", "25", "--peak-spread-points", "80",
        "--swap-long-points", "-30", "--swap-short-points", "10",
        "--swap-3day-day", "Wednesday", "--rollover-hour-utc", "22",
        "--commission-per-lot-side", "3.5", "--stops-level-points", "30",
        "--account-type", "ThinkZero demo (test)",
    )
    assert r.returncode == 0
    spec = json.loads((tmp_path / "spec.json").read_text())
    assert all(v["actual"] is not None for v in spec["fields"].values())
    assert spec["fields"]["swap_3day_day"]["actual"] == "Wednesday"
    assert spec["fields"]["spread_typical_points"]["actual"] == 25
