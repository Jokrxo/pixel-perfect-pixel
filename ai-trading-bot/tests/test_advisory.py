import json
from datetime import datetime, timezone
from pathlib import Path

import pytest

from trading_team.agents.advisory import AdvisoryLog, AdvisoryRunner
from trading_team.db import init_db, make_engine, session_scope
from trading_team.exceptions import (
    AdvisoryRefused,
    BudgetExceeded,
    ConfigError,
    LLMRateLimited,
    LLMTimeout,
    LLMUnavailable,
)

CAPS = dict(daily_cap=5.00, phase_cap=25.00)


@pytest.fixture
def session():
    eng = make_engine("sqlite:///:memory:")
    init_db(eng)
    with session_scope(eng) as s:
        yield s


@pytest.fixture
def alog(tmp_path, monkeypatch):
    monkeypatch.setenv("LIVE_TRADING_ENABLED", "false")
    monkeypatch.setenv("EXECUTION_MODE", "simulation")
    return AdvisoryLog(path=tmp_path / "advisory.jsonl")


def _rows(path: Path):
    return [json.loads(l) for l in path.read_text().splitlines() if l.strip()]


class _OkProvider:
    model = "meta/llama-3.3-70b-instruct"

    def complete(self, agent, prompt):
        return "HOLD - insufficient trend confirmation"


class _FailingProvider:
    model = "meta/llama-3.3-70b-instruct"

    def __init__(self, err):
        self.err = err

    def complete(self, agent, prompt):
        raise self.err


def test_advisory_disabled_refuses(session, alog, monkeypatch):
    monkeypatch.delenv("PHASE2_ADVISORY_ENABLED", raising=False)
    r = AdvisoryRunner(session, provider=_OkProvider(), log=alog, **CAPS)
    with pytest.raises(AdvisoryRefused):
        r.advise("XAUUSD", {"price": 3570})
    rows = _rows(alog.path)
    assert rows[-1]["event"] == "ADVISORY_REFUSED"


def test_execution_request_refused(session, alog, monkeypatch):
    monkeypatch.setenv("PHASE2_ADVISORY_ENABLED", "true")
    monkeypatch.setenv("PHASE2_EXECUTION_OVERRIDE", "false")
    r = AdvisoryRunner(session, provider=_OkProvider(), log=alog, **CAPS)
    with pytest.raises(AdvisoryRefused):
        r.advise("XAUUSD", {"place_order": True, "side": "BUY"})
    with pytest.raises(AdvisoryRefused):
        r.request_execution("XAUUSD")
    rows = _rows(alog.path)
    assert all(row["event"] == "ADVISORY_REFUSED" for row in rows[-2:])


def test_execution_override_true_still_refused(session, alog, monkeypatch):
    monkeypatch.setenv("PHASE2_ADVISORY_ENABLED", "true")
    monkeypatch.setenv("PHASE2_EXECUTION_OVERRIDE", "true")
    monkeypatch.setenv("LIVE_TRADING_ENABLED", "false")
    r = AdvisoryRunner(session, provider=_OkProvider(), log=alog, **CAPS)
    with pytest.raises(AdvisoryRefused):
        r.request_execution("XAUUSD")


def test_rate_limit_and_timeout_logged(session, alog, monkeypatch):
    monkeypatch.setenv("PHASE2_ADVISORY_ENABLED", "true")
    for err in (LLMRateLimited("429"), LLMTimeout("timed out"),
                LLMUnavailable("boom")):
        r = AdvisoryRunner(session, provider=_FailingProvider(err), log=alog, **CAPS)
        assert r.advise("XAUUSD", {}) is None
    rows = _rows(alog.path)
    assert [x["event"] for x in rows[-3:]] == ["ADVISORY_ERROR"] * 3
    assert "LLMRateLimited" in rows[-3]["reason"]
    assert "LLMTimeout" in rows[-2]["reason"]


def test_budget_cap_no_trade(session, alog, monkeypatch):
    monkeypatch.setenv("PHASE2_ADVISORY_ENABLED", "true")
    r = AdvisoryRunner(session, provider=_OkProvider(), log=alog,
                       daily_cap=0.0, phase_cap=25.00)
    assert r.advise("XAUUSD", {}) is None
    rows = _rows(alog.path)
    assert rows[-1]["event"] == "NO_TRADE"
    assert "daily cap" in rows[-1]["reason"]


def test_unset_caps_fail_closed(session, alog, monkeypatch):
    monkeypatch.setenv("PHASE2_ADVISORY_ENABLED", "true")
    r = AdvisoryRunner(session, provider=_OkProvider(), log=alog,
                       daily_cap=None, phase_cap=None)
    with pytest.raises(ConfigError):
        r.advise("XAUUSD", {})


def test_successful_advisory_logged(session, alog, monkeypatch):
    monkeypatch.setenv("PHASE2_ADVISORY_ENABLED", "true")
    r = AdvisoryRunner(session, provider=_OkProvider(), log=alog, **CAPS)
    out = r.advise("XAUUSD", {"last_close": 3570.5})
    assert out["recommendation"].startswith("HOLD")
    rows = _rows(alog.path)
    assert rows[-1]["event"] == "ADVISORY"


def test_live_trading_guard(session, tmp_path, monkeypatch):
    monkeypatch.setenv("LIVE_TRADING_ENABLED", "true")
    with pytest.raises(ConfigError):
        AdvisoryLog(path=tmp_path / "x.jsonl")


def test_forward_test_log_untouched(session, alog, monkeypatch, tmp_path):
    """Advisory writes never touch the forward-test trade stream."""
    ft = tmp_path / "forward_test_log.jsonl"
    ft.write_text('{"event": "SNAPSHOT", "ticket_id": "DAY1-CLOCK-START"}\n')
    monkeypatch.setenv("PHASE2_ADVISORY_ENABLED", "true")
    r = AdvisoryRunner(session, provider=_OkProvider(), log=alog, **CAPS)
    r.advise("XAUUSD", {})
    assert "DAY1-CLOCK-START" in ft.read_text()
    assert len(_rows(ft)) == 1
