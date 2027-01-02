# AI Trading Team — backend progress snapshot (vendored)

This directory vendors the `ai-trading-bot` backend repo at commit
`c3065a1` (branch `main` of Jokrxo/ai-trading-bot) for review alongside the
web application. Source of truth remains the `ai-trading-bot` repo.

## Status snapshot (2027-01-02)

- Phase 0 locked + evaluated through **v5** (XAUUSD PROCEED).
- Forward-test audit: **NO-GO / PENDING** — 0 FILL_CONFIRMED (needs ≥10),
  rollover spreads unobserved; 8/5 valid real advisory rows (PASS).
- `forwardtest/statement_ingest.py` — parsed the dropped ThinkMarkets CFD
  statement (41 trades, ZAR, 2026-12-24→30) → §4c draft-filled in
  `docs/v3_pack/section_4c_calibration.md` (commission=0 confirmed; SOLUSD
  swaps observed; bounded-loss blocked on instrument-info page).
- `live_preflight.py` — fail-closed 5-item go-live gate (NO-GO today).
- `docs/v3_pack/live_cutover_checklist.md` — adapter audit (no order paths
  exist; MT5 adapter is the missing build) + cutover steps.
- v3.0 pack integrated; **v1.3 PROPOSED**; F1–F10 await build prompt v3.0.
- `reports/status_snapshot.json` feeds the analyst page's read-only
  TradingBotStatus panel (no order controls).
- Guards 5/5; live execution disabled; ~$0.008 cumulative LLM spend.
- 96 tests passing (pytest).
