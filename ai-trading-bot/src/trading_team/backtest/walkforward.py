"""Walk-forward / out-of-sample protocol.

For each rolling window: optimise the declared search space on the
in-sample (IS) slice, then evaluate the selected parameters on the
out-of-sample (OOS) slice. Only OOS trades count toward the verdict.

Rules honoured:
- Parameter search space is supplied externally (pre-registered).
- Every run's trades are retained for the report — nothing is dropped.
- IS selection metric is declared, not tuned after the fact.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timedelta
from decimal import Decimal

from ..data.provider import MarketDataProvider, validate_bars
from ..models import Bar, EquityPoint, Instrument, Timeframe, Trade
from .costs import CostModel
from .engine import RunConfig, RunResult, param_grid, run_backtest
from .metrics import Metrics, compute_metrics


@dataclass(frozen=True)
class Window:
    index: int
    is_start: datetime
    is_end: datetime
    oos_start: datetime
    oos_end: datetime


def make_windows(
    start: datetime,
    end: datetime,
    in_sample_days: int,
    oos_days: int,
    step_days: int,
) -> list[Window]:
    windows: list[Window] = []
    idx = 0
    is_start = start
    while True:
        is_end = is_start + timedelta(days=in_sample_days)
        oos_start = is_end
        oos_end = oos_start + timedelta(days=oos_days)
        if oos_end > end:
            break
        windows.append(Window(idx, is_start, is_end, oos_start, oos_end))
        idx += 1
        is_start += timedelta(days=step_days)
    return windows


@dataclass
class WindowResult:
    window: Window
    best_params: dict
    is_metrics: Metrics
    oos_result: RunResult
    combos_tested: int
    combos_with_trades: int


@dataclass
class WalkForwardResult:
    symbol: str
    strategy_name: str
    windows: list[WindowResult] = field(default_factory=list)
    data_issues: list = field(default_factory=list)

    @property
    def oos_trades(self) -> list[Trade]:
        return [t for w in self.windows for t in w.oos_result.trades]

    @property
    def total_combos_tested(self) -> int:
        return sum(w.combos_tested for w in self.windows)

    def oos_metrics(self) -> Metrics:
        running = Decimal("10000")
        curve = [EquityPoint(self.windows[0].window.is_start, running, 0)] if self.windows else []
        for w in self.windows:
            for t in w.oos_result.trades:
                running += t.pnl
                curve.append(EquityPoint(t.exit_time, running, 0))
        return compute_metrics(
            self.oos_trades,
            curve,
            skipped=sum(w.oos_result.skipped_signals for w in self.windows),
            rejected=sum(w.oos_result.rejected_signals for w in self.windows),
            expired=sum(w.oos_result.expired_signals for w in self.windows),
            skipped_position_overlap=sum(
                w.oos_result.skipped_position_overlap for w in self.windows
            ),
            skipped_below_min_lot=sum(
                w.oos_result.skipped_below_min_lot for w in self.windows
            ),
        )


def run_walkforward(
    provider: MarketDataProvider,
    symbol: str,
    instrument: Instrument,
    timeframe: Timeframe,
    strategy_cls,
    search_space: dict[str, list],
    cost_model: CostModel,
    run_cfg: RunConfig,
    windows: list[Window],
    selection: str = "expectancy_r",
    min_is_trades: int = 5,
    start: datetime | None = None,
    end: datetime | None = None,
) -> WalkForwardResult:
    """Run the full protocol for one symbol. `selection` is the IS
    objective: 'expectancy_r' or 'profit_factor'."""
    result = WalkForwardResult(symbol=symbol, strategy_name=strategy_cls.name)
    all_bars, issues = validate_bars(
        provider.get_bars(symbol, timeframe, start, end), timeframe
    )
    result.data_issues = issues
    combos = param_grid(search_space)

    def _slice(bars: list[Bar], a: datetime, b: datetime) -> list[Bar]:
        return [x for x in bars if a <= x.timestamp < b]

    def _select(results: list[tuple[dict, RunResult]]) -> dict:
        def key(r):
            m = compute_metrics(r[1].trades, r[1].equity_curve)
            if m.n_trades < min_is_trades:
                return (float("-inf"),)
            v = m.expectancy_r if selection == "expectancy_r" else (m.profit_factor or 0.0)
            return (v if v is not None else float("-inf"),)

        return max(results, key=key)[0]

    for w in windows:
        is_bars = _slice(all_bars, w.is_start, w.is_end)
        oos_bars = _slice(all_bars, w.oos_start, w.oos_end)

        is_results = []
        for params in combos:
            strat = strategy_cls(**params)
            res = run_backtest(is_bars, instrument, strat, cost_model, run_cfg)
            is_results.append((params, res))
        best = _select(is_results)
        best_metrics = compute_metrics(
            next(r for p, r in is_results if p == best).trades,
            next(r for p, r in is_results if p == best).equity_curve,
        )
        oos_res = run_backtest(
            oos_bars, instrument, strategy_cls(**best), cost_model,
            RunConfig(
                initial_equity=run_cfg.initial_equity,
                risk_per_trade=run_cfg.risk_per_trade,
                leverage=run_cfg.leverage,
                window_tag=f"OOS:w{w.index}",
            ),
        )
        result.windows.append(
            WindowResult(
                window=w,
                best_params=best,
                is_metrics=best_metrics,
                oos_result=oos_res,
                combos_tested=len(combos),
                combos_with_trades=sum(1 for _, r in is_results if r.trades),
            )
        )
    return result
