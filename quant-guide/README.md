# Quant guide

Code and notes from the **Claude Trading Guide**: a workflow for using a language
model to build, attack and validate trading strategies without fooling yourself.

The same content is available in the app at **/quant-guide** (sidebar → *Quant guide*).

| File | What it is |
| --- | --- |
| `claude-trading-guide.md` | The guide itself, cleaned up from the original text file |
| `quant_toolkit.py` | All six code samples assembled into one importable module |
| `demo.py` | Smoke test: runs every tool on synthetic random-walk data |
| `requirements.txt` | `numpy`, `pandas`, `scipy` |

## Run it

```sh
cd quant-guide
pip install -r requirements.txt
python demo.py
```

On pure noise the pipeline should reject the "strategy" — the demo shows a respectable
in-sample Sharpe, a `REJECT` from the deflated Sharpe, and only about half the
walk-forward folds positive. That is the guide working as intended.

## Deviations from the guide's code

`quant_toolkit.py` matches the guide except for one fix:

- **`metrics()` gained a `min_obs` argument** (default 100, as published).
  `walk_forward()` uses 60-day test folds by default, which is below the hard-coded
  100-observation minimum, so every fold returned `{'error': 'insufficient_data'}` and
  `df['sharpe']` raised a `KeyError`. `walk_forward()` now passes `min_obs=min(30, test_days)`.

## Caveats worth knowing (unchanged from the guide)

- **`deflated_sharpe`** takes an *annualized* Sharpe but multiplies by `sqrt(n_obs - 1)` of
  *daily* observations, and its expected-maximum term assumes unit variance across trials.
  The Bailey & López de Prado formula expects a per-period Sharpe and scales by the
  variance of trial Sharpes. Treat the output as a rough screen, not an exact p-value.
- **`fee_bps`** is labelled round-trip but is charged on every unit of turnover (each side),
  so a true round-trip fee is double counted. Halve it, or relabel it as per-side.
- **Sizing and health-check numbers** (1% risk, 20% position cap, 0.5× Sharpe decay,
  1.5× drawdown) are the guide's examples, not recommendations.

> DYOR. Nothing here is financial advice. All code is illustrative — test it yourself
> before risking capital.
