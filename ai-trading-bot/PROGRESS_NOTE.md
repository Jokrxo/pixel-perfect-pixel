# AI Trading Team — backend progress snapshot (vendored)

This directory vendors the `ai-trading-bot` backend repo at commit
`a90a07b` (branch `main` of Jokrxo/ai-trading-bot) for review alongside the
web application. Source of truth remains the `ai-trading-bot` repo.

## Status snapshot (2026-12-31)
- Phase 0 harness: complete — engine, costs, walk-forward, locked prereg gate
- Phase 0 verdicts (real H1 data): EURUSD STOP; XAUUSD PROCEED (v4, net of
  commission: +0.115R, PF 1.233, 6.3% maxDD, 8/12 windows)
- Phase 1 foundation: complete — 18-table schema + alembic, spend ledger
  ($5/day, $25/phase caps, fail-closed), orchestrator skeleton
- Phase 2: BLOCKED pending MT5 demo spec parity + user sign-off
- Guards: EXECUTION_MODE=simulation, LIVE_TRADING_ENABLED=false,
  BROKER_ADAPTER=simulation; zero LLM spend to date
- 42 tests passing (pytest)
