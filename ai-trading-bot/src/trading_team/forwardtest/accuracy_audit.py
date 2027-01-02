"""Demo-vs-prereg accuracy reconciliation harness — READ-ONLY.

Computes forward-test reconciliation metrics strictly from observed rows
in `forward_test_log.jsonl` and `advisory_log.jsonl`, vs the locked v5
baseline. Produces `reports/demo_accuracy_audit.md`.

GATE: live-migration readiness is NO-GO / PENDING until:
  - FILL_CONFIRMED >= 10
  - UNPROTECTED fills == 0
  - rollover-window spreads reconciled vs 21pt observed peak
  - advisory agreement evaluated on REAL provider rows (stub excluded)

NON-EQUIVALENCE: a passing smoke call or clean plumbing is NOT evidence
of advisory accuracy, demo accuracy, or live-migration readiness.
"""

from __future__ import annotations

import json
import sys
from datetime import datetime, timezone
from pathlib import Path

REPO = Path(__file__).resolve().parents[3]
FT_LOG = REPO / "data" / "forward_test" / "forward_test_log.jsonl"
ADV_LOG = REPO / "data" / "forward_test" / "advisory_log.jsonl"
REPORT = REPO / "reports" / "demo_accuracy_audit.md"

V5 = {
    "expectancy_r": 0.112, "profit_factor": 1.226, "max_dd_pct": 5.8,
    "slippage_points_assumed": 1.0, "spread_typical": 20, "spread_peak_observed": 21,
}
SKIP_BANDS = {"1.5x_atr": 0.012, "2.0x_atr": 0.021}   # $15k / 0.5% risk
ROLLOVER_HOURS = {21, 22, 23}   # UTC window around 22:00 rollover
MIN_FILLS_FOR_GO = 10


def _rows(path: Path) -> list[dict]:
    if not path.exists():
        return []
    return [json.loads(l) for l in path.read_text().splitlines() if l.strip()]


def _hour(ts: str) -> int | None:
    try:
        return datetime.fromisoformat(ts.replace("Z", "+00:00")).hour
    except (ValueError, AttributeError):
        return None


def _is_stub(row: dict) -> bool:
    return "[REPLAY-STUB]" in str(row.get("recommendation", "")) or \
        "fault_injection" in str(row.get("reason", "")) or \
        "injected" in str(row.get("reason", ""))


def audit(ft_path: Path = FT_LOG, adv_path: Path = ADV_LOG) -> dict:
    ft, adv = _rows(ft_path), _rows(adv_path)
    fills = [r for r in ft if r.get("event") == "FILL_CONFIRMED"]
    signals = [r for r in ft if r.get("event") == "SIGNAL"]
    skips = [r for r in ft if r.get("event") == "SKIPPED"]
    unprotected = [r for r in fills if r.get("broker_stop_confirmed") is not True]
    below_min = [r for r in skips if r.get("skip_reason") == "below_min_lot"]

    slips = [r["slippage_points"] for r in fills if r.get("slippage_points") is not None]
    spreads = [r["observed_spread_points"] for r in ft
               if r.get("observed_spread_points") is not None]
    rollover_rows = [r for r in ft
                     if (h := _hour(r.get("ts_utc", ""))) in ROLLOVER_HOURS
                     and r.get("observed_spread_points") is not None]
    rollover_over = [r for r in rollover_rows
                     if r["observed_spread_points"] > V5["spread_peak_observed"]]

    adv_rows = [r for r in adv if r.get("event") == "ADVISORY"]
    stub_rows = [r for r in adv_rows if _is_stub(r)]
    real_rows = [r for r in adv_rows if not _is_stub(r)]
    real_ok = [r for r in real_rows
               if str(r.get("recommendation", "")).startswith(("APPROVE", "VETO", "HOLD"))]
    errors = [r for r in adv if r.get("event") == "ADVISORY_ERROR"]
    refusals = [r for r in adv if r.get("event") == "ADVISORY_REFUSED"]
    no_trades = [r for r in adv if r.get("event") == "NO_TRADE"]

    total_intents = len(signals) + len(fills) + len(skips)
    skip_share = len(below_min) / total_intents if total_intents else None

    gates = {
        "fills>=10": len(fills) >= MIN_FILLS_FOR_GO,
        "unprotected==0": len(unprotected) == 0 and len(fills) > 0,
        "rollover_spreads_reconciled": len(spreads) > 0 and len(rollover_over) == 0,
        "real_advisory_quality_evaluated": len(real_ok) >= 5,
    }
    verdict = "GO" if all(gates.values()) else "NO-GO / PENDING"

    return {
        "generated_utc": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "fills": len(fills), "signals": len(signals),
        "skips_total": len(skips), "below_min_lot": len(below_min),
        "unprotected": len(unprotected),
        "signal_to_fill_parity": (len(fills) / len(signals)) if signals else None,
        "skip_share": skip_share, "skip_bands": SKIP_BANDS,
        "slippage_observed": slips, "slippage_assumed": V5["slippage_points_assumed"],
        "spreads_observed": spreads, "spread_peak_assumed": V5["spread_peak_observed"],
        "rollover_rows": len(rollover_rows), "rollover_over_peak": len(rollover_over),
        "advisory_total": len(adv_rows), "advisory_stub": len(stub_rows),
        "advisory_real": len(real_rows), "advisory_real_valid": len(real_ok),
        "advisory_errors": len(errors), "advisory_refusals": len(refusals),
        "advisory_no_trade": len(no_trades),
        "gates": gates, "verdict": verdict,
    }


