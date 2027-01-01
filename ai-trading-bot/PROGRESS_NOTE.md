# AI Trading Team — backend progress snapshot (vendored)

This directory vendors the `ai-trading-bot` backend repo at commit
`161eae3` (branch `main` of Jokrxo/ai-trading-bot) for review alongside the
web application. Source of truth remains the `ai-trading-bot` repo.

## Status snapshot (2027-01-01)

- Phase 0 locked + evaluated through **v5** (`config/phase0_preregistration_v5.json`):
  XAUUSD PROCEED — 402 OOS trades, +0.112R, PF 1.226, 5.8% DD, 8/12 windows.
- Day-1 forward clock started 2026-12-31T16:37:26Z; 0 fills to date →
  live-migration accuracy audit reports **NO-GO / PENDING**
  (`reports/demo_accuracy_audit.md`; needs ≥10 fills, 0 UNPROTECTED,
  rollover spreads reconciled vs 21pt, ≥5 real advisory rows).
- Phase 2 shadow advisory enabled + verified on NVIDIA
  `nvidia/nemotron-3.5-lightning-30b-a3b` (real HTTP 200 calls, Postgres
  spend-ledger metered; ~$0.008 total). Orchestrator AGENTS_ENABLED still off.
- Postgres 17.12 `ai_trading` live (18 tables, alembic 0001); D-02/D-03 closed.
- **New:** `src/trading_team/solana_desk/` — paper-first port of the Grok
  6-agent blueprint (SCOUT→FILTER→ANALYST→EXECUTOR→RISK→LOGGER;
  DexScreener/RugCheck; live path refuses — no keypair in repo).
- **New:** `docs/v3_pack/` — ThinkMarkets 6-Agent Desk pack: prereg **v1.3
  PROPOSED** (§4c calibration awaits the ThinkMarkets statement export),
  14-point Phase 1 audit, stage ladder, integration report. F1–F10 codes
  await build prompt v3.0.
- Guards: EXECUTION_MODE=simulation, LIVE_TRADING_ENABLED=false,
  BROKER_ADAPTER=simulation, PHASE2_EXECUTION_OVERRIDE=false,
  AGENTS_ENABLED=false. LLM spend ~$0.008 cumulative.
- 83 tests passing (pytest).
