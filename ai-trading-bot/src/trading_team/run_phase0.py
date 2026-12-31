"""Phase 0 runner.

Two modes:

  selftest   — synthetic seeded data, baseline strategies, NO verdict.
               Verifies the harness end-to-end. Safe to run any time.

  evaluate   — requires a LOCKED pre-registration JSON and authorised
               historical CSV data. Issues PROCEED/STOP vs the locked
               thresholds. Fails closed on any missing field.

Usage:
  python -m trading_team.run_phase0 selftest
  python -m trading_team.run_phase0 evaluate --prereg config/phase0_preregistration.json --data-dir data/historical
"""

from __future__ import annotations

import argparse
import json
import sys
from dataclasses import dataclass
from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path

from .backtest.costs import DEFAULT_COST_MODEL, CostModel, SymbolCosts
from .backtest.walkforward import WalkForwardResult, make_windows, run_walkforward
from .data.csv_provider import CsvProvider
from .data.synthetic import SyntheticProvider
from .models import INSTRUMENTS, Instrument, Timeframe
from .preregistration import PreRegistrationError, load
from .report import Thresholds, build_report
from .strategies import STRATEGY_REGISTRY

REPORTS_DIR = Path(__file__).resolve().parents[2] / "reports"


def _tf(name: str) -> Timeframe:
    try:
        return Timeframe(name.upper())
    except KeyError:
        raise SystemExit(f"Invalid timeframe {name!r}; allowed: H1, H4, D1 (sub-H1 prohibited)")


def _parse_range(s: str) -> tuple[datetime, datetime]:
    a, b = s.split("/")
    f = lambda x: datetime.fromisoformat(x.strip()).replace(tzinfo=timezone.utc)
    return f(a), f(b)


def _cost_model_from_doc(doc: dict, instruments: list[str]) -> CostModel:
    costs = doc["costs"]
    per_symbol = {}
    for sym in instruments:
        if sym not in costs:
            raise SystemExit(
                f"Pre-registration cost model has no entry for {sym} — fail closed."
            )
        c = costs[sym]
        per_symbol[sym] = SymbolCosts(
            spread_points=float(c["spread_points"]),
            commission_per_lot_side=Decimal(str(c["commission_per_lot_side"])),
            slippage_points=float(c["slippage_points"]),
            swap_points_long=Decimal(str(c.get("swap_points_long", "0"))),
            swap_points_short=Decimal(str(c.get("swap_points_short", "0"))),
        )
    return CostModel(
        per_symbol=per_symbol,
        rollover_hour_utc=int(costs.get("rollover_hour_utc", 22)),
    )


def _run_all(
    provider,
    symbols: list[str],
    instruments: dict[str, Instrument],
    timeframe: Timeframe,
    strategy_cls,
    search_space: dict[str, list],
    cost_model: CostModel,
    risk_per_trade: float,
    start: datetime,
    end: datetime,
    is_days: int,
    oos_days: int,
    step_days: int,
) -> list[WalkForwardResult]:
    from .backtest.engine import RunConfig

    windows = make_windows(start, end, is_days, oos_days, step_days)
    if not windows:
        raise SystemExit(
            f"Date span {start.date()}→{end.date()} fits zero walk-forward windows "
            f"({is_days}d IS + {oos_days}d OOS). Check ranges."
        )
    cfg = RunConfig(risk_per_trade=risk_per_trade)
    results = []
    for sym in symbols:
        inst = instruments.get(sym)
        if inst is None:
            raise SystemExit(f"Unknown instrument {sym!r} — not in registry (fail closed).")
        results.append(
            run_walkforward(
                provider, sym, inst, timeframe, strategy_cls, search_space,
                cost_model, cfg, windows, start=start, end=end,
            )
        )
    return results


def cmd_selftest(args) -> int:
    """Harness verification on synthetic data. Issues NO verdict."""
    provider = SyntheticProvider(seed=args.seed)
    symbols = ["EURUSD", "XAUUSD"]
    start = datetime(2022, 1, 3, tzinfo=timezone.utc)
    end = datetime(2024, 1, 2, tzinfo=timezone.utc)
    strategy_cls = STRATEGY_REGISTRY["baseline_donchian_breakout"]
    search_space = {"lookback": [10, 20, 40], "atr_mult": [1.5, 2.0, 2.5]}

    results = _run_all(
        provider, symbols, INSTRUMENTS, Timeframe.H4, strategy_cls, search_space,
        DEFAULT_COST_MODEL, risk_per_trade=0.01,
        start=start, end=end, is_days=270, oos_days=90, step_days=90,
    )
    combos = 1
    for v in search_space.values():
        combos *= len(v)

    report = build_report(
        mode="SELFTEST",
        data_source_label="synthetic-seeded (deterministic, not market data)",
        results=results,
        combos_per_window=combos,
        thresholds=None,
        extra_notes=[
            "Synthetic provider: seeded random walk — deterministic, reproducible.",
            "Cost model: placeholder assumptions in DEFAULT_COST_MODEL (docs note).",
            "No user strategy hypothesis has been evaluated — baseline exerciser only.",
            f"Random seed: {args.seed}",
        ],
    )
    REPORTS_DIR.mkdir(exist_ok=True)
    out = REPORTS_DIR / "phase0_selftest.md"
    out.write_text(report, encoding="utf-8")
    print(report)
    print(f"\nReport written to {out}")
    return 0


