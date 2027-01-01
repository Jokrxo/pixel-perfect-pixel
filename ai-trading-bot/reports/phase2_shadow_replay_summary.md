# Phase 2 shadow replay summary (XAUUSD, bounded)

Generated: 2027-01-01T01:30:09Z | prereg: v5 (3f3af4f0) | provider: **ReplayProvider deterministic stub (NOT a real LLM)** | spend: $0

## Scope
- OOS slice 2025-07-01 -> 2026-06-30, 5911 H1 bars, strategy params {'lookback': 40, 'atr_mult': 1.5}
- Bounded contexts: 20 signal + 20 flat = 40 advisory calls

## Advisory stream results (data/forward_test/advisory_log.jsonl)
- ADVISORY rows: 40
- stub APPROVE (signal contexts): 20
- stub VETO on signal (volatility outliers): 0
- stub VETO on flat (no signal): 20
- stub-vs-rules agreement rate: 40/40 (100%) — measures the STUB, not model quality
- ADVISORY_ERROR (fault injection 429 + timeout): 2
- NO_TRADE (cap breach daily_cap=0): 1
- ADVISORY_REFUSED: 0 (gate stayed enabled for replay)

## Stream integrity
- forward_test_log.jsonl untouched (verified: DAY1-CLOCK-START 2026-12-31T16:37:26+00:00 intact, 1 row)

## Go/No-Go checklist — future micro-lot demo-to-live rehearsal
- [ ] D-03: old NVIDIA key revoked at console (operator-reported DONE)
- [ ] PHASE2_ADVISORY_ENABLED=true set by operator (currently false)
- [ ] Provider-side billing limits configured in NVIDIA account (app-side $5/$25 caps are not enforced upstream)
- [ ] Real NVIDIA provider dry-run: 1 manual advisory call, verify ADVISORY row + ledger row + cost estimate
- [ ] Forward-test fills reconcile vs v5 for >=10 attended signals (slippage, swap, spread vs assumptions)
- [ ] spread_peak_points re-checked near 00:00 server rollover
- [ ] Explicit user sign-off for micro-lot rehearsal (still attended, LIVE_TRADING_ENABLED=false)

Verdict: pipeline plumbing VALIDATED (stub). Model-level agreement validation pending enabled traffic — Phase 2 remains BLOCKED.
