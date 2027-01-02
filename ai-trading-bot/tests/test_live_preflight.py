import pytest

from trading_team import live_preflight as lp


class TestPreflight:
    def test_nogo_when_audit_empty_and_flag_unset(self, monkeypatch):
        monkeypatch.delenv("GO_LIVE_OPERATOR_CONFIRMED", raising=False)
        r = lp.check()
        assert r["verdict"] == "NO-GO"
        by_id = {i["id"]: i["ok"] for i in r["items"]}
        assert by_id["demo_fills"] is False
        assert by_id["operator_confirmed"] is False
        # advisory gate may legitimately pass (real rows exist)
        assert "real_advisory" in by_id

    def test_operator_flag_item_reflects_env(self, monkeypatch):
        monkeypatch.setenv("GO_LIVE_OPERATOR_CONFIRMED", "true")
        assert lp.check_operator_flag()["ok"] is True
        monkeypatch.delenv("GO_LIVE_OPERATOR_CONFIRMED")
        assert lp.check_operator_flag()["ok"] is False

    def test_mt5_item_blocks_when_no_live_account(self):
        item = lp.check_mt5_live()
        assert item["id"] == "mt5_live_account"
        # On this machine MT5 is absent or demo-only — must never return ok=True
        # unless a REAL account is actually attached.
        if item["ok"]:
            pytest.skip("a REAL MT5 account is attached — live check legitimately passed")
        assert item["detail"]

    def test_audit_items_use_gates(self, monkeypatch):
        fake = {"gates": {"fills>=10": True, "unprotected==0": True,
                          "rollover_spreads_reconciled": True,
                          "real_advisory_quality_evaluated": True},
                "fills": 10, "unprotected": 0, "spreads_observed": [20, 21],
                "rollover_over_peak": 0, "advisory_real_valid": 6}
        monkeypatch.setattr(
            "trading_team.forwardtest.accuracy_audit.audit", lambda *a, **k: fake)
        items = lp.check_audit()
        assert all(i["ok"] for i in items)

    def test_audit_unreadable_blocks_not_crashes(self, monkeypatch):
        def boom(*a, **k):
            raise RuntimeError("no logs")
        monkeypatch.setattr(
            "trading_team.forwardtest.accuracy_audit.audit", boom)
        items = lp.check_audit()
        assert len(items) == 3 and not any(i["ok"] for i in items)
