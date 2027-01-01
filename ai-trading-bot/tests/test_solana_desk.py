import json

import pytest

from trading_team.exceptions import ConfigError, LLMRateLimited, LLMUnavailable
from trading_team.solana_desk import config as cfg
from trading_team.solana_desk import safety
from trading_team.solana_desk.analyst import XaiAnalyst
from trading_team.solana_desk.desk import TradingDesk
from trading_team.solana_desk.desk_log import DeskLog
from trading_team.solana_desk.executor import LiveExecutor, PaperExecutor
from trading_team.solana_desk.models import Candidate, Position
from trading_team.solana_desk import risk

GOOD = {
    "volume_h1": 120_000.0,
    "mint_revoked": True,
    "freeze_revoked": True,
    "lp_locked_pct": 99.0,
    "top10_holders_pct": 12.0,
    "price_usd": 1.0,
    "symbol": "GOOD",
}


class _Scout:
    def __init__(self, cands):
        self._c = cands

    def poll(self):
        return self._c


class _Analyst:
    model = "stub"

    def __init__(self, score=0.9):
        self._s = score

    def score(self, symbol, metrics):
        return self._s, {"input_tokens": 10, "output_tokens": 2}


def _settings(**kw):
    base = dict(desk_enabled=True, paper_mode=True, live_enabled=False,
                xai_api_key=None, xai_base_url="https://x", xai_model="grok-3",
                xai_timeout_seconds=5, cycle_seconds=60, max_candidates=25,
                http_timeout_seconds=5)
    base.update(kw)
    return cfg.DeskSettings(**base)


def _desk(tmp_path, cands=(), score=0.9, **kw):
    return TradingDesk(
        settings=_settings(**kw),
        desk_log=DeskLog(tmp_path / "desk.jsonl"),
        scout=_Scout(list(cands)),
        analyst=_Analyst(score),
    )


def _rows(path):
    return [json.loads(l) for l in path.read_text().splitlines() if l.strip()]


class TestSafetyFilter:
    def test_good_passes(self):
        r = safety.evaluate(GOOD)
        assert r.passed and r.reason == "PASS"

    @pytest.mark.parametrize("patch", [
        {"volume_h1": 10_000}, {"volume_h1": None},
        {"mint_revoked": False}, {"mint_revoked": None},
        {"freeze_revoked": None},
        {"lp_locked_pct": 80}, {"lp_locked_pct": None},
        {"top10_holders_pct": 25}, {"top10_holders_pct": None},
        {"honeypot": True},
    ])
    def test_each_rule_rejects(self, patch):
        m = dict(GOOD, **patch)
        r = safety.evaluate(m)
        assert not r.passed and r.reason.startswith("REJECT")

    def test_empty_metrics_rejects(self):
        assert not safety.evaluate({}).passed


class TestAnalyst:
    def test_no_key_refuses(self):
        a = XaiAnalyst(None, "https://x", "grok-3")
        with pytest.raises(LLMUnavailable):
            a.score("TOK", {})

    def test_score_clamped_and_parsed(self, monkeypatch):
        class R:
            def __enter__(self):
                return self

            def __exit__(self, *a):
                return False

            def read(self):
                return json.dumps({
                    "choices": [{"message": {"content": "0.85"}}],
                    "usage": {"prompt_tokens": 5, "completion_tokens": 1},
                }).encode()

        monkeypatch.setattr("urllib.request.urlopen", lambda *a, **k: R())
        s, usage = XaiAnalyst("k", "https://x", "m").score("TOK", {})
        assert s == 0.85 and usage["input_tokens"] == 5


class TestExecutor:
    def test_eight_pct_cap_and_slippage(self):
        ex = PaperExecutor()
        pos = Position("M1", "TOK", 0, 0, 0)
        filled, bal, note = ex.entry(pos, balance=1000.0, score=0.9, price=1.0)
        assert filled is not None
        assert bal == 920.0                      # spent exactly 8%
        assert filled.size_usd == 78.8           # 80 * (1 - 1.5%)

    def test_score_veto_and_no_reentry(self):
        ex = PaperExecutor()
        p1 = Position("M1", "T", 0, 0, 0)
        assert ex.entry(p1, balance=1000, score=0.3, price=1.0)[0] is None
        ex.entry(p1, balance=1000, score=0.9, price=1.0)
        p2 = Position("M1", "T", 0, 0, 0)
        assert ex.entry(p2, balance=1000, score=0.9, price=1.0)[0] is None

    def test_live_executor_always_refuses(self):
        with pytest.raises(ConfigError):
            LiveExecutor().entry()