def cmd_evaluate(args) -> int:
    """Locked-gate evaluation on authorised CSV data. Issues PROCEED/STOP."""
    try:
        prereg = load(args.prereg)
    except PreRegistrationError as e:
        print(f"PRE-REGISTRATION GATE — REFUSED\n{e}", file=sys.stderr)
        return 2
    doc = prereg.doc

    symbols = [s.strip() for s in doc["strategy"]["instruments"]]
    strategy_key = doc["strategy"]["strategy_key"]
    strategy_cls = STRATEGY_REGISTRY.get(strategy_key)
    if strategy_cls is None:
        print(f"Unknown strategy_key {strategy_key!r}; registered: {list(STRATEGY_REGISTRY)}",
              file=sys.stderr)
        return 2

    tf = _tf(doc["strategy"]["timeframe"])
    is_start, is_end = _parse_range(doc["data"]["in_sample_range"])
    oos_start, oos_end = _parse_range(doc["data"]["out_of_sample_range"])
    if oos_start < is_end:
        print("Pre-registration §3.4 violated: OOS range overlaps IS range.", file=sys.stderr)
        return 2

    cost_model = _cost_model_from_doc(doc, symbols)
    th = doc["thresholds"]
    thresholds = Thresholds(
        min_expectancy_r=float(th["min_expectancy_r"]),
        min_profit_factor=float(th["min_profit_factor"]),
        max_drawdown_pct=float(th["max_drawdown_pct"]),
        min_oos_trades=int(th["min_oos_trades"]),
        min_oos_windows_profitable_pct=float(th["min_oos_windows_profitable_pct"]),
    )
    wf = doc["walkforward"]
    provider = CsvProvider(args.data_dir)

    # Interpretation (documented): rolling WF windows are generated across
    # the whole declared span [in_sample_range.start, out_of_sample_range.end];
    # each window's own IS/OOS blocks never overlap.
    try:
        results = _run_all(
            provider, symbols, INSTRUMENTS, tf, strategy_cls,
            doc["search_space"]["parameters"], cost_model,
            risk_per_trade=float(doc.get("sizing", {}).get("risk_per_trade", 0.01)),
            start=is_start, end=oos_end,
            is_days=int(wf["in_sample_days"]), oos_days=int(wf["oos_days"]),
            step_days=int(wf["step_days"]),
        )
    except FileNotFoundError as e:
        print(f"DATA GATE — REFUSED\n{e}", file=sys.stderr)
        return 2
    combos = 1
    for v in doc["search_space"]["parameters"].values():
        combos *= len(v)

    report = build_report(
        mode="EVALUATION",
        data_source_label=f"csv:{args.data_dir} (source: {doc['data']['source']})",
        results=results,
        combos_per_window=combos,
        thresholds=thresholds,
        extra_notes=[
            f"Pre-registration: {prereg.path} sha256:{prereg.raw_hash} "
            f"locked {doc['signoff']['date_locked_utc']} by {doc['signoff']['name']}",
            "Rolling WF interpretation: window IS/OOS blocks never overlap; "
            "declared ranges bound the total span.",
            f"Multiple-testing disclosure: {combos} combos per window x "
            f"{len(results[0].windows) if results else 0} windows = "
            f"{results[0].total_combos_tested if results else 0} IS runs; "
            "selection bias is real and disclosed.",
        ],
    )
    REPORTS_DIR.mkdir(exist_ok=True)
    out = REPORTS_DIR / f"phase0_evaluation_{datetime.now(timezone.utc):%Y%m%dT%H%M%SZ}.md"
    out.write_text(report, encoding="utf-8")
    print(report)
    print(f"\nReport written to {out}")
    return 0


def main() -> int:
    ap = argparse.ArgumentParser(prog="run_phase0")
    sub = ap.add_subparsers(dest="cmd", required=True)
    st = sub.add_parser("selftest", help="synthetic-data harness check (no verdict)")
    st.add_argument("--seed", type=int, default=42)
    st.set_defaults(fn=cmd_selftest)
    ev = sub.add_parser("evaluate", help="locked-gate evaluation on authorised CSV data")
    ev.add_argument("--prereg", required=True)
    ev.add_argument("--data-dir", required=True)
    ev.set_defaults(fn=cmd_evaluate)
    args = ap.parse_args()
    return args.fn(args)


if __name__ == "__main__":
    sys.exit(main())
