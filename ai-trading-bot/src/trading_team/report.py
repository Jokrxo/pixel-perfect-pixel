"""Phase 0 report + verdict.

Reports every run, including failures (spec §8.3 - a table with only
good runs is a failed deliverable). The verdict compares aggregate OOS
metrics against the locked pre-registered thresholds only.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
from decimal import Decimal

from .backtest.metrics import Metrics, compute_metrics, max_losing_streak
from .backtest.walkforward import WalkForwardResult


@dataclass
class Thresholds:
    min_expectancy_r: float
    min_profit_factor: float
    max_drawdown_pct: float
    min_oos_trades: int
    min_oos_windows_profitable_pct: float


@dataclass
class CriterionResult:
    name: str
    actual: str
    required: str
    passed: bool


def evaluate_verdict(wfr: WalkForwardResult, th: Thresholds) -> tuple[str, list[CriterionResult]]:
    m = wfr.oos_metrics()
    n_windows = len(wfr.windows)
    profitable = sum(1 for w in wfr.windows if sum(t.pnl for t in w.oos_result.trades) > 0)
    share = profitable / n_windows * 100 if n_windows else 0.0

    checks = [
        CriterionResult(
            "Expectancy per OOS trade",
            f"{m.expectancy_r:.3f}R" if m.expectancy_r is not None else "n/a",
            f">= {th.min_expectancy_r}R",
            m.expectancy_r is not None and m.expectancy_r >= th.min_expectancy_r,
        ),
        CriterionResult(
            "Profit factor (OOS)",
            m.profit_factor_display,
            f">= {th.min_profit_factor}",
            m.profit_factor is not None and m.profit_factor >= th.min_profit_factor,
        ),
        CriterionResult(
            "Max drawdown (OOS)",
            f"{m.max_drawdown_pct:.1f}%",
            f"<= {th.max_drawdown_pct}%",
            m.max_drawdown_pct <= th.max_drawdown_pct,
        ),
        CriterionResult(
            "OOS trade count",
            str(m.n_trades),
            f">= {th.min_oos_trades}",
            m.n_trades >= th.min_oos_trades,
        ),
        CriterionResult(
            "Profitable OOS windows",
            f"{share:.0f}% ({profitable}/{n_windows})",
            f">= {th.min_oos_windows_profitable_pct}%",
            share >= th.min_oos_windows_profitable_pct,
        ),
    ]
    verdict = "PROCEED" if all(c.passed for c in checks) else "STOP"
    return verdict, checks


def _fmt_metrics(m: Metrics) -> str:
    er = f"{m.expectancy_r:+.3f}R" if m.expectancy_r is not None else "n/a"
    return (
        f"trades={m.n_trades} wins={m.n_wins} losses={m.n_losses} "
        f"win_rate={m.win_rate:.0%} PF={m.profit_factor_display} "
        f"expectancy={er} ({m.expectancy_money:+.2f}) maxDD={m.max_drawdown_pct:.1f}% "
        f"skipped={m.skipped_signals} "
        f"(overlap={m.skipped_position_overlap} below_min_lot={m.skipped_below_min_lot}) "
        f"rejected={m.rejected_signals} expired={m.expired_signals}"
    )


def build_report(
    mode: str,                       # "SELFTEST" | "EVALUATION"
    data_source_label: str,
    results: list[WalkForwardResult],
    combos_per_window: int,
    thresholds: Thresholds | None,
    extra_notes: list[str] | None = None,
) -> str:
    """Markdown report. In SELFTEST mode no verdict is issued and the
    output is labelled harness verification on synthetic data."""
    now = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    L: list[str] = []
    L.append(f"# Phase 0 Report - {mode}")
    L.append(f"Generated: {now}")
    L.append("")
    if mode == "SELFTEST":
        L.append(
            "> **SYNTHETIC DATA - harness verification only.** This run exercises the "
            "backtest engine end-to-end. No strategy edge is claimed and no PROCEED/STOP "
            "verdict is issued. The real Phase 0 verdict requires a LOCKED pre-registration "
            "and authorised historical data."
        )
    else:
        L.append(f"Data source: {data_source_label}")
    L.append("")

    for wfr in results:
        L.append(f"## {wfr.symbol} - {wfr.strategy_name}")
        L.append(f"Windows: {len(wfr.windows)} | combos tested per window: {combos_per_window} "
                 f"| total IS runs: {wfr.total_combos_tested}")
        if wfr.data_issues:
            kinds = {}
            for i in wfr.data_issues:
                kinds[i.kind] = kinds.get(i.kind, 0) + 1
            L.append(f"Data issues: {kinds}")
        L.append("")
        L.append("| Window | IS range | OOS range | Best params | OOS trades | OOS pnl |")
        L.append("|---|---|---|---|---|---|")
        for w in wfr.windows:
            oos_pnl = sum(t.pnl for t in w.oos_result.trades)
            params = ",".join(f"{k}={v}" for k, v in w.best_params.items())
            L.append(
                f"| w{w.window.index} | {w.window.is_start:%Y-%m-%d}->{w.window.is_end:%Y-%m-%d} "
                f"| {w.window.oos_start:%Y-%m-%d}->{w.window.oos_end:%Y-%m-%d} "
                f"| {params} | {w.oos_result.n_bars} bars / {len(w.oos_result.trades)} "
                f"| {oos_pnl:+.2f} |"
            )
        L.append("")
        m = wfr.oos_metrics()
        L.append(f"**Aggregate OOS:** {_fmt_metrics(m)}")
        L.append(f"Longest losing streak (OOS): {max_losing_streak(wfr.oos_trades)}")
        L.append("")

        if mode == "EVALUATION" and thresholds is not None:
            verdict, checks = evaluate_verdict(wfr, thresholds)
            L.append("| Criterion | Actual | Required | Pass |")
            L.append("|---|---|---|---|")
            for c in checks:
                L.append(f"| {c.name} | {c.actual} | {c.required} | {'YES' if c.passed else 'NO'} |")
            L.append("")
            L.append(f"## VERDICT ({wfr.symbol} {wfr.strategy_name}): **{verdict}**")
            L.append("")

    if extra_notes:
        L.append("## Notes")
        for n in extra_notes:
            L.append(f"- {n}")
        L.append("")

    L.append("---")
    L.append("Every run above is reported, including failures. No result has been "
             "selected, tuned or withheld to meet a target.")
    return "\n".join(L)
