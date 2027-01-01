# Forward-test operator notes — XAUUSD (v5, Day-1)

- Day-1 clock started 2026-12-31T16:37:26Z (SNAPSHOT `DAY1-CLOCK-START`
  in `forward_test_log.jsonl`). Prereg: `config/phase0_preregistration_v5.json`
  (hash `3f3af4f0…f9d83d`). Demo equity tier: $15k.
- **peak spread reminder:** `spread_peak_points=21` is an *observed-window*
  maximum only. If the Market Watch Spread column exceeds 21pt near the
  00:00 server rollover (≈22:00 UTC) or during news, update
  `config/xauusd_demo_symbol_spec.json` and record a SNAPSHOT note here.
- Fill discipline: every `FILL_CONFIRMED` row requires `entered_by`
  (human attribution) and `broker_stop_confirmed: true` — rows without a
  confirmed broker-side stop are tagged `[UNPROTECTED POSITION]`.
- Skip logging: use `event: SKIPPED` with `skip_reason`
  (`below_min_lot` | `position_overlap` | `risk_rejected`). Expected skip
  bands at $15k/0.5% risk: ~1.2% @1.5×ATR, ~2.1% @2.0×ATR.
- Guards: `EXECUTION_MODE=simulation`, `LIVE_TRADING_ENABLED=false`,
  `BROKER_ADAPTER=simulation`. The logger refuses to write if
  `LIVE_TRADING_ENABLED=true`. Phase 2 (LLM/agents) is BLOCKED — $0 spend.

## Phase 2 advisory (shadow mode)
- Advisory output (if enabled) goes to `advisory_log.jsonl` — a SEPARATE
  stream. `forward_test_log.jsonl` is untouched by agents.
- Flags (set in .env): `PHASE2_ADVISORY_ENABLED=true` to allow shadow
  calls; `PHASE2_EXECUTION_OVERRIDE` is refused regardless — no orders
  can ever be placed by agents while LIVE_TRADING_ENABLED=false.
- Cost note: NVIDIA free-tier is promotional; paid inference bills per
  token. Our $5/day + $25/phase caps are app-side only — set provider-side
  billing limits before any paid migration.

## Pre-sign-off checklist — enabling PHASE2 shadow advisory
Gate BEFORE flipping `PHASE2_ADVISORY_ENABLED=true` in .env:
- [ ] NVIDIA console: provider-side billing/rate limits confirmed
      (app-side $5/day + $25/phase caps are NOT enforced upstream)
- [ ] D-03: old key revoked at console — DONE (operator-confirmed)
- [ ] LLM_MODEL=nvidia/nemotron-3.5-lightning-30b-a3b — DONE (verified parse + HTTP 200)
- [ ] PHASE2_EXECUTION_OVERRIDE stays `false` — permanently refused anyway
- [ ] Sign-off recorded in docs/risk_register.md with date + name
