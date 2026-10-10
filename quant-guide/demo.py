"""Smoke test: run every tool in the toolkit on synthetic random-walk data."""
import numpy as np
import pandas as pd

from quant_toolkit import (
    Config, backtest, metrics, deflated_sharpe,
    walk_forward, position_size, health_check,
)

rng = np.random.default_rng(7)
idx = pd.date_range("2022-01-01", periods=900, freq="D")
prices = pd.Series(100 * np.exp(np.cumsum(rng.normal(0, 0.02, len(idx)))), index=idx)
cfg = Config()


def momentum_signal(p: pd.Series, lookback: int = 20) -> pd.Series:
    return np.sign(p.pct_change(lookback)).fillna(0)


bt = backtest(prices, momentum_signal(prices), cfg)
m = metrics(bt["net"], cfg)
print("metrics         ", m)
print("deflated sharpe ", deflated_sharpe(m["sharpe"], n_trials=80, n_obs=m["n_obs"]))


def fit(train: pd.Series):
    best = max((10, 20, 40), key=lambda lb: backtest(train, momentum_signal(train, lb), cfg)["net"].sum())
    return {"signal_fn": lambda test: momentum_signal(test, best)}


wf = walk_forward(prices, fit, cfg)
print("walk-forward    ", {k: v for k, v in wf.items() if k != "folds"})
print("position size   ", position_size(10_000, entry=100, stop=95))
print("health check    ", health_check(bt["net"], m))
