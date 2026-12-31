"""Demo parity check — reconcile MT5 demo Symbol Properties against v4.

Read-only. Compares a filled xauusd_demo_symbol_spec.json against the
cost model the locked v4 pre-registration assumes, and lists every
discrepancy that would require a v5 lock before the forward-test clock
starts. Unfilled fields are UNVERIFIED (fail-closed), never assumed.

Usage:
  python -m trading_team.demo_parity --spec config/xauusd_demo_symbol_spec.json
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path


def load_spec(path: str) -> dict:
    return json.loads(Path(path).read_text(encoding="utf-8"))


def _num(x):
    try:
        return float(x)
    except (TypeError, ValueError):
        return None


def reconcile(spec: dict) -> list[dict]:
    """Return one row per spec field: {field, v4, actual, status}.

    status: MATCH | MISMATCH | UNVERIFIED | INFO (no v4 value to check)
    Non-numeric fields compare as strings ('unknown' v4 is treated as
    no-assumption => INFO, never a crash).
    """
    rows = []
    for field, entry in spec.get("fields", {}).items():
        v4, actual = entry.get("v4_assumption"), entry.get("actual")
        if actual is None:
            status = "UNVERIFIED"
        elif v4 is None or v4 == "unknown":
            status = "INFO"
        elif _num(v4) is not None and _num(actual) is not None:
            status = "MATCH" if float(actual) == float(v4) else "MISMATCH"
        else:
            status = "MATCH" if str(actual) == str(v4) else "MISMATCH"
        rows.append({"field": field, "v4": v4, "actual": actual, "status": status})
    return rows


def v5_checklist(rows: list[dict]) -> list[str]:
    """Structured diff lines for the fields that diverge — the checklist
    a v5 lock must resolve."""
    out = []
    for r in rows:
        if r["status"] == "MISMATCH":
            out.append(f"- [ ] {r['field']}: v4={r['v4']!r} -> actual={r['actual']!r} "
                       "(update v5 cost/spec assumption or justify)")
    return out


def main() -> int:
    ap = argparse.ArgumentParser(prog="demo_parity")
    ap.add_argument("--spec", required=True)
    ap.add_argument("--checklist-out", default=None,
                    help="write the V5 LOCK REQUIRED diff checklist to this path")
    args = ap.parse_args()

    if not Path(args.spec).exists():
        print(f"SPEC GATE - REFUSED: {args.spec} does not exist.\n"
              "Fill a copy of config/xauusd_demo_symbol_spec.template.json from the "
              "MT5 demo Symbol Properties panel (docs/mt5_demo_spec_capture.md).",
              file=sys.stderr)
        return 2
    spec = load_spec(args.spec)
    rows = reconcile(spec)
    w = max(len(r["field"]) for r in rows) + 2
    print(f"Demo spec parity — {spec.get('symbol')} ({spec.get('account_type')})")
    print(f"captured: {spec.get('captured_utc') or 'NOT RECORDED'} by {spec.get('captured_by') or 'unknown'}")
    print("-" * (w + 40))
    mismatches, unverified = [], []
    for r in rows:
        print(f"{r['field']:<{w}} v4={r['v4']!r:<12} actual={r['actual']!r:<12} {r['status']}")
        if r["status"] == "MISMATCH":
            mismatches.append(r["field"])
        elif r["status"] == "UNVERIFIED":
            unverified.append(r["field"])
    print("-" * (w + 40))
    if mismatches:
        print(f"V5 LOCK REQUIRED - {len(mismatches)} field(s) differ from v4:")
        for line in v5_checklist(rows):
            print(f"  {line}")
        if args.checklist_out:
            Path(args.checklist_out).write_text(
                "# V5 lock checklist\n\n" + "\n".join(v5_checklist(rows)) + "\n",
                encoding="utf-8",
            )
            print(f"checklist written to {args.checklist_out}")
    if unverified:
        print(f"UNVERIFIED — {len(unverified)} field(s) still blank: {unverified}")
        return 2
    return 1 if mismatches else 0


if __name__ == "__main__":
    sys.exit(main())
