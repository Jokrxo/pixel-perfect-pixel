"""Go-live pre-flight gate — fail-closed.

Evaluates whether EXECUTION_MODE=live / LIVE_TRADING_ENABLED=true is
SAFE to request. This module never sets anything — it only reports
GO / NO-GO with per-item reasons. Any unreadable input => BLOCKED
(that item), not an exception.

Conditions (ALL must pass):
  a) demo FILL_CONFIRMED >= 10 AND UNPROTECTED == 0   (accuracy_audit)
  b) rollover-window spreads reconciled vs 21pt peak   (accuracy_audit)
  c) >= 5 valid real-provider advisory rows            (accuracy_audit)
  d) attached MT5 terminal is a LIVE account (not demo) AND
     XAUUSD passes symbol/lot validation               (MetaTrader5 API)
  e) GO_LIVE_OPERATOR_CONFIRMED=true set out-of-band   (env; never set by tooling)

CLI: PYTHONPATH=src python -m trading_team.live_preflight
Exit 0 = GO, 2 = NO-GO (always the expected answer today).
"""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]


def _env_true(name: str) -> bool:
    return os.environ.get(name, "").strip().lower() == "true"


def check_audit() -> list[dict]:
    """Items a-c from the demo accuracy audit. Missing audit => all BLOCKED."""
    try:
        from .forwardtest.accuracy_audit import audit
        a = audit()
    except Exception as e:
        return [{"id": k, "ok": False, "detail": f"audit unreadable: {e}"}
                for k in ("demo_fills", "rollover_spreads", "real_advisory")]

    g = a["gates"]
    return [
        {"id": "demo_fills", "ok": g["fills>=10"] and g["unprotected==0"],
         "detail": f"FILL_CONFIRMED={a['fills']} (need >=10), "
                   f"UNPROTECTED={a['unprotected']} (need 0, with fills present)"},
        {"id": "rollover_spreads", "ok": g["rollover_spreads_reconciled"],
         "detail": f"spread rows={len(a['spreads_observed'])}, "
                   f"rollover over-21pt={a['rollover_over_peak']}"},
        {"id": "real_advisory", "ok": g["real_advisory_quality_evaluated"],
         "detail": f"valid real-provider advisory rows={a['advisory_real_valid']} (need >=5)"},
    ]


def check_mt5_live() -> dict:
    """Item d: attached terminal is a LIVE account with valid XAUUSD."""
    try:
        import MetaTrader5 as mt5
    except ImportError:
        return {"id": "mt5_live_account", "ok": False,
                "detail": "MetaTrader5 package unavailable"}
    try:
        if not mt5.initialize():
            return {"id": "mt5_live_account", "ok": False,
                    "detail": f"mt5.initialize() failed: {mt5.last_error()}"}
        acc = mt5.account_info()
        if acc is None:
            return {"id": "mt5_live_account", "ok": False,
                    "detail": "no account attached"}
        mode = {0: "DEMO", 1: "CONTEST", 2: "REAL"}.get(acc.trade_mode, "?")
        if acc.trade_mode != 2:
            return {"id": "mt5_live_account", "ok": False,
                    "detail": f"attached account is {mode} "
                              f"(login {acc.login}, server {acc.server}) — not REAL"}
        sym = mt5.symbol_info("XAUUSD")
        if sym is None:
            return {"id": "mt5_live_account", "ok": False,
                    "detail": "XAUUSD not visible on this account"}
        if sym.volume_min <= 0:
            return {"id": "mt5_live_account", "ok": False,
                    "detail": f"invalid volume_min={sym.volume_min}"}
        return {"id": "mt5_live_account", "ok": True,
                "detail": f"REAL account {acc.login}@{acc.server}, "
                          f"XAUUSD min_lot={sym.volume_min}"}
    except Exception as e:
        return {"id": "mt5_live_account", "ok": False, "detail": str(e)}
    finally:
        try:
            mt5.shutdown()
        except Exception:
            pass


def check_operator_flag() -> dict:
    ok = _env_true("GO_LIVE_OPERATOR_CONFIRMED")
    return {"id": "operator_confirmed", "ok": ok,
            "detail": "GO_LIVE_OPERATOR_CONFIRMED=true" if ok
            else "unset — operator must set it out-of-band after reviewing this report"}


def check() -> dict:
    items = check_audit() + [check_mt5_live(), check_operator_flag()]
    return {
        "checked_at": __import__("datetime").datetime.now(
            __import__("datetime").timezone.utc).isoformat(),
        "verdict": "GO" if all(i["ok"] for i in items) else "NO-GO",
        "items": items,
        "note": "This check never enables anything. GO only means the "
                "preconditions are met — the operator still flips the "
                "env flags manually.",
    }


def main() -> int:
    r = check()
    print(json.dumps(r, indent=2))
    print(f"\nGO-LIVE PRE-FLIGHT: {r['verdict']}")
    return 0 if r["verdict"] == "GO" else 2


if __name__ == "__main__":
    raise SystemExit(main())
