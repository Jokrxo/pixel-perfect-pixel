# AI Trading Team — prototype

Decision-support and deterministic risk-control system for Forex, Gold and
Indices. **Simulation + attended (human-confirmed) execution only — there is no
live or automated broker execution path in this codebase.**

Authoritative spec: `AI_Trading_Team_Devin_Prompt_v2.2` (31 Dec 2026), which
supersedes the 26 Dec handover. Key facts it establishes:

- ThinkMarkets confirmed **no programmatic interface and no unattended
  execution** on ThinkTrader → `ThinkTraderBrokerAdapter` is cancelled.
- ChelseaAI/MCP is conversational only → advisory text output, never code.
- Playwright removed from the programme. MT4/MT5 prohibited and discontinued.
- Three agents (Phase 2+): Coordinator, Market Analyst, Red-Team Reviewer —
  all on trial vs `RULES_ONLY` mode.
- **Phase 0 is a binding kill gate**: a strategy must prove positive expectancy
  net of costs, out-of-sample, before any further engineering.

## Current status: Phase 0 + Phase 1 built

**Phase 0** (harness + kill gate): backtest engine, cost model, walk-forward
protocol, report generator, locked pre-registration gate. The evaluation
itself **cannot run** until the user completes and locks
`config/phase0_preregistration.template.json` and supplies authorised
historical CSV data.

**Phase 1** (core foundation): pinned env, config/env separation, secrets via
`.env` (gitignored), the 17-table PostgreSQL schema + Alembic baseline
migration, structured JSON logging, the API spend ledger with hard
daily/phase caps, and the agent orchestration skeleton with
`decision_mode` (`RULES_ONLY` / `AGENTS_ENABLED`).

## Database

PostgreSQL via Docker is the target. Until it's ready:

```bash
# .env
DATABASE_URL=sqlite:///dev.db        # documented local equivalent
```

Then:

```bash
alembic upgrade head                  # runs the baseline migration
# or the app bootstraps sqlite via init_db() automatically
```

SQLite is refused in `APP_ENV=production`.

The backtest harness, cost model, walk-forward protocol, report generator and
the locked pre-registration gate are implemented and tested. The evaluation
itself **cannot run** until the user completes and locks
`config/phase0_preregistration.template.json` (strategy hypothesis, authorised
data source, cost model, thresholds) and supplies the historical CSV data.

## Layout

```
src/trading_team/
  models.py            typed domain models (Bar, Signal, Trade, Instrument)
  config.py            env/secrets loading (.env, gitignored)
  data/                provider-neutral market data
    provider.py        MarketDataProvider protocol + bar validation
    synthetic.py       seeded deterministic generator (TESTS ONLY)
    csv_provider.py    authorised historical CSV loader
  strategies/          rules-only strategies (baselines, clearly labelled)
  backtest/
    costs.py           spread / commission / slippage / swap model
    engine.py          event-driven engine (no look-ahead, mandatory SL)
    metrics.py         expectancy, profit factor, drawdown, streaks
    walkforward.py     rolling IS/OOS protocol
  preregistration.py   locked-document loader — fails closed
  report.py            markdown report + PROCEED/STOP verdict
  run_phase0.py        CLI entry point
config/
  phase0_preregistration.template.json   ← user fills + locks this
docs/
  broker_capability_record.md   ThinkMarkets response (verbatim)
  risk_register.md              open decisions, deviations, risks
  future_adapter_guide.md       docs only — no adapter implementation
tests/                          pytest suite
reports/                        generated reports (evidence)
```

## Setup

```bash
python -m venv .venv          # requires Python 3.12 (pinned, see pyproject.toml)
.venv/Scripts/pip install -r requirements.txt -r requirements-dev.txt   # Windows
cp .env.example .env          # then fill in secrets — never commit .env
```

## Run

```bash
# Harness verification on synthetic data (no verdict, always safe):
PYTHONPATH=src .venv/Scripts/python -m trading_team.run_phase0 selftest

# Real evaluation — REFUSES unless the pre-registration is complete + LOCKED:
PYTHONPATH=src .venv/Scripts/python -m trading_team.run_phase0 evaluate \
    --prereg config/phase0_preregistration.json --data-dir data/historical

# Tests:
.venv/Scripts/python -m pytest
```

## CSV data format (authorised exports only)

`data/historical/<SYMBOL>_<TIMEFRAME>.csv`, e.g. `EURUSD_H4.csv`:

```
timestamp,open,high,low,close
2023-01-02T00:00:00Z,1.0700,1.0715,1.0695,1.0710
```

UTC timestamps, ascending. The source and licence must be declared in the
locked pre-registration §3.

## Hard rules honoured here

- Signals fill at the **next bar's open**; strategies receive only closed bars
  (sliced history) — no look-ahead is possible by construction.
- Every entry requires a broker-side stop-loss; signals without one are
  rejected and counted.
- Both SL and TP inside one bar ⇒ the stop is assumed hit (worst case).
- `evaluate` fails closed on any missing/blank pre-registration field.
- Every run is reported, including losers — no cherry-picking.
- Phase 0 is rules-only: **zero LLM calls** (v2.2 §8.6).