class TestRisk:
    def test_hard_stop(self):
        pos = Position("M", "T", 1.0, 1.0, 100.0)
        exits, bal = risk.manage({"M": pos}, {"M": 0.93}, 500.0)
        assert len(exits) == 1 and exits[0].reason.startswith("HARD_STOP")
        assert bal == 593.0                       # 100 * (1 - 0.07)

    def test_trailing_arms_after_plus12(self):
        pos = Position("M", "T", 1.0, 1.0, 100.0)
        e, b = risk.manage({"M": pos}, {"M": 1.15}, 500.0)   # +15%: arms trail
        assert e == [] and pos.trailing_active
        e, b = risk.manage({"M": pos}, {"M": 1.05}, 500.0)   # -8.7% off peak
        assert len(e) == 1 and e[0].reason.startswith("TRAILING_STOP")
        assert b == 605.0

    def test_no_stop_inside_band(self):
        pos = Position("M", "T", 1.0, 1.0, 100.0)
        exits, bal = risk.manage({"M": pos}, {"M": 1.05}, 500.0)
        assert exits == [] and bal == 500.0


class TestDeskCycle:
    def test_disabled_refuses(self, tmp_path):
        with pytest.raises(ConfigError):
            _desk(tmp_path, desk_enabled=False)

    def test_rejected_candidate_never_scores(self, tmp_path):
        cand = Candidate("M1", "BAD", "P1", {"volume_h1": 1})
        desk = _desk(tmp_path, [cand])
        s = desk.run_cycle()
        assert s.scored == 0 and s.buys == 0
        rows = _rows(tmp_path / "desk.jsonl")
        assert any(r["event"] == "filter_reject" for r in rows)
        assert not any(r["event"] == "analyst_score" for r in rows)

    def test_passing_candidate_buys_paper(self, tmp_path, monkeypatch):
        monkeypatch.setattr(
            "trading_team.solana_desk.enrich.enrich", lambda *a, **k: {})
        cand = Candidate("M1", "GOOD", "P1", dict(GOOD))
        desk = _desk(tmp_path, [cand], score=0.9)
        s = desk.run_cycle()
        assert s.scanned == 1 and s.buys == 1 and s.open_positions == 1
        rows = _rows(tmp_path / "desk.jsonl")
        assert any(r["event"] == "paper_buy" for r in rows)

    def test_low_score_vetoes(self, tmp_path, monkeypatch):
        monkeypatch.setattr(
            "trading_team.solana_desk.enrich.enrich", lambda *a, **k: {})
        cand = Candidate("M1", "GOOD", "P1", dict(GOOD))
        desk = _desk(tmp_path, [cand], score=0.5)
        s = desk.run_cycle()
        assert s.buys == 0
        rows = _rows(tmp_path / "desk.jsonl")
        assert any(r["event"] == "score_veto" for r in rows)

    def test_risk_runs_before_buys(self, tmp_path, monkeypatch):
        monkeypatch.setattr(
            "trading_team.solana_desk.enrich.enrich", lambda *a, **k: {})
        desk = _desk(tmp_path, [], score=0.9)
        desk.positions["OLD"] = Position("OLD", "T", 1.0, 1.0, 100.0)
        monkeypatch.setattr(desk, "_position_prices", lambda: {"OLD": 0.90})
        s = desk.run_cycle()
        rows = _rows(tmp_path / "desk.jsonl")
        kinds = [r["event"] for r in rows]
        assert kinds.index("risk_exit") < kinds.index("cycle_end")
        assert s.exits == 1

    def test_analyst_error_recorded_not_fatal(self, tmp_path, monkeypatch):
        monkeypatch.setattr(
            "trading_team.solana_desk.enrich.enrich", lambda *a, **k: {})

        class _Err:
            model = "stub"

            def score(self, *a):
                raise LLMRateLimited("429")

        desk = TradingDesk(
            settings=_settings(), desk_log=DeskLog(tmp_path / "d.jsonl"),
            scout=_Scout([Candidate("M1", "GOOD", "P1", dict(GOOD))]),
            analyst=_Err())
        s = desk.run_cycle()
        assert s.analyst_errors == 1 and s.buys == 0
        rows = _rows(tmp_path / "d.jsonl")
        assert any(r["event"] == "analyst_error" for r in rows)