def render(stats: dict) -> str:
    g = stats["gates"]
    fmt = lambda b: "PASS" if b else "FAIL"
    return "\n".join([
        "# Demo-vs-v5 accuracy audit (forward-test reconciliation)",
        "",
        f"Generated: {stats['generated_utc']} | baseline: prereg v5 "
        "(+0.112R, PF 1.226, 5.8% maxDD, 20pt spread, $0 comm, swaps -12.6/-4.6)",
        "",
        "## Observed stream metrics",
        f"- FILL_CONFIRMED: {stats['fills']} | SIGNAL: {stats['signals']} | "
        f"signal-to-fill parity: {stats['signal_to_fill_parity']}",
        f"- SKIPPED: {stats['skips_total']} (below_min_lot {stats['below_min_lot']}) | "
        f"skip share: {stats['skip_share']} vs bands {stats['skip_bands']}",
        f"- slippage observed: {stats['slippage_observed']} "
        f"(v5 assumed {stats['slippage_assumed']}pt)",
        f"- spreads observed: {stats['spreads_observed']} "
        f"(peak assumed {stats['spread_peak_assumed']}pt) | "
        f"rollover-window rows: {stats['rollover_rows']} "
        f"over-peak: {stats['rollover_over_peak']}",
        f"- UNPROTECTED fills: {stats['unprotected']}",
        "",
        "## Advisory stream (separate log)",
        f"- ADVISORY rows: {stats['advisory_total']} "
        f"(stub {stats['advisory_stub']} | real-provider {stats['advisory_real']}, "
        f"valid {stats['advisory_real_valid']})",
        f"- ADVISORY_ERROR: {stats['advisory_errors']} | NO_TRADE: "
        f"{stats['advisory_no_trade']} | ADVISORY_REFUSED: {stats['advisory_refusals']}",
        "",
        "## Live-migration gate",
        f"- FILL_CONFIRMED >= 10: {fmt(g['fills>=10'])}",
        f"- UNPROTECTED == 0 (with fills present): {fmt(g['unprotected==0'])}",
        f"- rollover spreads reconciled vs 21pt peak: "
        f"{fmt(g['rollover_spreads_reconciled'])}",
        f"- real (non-stub) advisory quality evaluated (>=5 valid rows): "
        f"{fmt(g['real_advisory_quality_evaluated'])}",
        f"- **GATE VERDICT: {stats['verdict']}**",
        "",
        "## Non-equivalence disclaimer",
        "- A 1-call smoke pass proves CONNECTIVITY ONLY — not advisory",
        "  accuracy, not demo accuracy, not live-migration readiness.",
        "- App-side $5/day + $25/phase caps do NOT replace upstream NVIDIA",
        "  billing limits, D-03 key revocation, or separate live",
        "  ThinkMarkets contract/commission verification.",
        "- A zero-fill log is a blank test — nothing is proven yet.",
    ]) + "\n"


def main() -> int:
    stats = audit()
    REPORT.write_text(render(stats), encoding="utf-8")
    print(render(stats))
    print(f"report: {REPORT}")
    return 0 if stats["verdict"] == "GO" else 2


if __name__ == "__main__":
    sys.exit(main())
