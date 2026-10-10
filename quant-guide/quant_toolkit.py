"""
Quant toolkit — code from the Claude Trading Guide, assembled into one module.

Roles: backtest engine, metrics, deflated Sharpe, walk-forward, position sizing,
and a live health check. Illustrative only — test before risking capital.

Fixes versus the guide as published (see README.md):
  * metrics(): min_obs argument; walk_forward() passes a fold-sized minimum
  * deflated_sharpe(): works in per-period units, expected max scaled by trial variance
  * Config.fee_bps relabelled per-side (it is charged on every unit of turnover)
"""
import numpy as np
import pandas as pd
from dataclasses import dataclass
from scipy.stats import norm


@dataclass
class Config:
    initial_capital: float = 10_000
    fee_bps: float = 5.0        # per-side exchange fee, charged on every unit of turnover
    slippage_bps: float = 3.0   # crypto spreads are wider than you think
    max_leverage: float = 1.0
    periods_per_year: int = 365 # crypto trades 24/7


def backtest(prices: pd.Series, signal: pd.Series, cfg: Config):
    """
    prices: close prices, datetime index
    signal: target position, -1 to +1, computed from data
            available AT that timestamp
    """
    # THE MOST IMPORTANT LINE IN THIS ARTICLE.
    # You act on the NEXT bar, not the one you just saw.
    position = signal.shift(1).fillna(0).clip(
        -cfg.max_leverage, cfg.max_leverage
    )

    returns = np.log(prices / prices.shift(1)).fillna(0)
    gross = position * returns

    turnover = position.diff().abs().fillna(0)
    costs = turnover * (cfg.fee_bps + cfg.slippage_bps) / 1e4

    net = gross - costs
    equity = cfg.initial_capital * np.exp(net.cumsum())

    return pd.DataFrame({
        'position': position,
        'gross': gross,
        'costs': costs,
        'net': net,
        'equity': equity,
    })


def metrics(net: pd.Series, cfg: Config, min_obs: int = 100):
    r = net.dropna()
    if len(r) < min_obs:
        return {'error': 'insufficient_data'}

    ann_return = r.mean() * cfg.periods_per_year
    ann_vol = r.std() * np.sqrt(cfg.periods_per_year)
    sharpe = ann_return / ann_vol if ann_vol > 0 else 0

    equity = np.exp(r.cumsum())
    peak = equity.cummax()
    dd = (equity - peak) / peak
    max_dd = dd.min()

    # how long you sat underwater — the number that
    # actually decides whether you'd have held on
    underwater = (dd < 0).astype(int)
    longest_dd = underwater.groupby(
        (underwater != underwater.shift()).cumsum()
    ).sum().max()

    return {
        'sharpe': round(sharpe, 2),
        'ann_return': round(ann_return * 100, 1),
        'max_drawdown': round(max_dd * 100, 1),
        'longest_dd_days': int(longest_dd),
        'calmar': round(ann_return / abs(max_dd), 2) if max_dd else 0,
        'n_obs': len(r),
    }



def deflated_sharpe(sharpe, n_trials, n_obs, skew=0.0, kurtosis=3.0,
                    periods_per_year=365, sharpe_var=None):
    """
    sharpe: annualized Sharpe of your BEST strategy
    n_trials: how many variations you tested. Be honest.
    n_obs: number of return observations behind that Sharpe
    sharpe_var: variance of per-period Sharpes across your trials
                (defaults to the pure-noise value, 1 / (n_obs - 1))
    """
    euler = 0.5772156649

    # the test works in per-period units, so de-annualize first
    sr = sharpe / np.sqrt(periods_per_year)
    var = sharpe_var if sharpe_var is not None else 1 / (n_obs - 1)

    # expected max Sharpe from n_trials of pure noise
    if n_trials < 2:
        expected_max = 0.0
    else:
        expected_max = np.sqrt(var) * (
            (1 - euler) * norm.ppf(1 - 1/n_trials)
            + euler * norm.ppf(1 - 1/(n_trials * np.e))
        )

    denom = np.sqrt(
        1 - skew * sr + ((kurtosis - 1) / 4) * sr**2
    )
    dsr = norm.cdf(
        (sr - expected_max) * np.sqrt(n_obs - 1) / denom
    )

    return {
        'deflated_sharpe': round(dsr, 3),
        # reported annualized so it compares with your Sharpe
        'expected_max_from_noise': round(expected_max * np.sqrt(periods_per_year), 2),
        'verdict': 'PASS' if dsr > 0.95 else 'REJECT',
    }


def walk_forward(prices, strategy_fn, cfg,
                 train_days=180, test_days=60):
    """
    strategy_fn(train_prices) -> fitted params
    Optimize on the past, trade the future, roll forward.
    """
    results = []
    i = 0
    while i + train_days + test_days <= len(prices):
        train = prices.iloc[i : i + train_days]
        test = prices.iloc[i + train_days : i + train_days + test_days]

        params = strategy_fn(train)          # fit on train only
        signal = params['signal_fn'](test)   # apply to unseen data
        bt = backtest(test, signal, cfg)

        results.append({
            'start': test.index[0],
            **metrics(bt['net'], cfg, min_obs=min(30, test_days)),
        })
        i += test_days

    df = pd.DataFrame(results)
    return {
        'folds': df,
        'mean_sharpe': round(df['sharpe'].mean(), 2),
        'positive_folds': f"{(df['sharpe'] > 0).sum()}/{len(df)}",
        'worst_fold': round(df['sharpe'].min(), 2),
    }


def position_size(capital, entry, stop, risk_pct=0.01,
                  max_position_pct=0.20):
    """
    risk_pct: fraction of capital lost if the stop hits
    """
    risk_per_unit = abs(entry - stop)
    if risk_per_unit == 0:
        raise ValueError('stop cannot equal entry')

    units = (capital * risk_pct) / risk_per_unit
    notional = units * entry

    cap = capital * max_position_pct
    if notional > cap:
        units = cap / entry
        notional = cap

    return {
        'units': round(units, 6),
        'notional': round(notional, 2),
        'pct_of_capital': round(notional / capital * 100, 1),
        'loss_if_stopped': round(units * risk_per_unit, 2),
    }


def health_check(live_returns, backtest_metrics, window=30):
    """Run daily. Halt when it fires."""
    recent = live_returns.tail(window)
    live_sharpe = (
        recent.mean() / recent.std() * np.sqrt(365)
        if recent.std() > 0 else 0
    )

    equity = np.exp(live_returns.cumsum())
    dd = (equity.iloc[-1] - equity.cummax().iloc[-1]) / equity.cummax().iloc[-1]

    alerts = []
    if live_sharpe < backtest_metrics['sharpe'] * 0.5:
        alerts.append('SHARPE_DECAY')
    if dd < backtest_metrics['max_drawdown'] / 100 * 1.5:
        alerts.append('DRAWDOWN_EXCEEDED')

    return {
        'live_sharpe': round(live_sharpe, 2),
        'current_dd': round(dd * 100, 1),
        'alerts': alerts,
        'action': 'HALT' if alerts else 'CONTINUE',
    }
