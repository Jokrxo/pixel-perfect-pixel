# Quant guide

Code and notes from the **Claude Trading Guide**: a workflow for using a language
model to build, attack and validate trading strategies without fooling yourself.

The same content is available in the app at **/quant-guide** (sidebar → *Quant guide*), including a
**Lab** tab with live calculators (deflated Sharpe, losing-streak stress test, position size, kill
condition). The Risk planner also shows the losing-streak stress test for your risk %.

| File | What it is |
| --- | --- |
| `claude-trading-guide.md` | The guide itself, cleaned up from the original text file (code includes the fixes) |
| `source/Claude_Trading_Guide.txt` | The original text file, untouched |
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
in-sample Sharpe, a `REJECT` (about 0.27) from the deflated Sharpe, and only about half the
walk-forward folds positive. That is the guide working as intended.

## Fixes to the guide's code

Running the published samples end to end exposed three problems. All are fixed in
`quant_toolkit.py`, in the Markdown copy, and in the code shown in the app. The untouched
original is kept in `source/Claude_Trading_Guide.txt`.

- **`walk_forward` crashed with its defaults.** It uses 60-day test folds but `metrics()`
  refused anything under 100 observations, so every fold returned
  `{'error': 'insufficient_data'}` and `df['sharpe']` raised a `KeyError`. `metrics()` now takes
  `min_obs` (default still 100) and `walk_forward` passes `min(30, test_days)`.
- **`deflated_sharpe` mixed units.** It combined an annualized Sharpe with daily observation
  counts, and its expected-maximum term assumed unit variance across trials. It now works in
  per-period units (`periods_per_year`, default 365), scales the noise ceiling by the trial
  variance (`sharpe_var`, default `1 / (n_obs - 1)`), and reports the ceiling annualized.
- **`fee_bps` was double counted.** It was labelled round-trip but charged on every unit of
  turnover (each side). It is now documented as a per-side fee.

The browser calculators in the app use the same maths (`src/lib/quant-math.ts`) and were
cross-checked against this module and scipy.

The sizing and health-check numbers (1% risk, 20% position cap, 0.5× Sharpe decay, 1.5×
drawdown) are the guide's examples, not recommendations.

> DYOR. Nothing here is financial advice. All code is illustrative — test it yourself
> before risking capital.
