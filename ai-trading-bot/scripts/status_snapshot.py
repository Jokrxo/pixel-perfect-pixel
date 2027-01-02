"""Generate reports/status_snapshot.json — read-only desk status for the web frontend.

Read-only: collects the audit verdict, go-live pre-flight items, test
count, spend-ledger totals, and MT5 attachment state. No secrets are
emitted (account details are masked/absent by design).

Usage:
    PYTHONPATH=src python scripts/status_snapshot.py
"""

from __future__ import annotations

import json
import subprocess
import sys
from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
OUT = REPO / "reports" / "status_snapshot.json"


def _pytest_count() -> int | None:
    try:
        r = subprocess.run(
            [sys.executable, "-m", "pytest", "--collect-only", "-q"],
            cwd=REPO, capture_output=True, text=True, timeout=120)
        total = 0
        for line in r.stdout.splitlines():
            line = line.strip()
            if line.startswith("tests/") and ":" in line:
                total += int(line.rsplit(":", 1)[1].strip())
        if total:
            return total
        for line in r.stdout.splitlines():          # fallback: "N tests collected"
            if "collected" in line:
                return int(line.split()[0])
    except Exception:
        pass
    return None


def _spend() -> dict:
    try:
        sys.path.insert(0, str(REPO / "src"))
        from sqlalchemy import func, select
        from trading_team.config import get_settings
        from trading_team.db import make_engine, session_scope
        from trading_team.db.models import ApiSpendLedger
        s = get_settings()
        eng = make_engine(s.database_url)
        with session_scope(eng) as sess:
            total = sess.execute(
                select(func.coalesce(func.sum(ApiSpendLedger.estimated_cost_usd), 0))
                .where(ApiSpendLedger.refused.is_(False))).scalar_one()
            rows = sess.execute(
                select(func.count()).select_from(ApiSpendLedger)).scalar_one()
        return {"total_usd": str(Decimal(str(total)).quantize(Decimal("0.000001"))),
                "ledger_rows": rows}
    except Exception as e:
        return {"total_usd": None, "ledger_rows": None, "error": type(e).__name__}


def main() -> int:
    sys.path.insert(0, str(REPO / "src"))
    from trading_team.forwardtest.accuracy_audit import audit
    from trading_team.live_preflight import check as preflight

    a = audit()
    p = preflight()
    head = subprocess.run(["git", "rev-parse", "--short", "HEAD"],
                          cwd=REPO, capture_output=True, text=True).stdout.strip()

    mt5 = next((i for i in p["items"] if i["id"] == "mt5_live_account"), {})
    snapshot = {
        "generated_utc": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "commit": head,
        "accuracy_audit_verdict": a["verdict"],
        "fill_confirmed": a["fills"],
        "unprotected_fills": a["unprotected"],
        "real_advisory_rows_valid": a["advisory_real_valid"],
        "spread_rows_observed": len(a["spreads_observed"]),
        "rollover_over_peak_21pt": a["rollover_over_peak"],
        "go_live_preflight": p["verdict"],
        "preflight_items": p["items"],
        "mt5_state": ("demo-only / no REAL account attached"
                      if not mt5.get("ok") else mt5.get("detail")),
        "tests_collected": _pytest_count(),
        "api_spend": _spend(),
        "read_only": True,
        "badge": "NO-GO / PENDING — demo forward-test fills required; "
                 "live execution disabled",
    }
    OUT.write_text(json.dumps(snapshot, indent=2), encoding="utf-8")
    print(f"wrote {OUT}")
    print(json.dumps({k: snapshot[k] for k in
                      ("commit", "accuracy_audit_verdict", "fill_confirmed",
                       "go_live_preflight", "tests_collected")}, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
