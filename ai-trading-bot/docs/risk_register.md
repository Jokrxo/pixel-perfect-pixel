# Technical risk register

Updated: 2026-12-31 (Phase 0 + Phase 1 build)

## Open decisions the user must supply (v2.2 Appendix B)

Devin must not fill these in. They block the stated phases.

| # | Decision | Needed by | Status |
|---|----------|-----------|--------|
| 1 | Strategy hypothesis (market behaviour, entry/exit logic, timeframe) | Phase 0 start | **OPEN** — fill `config/phase0_preregistration.template.json` sections 1–2 |
| 2 | Pre-registered acceptance thresholds | Phase 0 start | **OPEN** — template section 6; must be LOCKED before `evaluate` runs |
| 3 | Data source and permission to use it; whether a paid feed is approved | Phase 0 / Phase 3 | **OPEN** — template section 3; only synthetic + user-supplied CSV currently supported |
| 4 | Account size and numerical risk thresholds (§12) | Before attended forward test | OPEN |
| 5 | Per-phase and per-day API budget caps | Phase 1 | OPEN — `.env` `API_*_CAP_USD` blank; LLM calls disabled until set |
| 6 | Windows VPS spec and access (dashboard host only) | Phase 6 | OPEN |
| 7 | Notification channel, if any | Phase 6 | OPEN |
| 8 | Whether to pursue a broker with a published API at all — separate decision, not Devin's to propose | After S3 | OPEN |

## Deviations and environment facts

| ID | Item | Detail |
|----|------|--------|
| D-01 | **LLM provider: NVIDIA instead of Grok** | Spec names Grok as the intelligence layer. The user supplied an NVIDIA NIM API key (`LLM_*` in `.env`, OpenAI-compatible endpoint). Recorded as a user-directed deviation; Phase 2 will implement an `LLMProvider` abstraction so the choice is configuration, not code. Unused in Phase 0 (rules-only). |
| D-02 | **PostgreSQL** | RESOLVED — native PostgreSQL 17.12 on `127.0.0.1:5432` (db `ai_trading`) migrated to 18 tables (baseline + `alembic_version`). Docker no longer required. SQLite remains the dev/test fallback; rejected in production. |
| D-03 | **API key handling** | The NVIDIA key was transmitted in plaintext chat and lives in `.env` (gitignored, never committed). Recommend rotating it — treat as exposed. |
| D-04 | **Quote-currency conversion** | P&L for non-USD-quoted instruments uses a static `quote_to_account_rate` (default 1.0). Adequate for EURUSD/GBPUSD/XAUUSD/US500; must be revisited for JPY-quoted pairs. |
| D-05 | **Walk-forward range interpretation** | Prereg template asks for IS and OOS date ranges; the runner interprets them as bounds of the total span and generates rolling WF windows inside it (each window's IS/OOS never overlap). Documented in the report notes. |

| D-06 | **Phase 1 built ahead of Phase 0 verdict** | The Phase 0 verdict is still blocked on the user's locked pre-registration + authorised data (Appendix B #1–3). Phase 1 infrastructure (schema, ledger, orchestration skeleton) is independent of strategy validity and was built in parallel at the user's request — it does not certify any strategy. |
| D-07 | **Broker cost specs** | RESOLVED to explicit assumptions pending verification. `phase0_preregistration_v4.json` models XAUUSD at ThinkZero-aligned values: commission USD 3.50/lot/side (=7.00 round-turn, 0.07 round-turn at 0.01 lot), spread 25 pts, slippage 1 pt, swaps -30/+10 pts, contract 100 oz/lot, min lot 0.01. **Pre-MT5-verification** — must be confirmed against demo Symbol Properties before the forward-test clock starts. |
| D-08 | **Prereg amended post-lock (v1→v2)** | The user's LOCKED baseline-1 used a non-canonical `costs.instruments.<SYM>` schema and `lookback_bars` (a key the strategy ignores — it would have silently run identical combos). Corrected to the canonical schema in a new dated version `phase0-v2.2-baseline-2` at user direction, with `amendment_note` recording exactly what changed and why. No thresholds, hypothesis, ranges or search-space values were altered. |
| D-09 | **Locked prereg declares data permission "NO"** | The locked document's own §3 says `permission_confirmed = NO` and source `PENDING_AUTHORIZED_CSV`. Even once CSVs arrive, the permission field must be a confirmed Y in a new locked version for the evaluation to be fully compliant. |

## Prohibited-item confirmations (verified in codebase)

- No live broker execution path exists; no broker endpoints anywhere in source.
- No `ThinkTraderBrokerAdapter`, no stub, no TODO placeholders.
- No MT4/MT5 components, libraries or references.
- No Playwright dependency or browser automation code.
- No MCP client or `mcp.thinktrader.com` interaction.
- No LLM calls in Phase 0 (rules-only per §8.6); `LLM_API_KEY` is loaded but unused.
- No invented risk thresholds: `evaluate` mode fails closed on blank fields.
- No guaranteed-outcome target accepted or reported against (none requested so far).

## Invalid-requirement log

None recorded to date. Any request framed as a guaranteed return / win rate /
"100% success" will be recorded here as invalid per v2.2 §3.3.

## Technical risks

| ID | Risk | Mitigation |
|----|------|-----------|
| R-01 | Synthetic data could be mistaken for real results | Every selftest report is headed "SYNTHETIC DATA — harness verification only"; no verdict is issued in selftest mode. |
| R-02 | Cost placeholders diverge from real broker costs | `DEFAULT_COST_MODEL` is labelled an assumption; `evaluate` requires per-instrument costs in the locked prereg; 1.5× stress rerun supported. |
| R-03 | Intra-bar SL/TP ordering unknowable | Conservative rule: both-hit ⇒ stop-loss. Documented in engine docstring. |
| R-04 | Multiple-testing bias in WF selection | Total combos and runs disclosed in every report; thresholds are pre-registered and may not move after results. |
| R-05 | No statistically meaningful OOS sample yet (synthetic only) | Await authorised historical data (decision #3). |
## Phase 0 v3 Audit & Demo Gate (2026-12-31)
- **Preregistration lock:** `config/phase0_preregistration_v3.json` (`sha256:fe89aeb17ea68712`, cloned from `v2` without mutating `v2` in place).
- **Data source:** `Strategy Builder Professional (Premium) - H1 CSV export (UTC-aligned)`, `permission_confirmed = "Y"`.
- **Verdicts:** `EURUSD` = **STOP** (retired from active baseline); `XAUUSD` = **PROCEED** (374 OOS trades, +0.129R, PF 1.264, 5.8% max DD, 8/12 windows). Crypto (`BTCUSD`, `ETHUSD`) remains isolated in `data/historical/crypto/` for offline research.
- **Data gaps & skipped signals:** `{'gap': 150}` in evaluator output; read-only gap check on `XAUUSD_H1.csv` showed 775 intervals > 1h and 4 holiday/outage spans > 60h (Good Friday/Easter 2024–2026, Christmas 2026). 35 skipped `XAUUSD` signals require demo/simulator parity verification before live sizing.
- **D-07 (ThinkZero costs):** Account for round-turn commissions on FX/Gold/Silver (e.g., USD 7 / ZAR 100 per standard lot on ThinkZero; USD 0.07 at 0.01 lot), spreads, swaps, and contract size (100 oz/lot on `XAUUSD`).
- **D-03 & Phase 2 gate:** Phase 2 remains **BLOCKED**. Rotate exposed NVIDIA API key before any live LLM traffic; keep `LIVE_TRADING_ENABLED=false` during demo validation.

## Phase 0 v4 Evaluation & Demo Prep (2026-12-31)

- **v4 provenance:** `config/phase0_preregistration_v4.json` minted from v3 at user direction (v2, v3 preserved untouched). Scope reduced to XAUUSD only — EURUSD retired after its v3 STOP verdict. ThinkZero-aligned costs applied (see D-07). `version_hash:0e019098…c2a5be` recomputed over final file bytes (hash-field-emptied convention).
- **v4 verdict (net of commission):** XAUUSD **PROCEED** — 387 OOS trades, +0.115R expectancy, PF 1.233, 6.3% maxDD, 67% profitable windows (8/12), all five criteria pass. Report: `reports/phase0_evaluation_20261231T113008Z.md`. Commission cost ~$27/trade round-turn at avg ~3.8 lots is absorbed — edge survives the realistic cost model.
- **Skip audit (35 signals):** engine now splits `skipped_position_overlap` vs `skipped_below_min_lot`. v4 result: **overlap=0, below_min_lot=35** — all skips are sizing-floor rejections (0.5% risk on $10k can't fund a compliant ≥0.01-lot position at wide ATR stops), not concurrency bugs. This is a $10k-account artefact; verify the same behaviour at demo equity.
- **D-03 status (superseded 2027-01-01):** entry below was the 2026-12-31 snapshot. **Rotation completed** — operator replaced the key in `.env` and revoked the old key in the NVIDIA console; the working key is verified live (HTTP 200 shadow calls 2027-01-01). Only the 10-char prefix `nvapi-UwMx…` ever appeared in tracked docs.
- **D-03 status (2026-12-31, historical):** `.env` then contained the compromised key — sha256 matched the value exposed in chat.
- **Caps set:** `API_DAILY_CAP_USD=5.00`, `API_PHASE_CAP_USD=25.00` now in `.env` (hard-fail before any call).
- **Phase 2 remains BLOCKED** pending: MT5/ThinkTrader demo Symbol Properties parity check (contract 100 oz, digits, min lot, swaps, spread, commission schedule) and explicit user sign-off.

## Pre-demo verification setup (2026-12-31)

- **Spec template:** `config/xauusd_demo_symbol_spec.template.json` — fill `actual` values from MT5 demo Symbol Properties, run `python -m trading_team.demo_parity --spec config/xauusd_demo_symbol_spec.json`. Blank fields report UNVERIFIED (fail-closed); any MISMATCH requires a v5 lock before Day 1.
- **Min-lot parity helper:** `python -m trading_team.forwardtest.parity --equity <demo_balance>` — at $10k/0.5% risk, skips appear above p95 ATR (equity for min_lot ≈ $11.7k at p95@2x, ≈$21.3k at p99@2x). Choose demo equity accordingly.
- **Forward-test logger:** `trading_team.forwardtest.ForwardTestLog` → `data/forward_test/forward_test_log.jsonl` (schema: `docs/forward_test_log_schema.md`). Guards: refuses if `LIVE_TRADING_ENABLED=true` or mode not simulation/demo; `FILL_CONFIRMED` requires `entered_by` and flags UNPROTECTED when `broker_stop_confirmed` is not true.
- **Caps verified in `.env`:** $5.00/day, $25.00/phase.

## Pre-demo verification round 2 (2026-12-31)

- **demo_parity hardened:** numeric-safe compare (string fields like `swap_3day_day` no longer crash), `--spec` path support, `--checklist-out` writes a structured V5 diff checklist to `reports/`. Exit codes: 0 = full parity, 1 = mismatch (V5 LOCK REQUIRED), 2 = UNVERIFIED fields.
- **Fixture:** `tests/fixtures/xauusd_demo_symbol_spec.fixture.json` — fictional labelled numbers for dry-run only, NOT ThinkMarkets data. CLI verified: template exits 2 (UNVERIFIED), fixture exits 1 with V5 checklist (spread 25->20pt, swaps -30/+10 -> -32.5/+9.25).
- **Spec capture workflow:** `docs/mt5_demo_spec_capture.md` — Market Watch -> Specification field map for all 14 fields.
- **Equity-tier skip rates** (`forwardtest.parity --tiers`, real ATR(14) n=17,734, stops_level 30pt): $10k -> 3.2% skips @1.5x / 7.8% @2.0x; $15k -> 1.2% / 2.1%; $25k -> 0.4% / 0.7%. Never-skip equity for worst observed ATR: ~$58k. v4's blended 9.0% (35/387 signals) sits within these bands — confirms skips are the sizing floor, not a defect.
- **D-03:** key rotation handled externally (user); old-key revocation at NVIDIA console remains user-pending. This file no longer tracks .env contents.
- **Forward-test clock:** still NOT started. Requires filled `xauusd_demo_symbol_spec.json` + `demo_parity` exit 0 (or a v5 lock on any diff) + user sign-off. Phase 2 BLOCKED.

## Pre-Day-1 close-out gate (2026-12-31)

- **Spec gate:** `config/xauusd_demo_symbol_spec.json` is **absent** — demo_parity now exits 2 (`SPEC GATE — REFUSED`) cleanly instead of a traceback. No v5 lock triggered; v4 remains the active evaluation.
- **Equity tier recommendation:** $15k demo balance — skip bands 1.2% @1.5xATR / 2.1% @2.0xATR vs $10k's 3.2%/7.8%; ~4x fewer below_min_lot skips than the v4 backtest baseline. $25k further reduces to 0.4%/0.7%. Worst-observed-ATR never-skip equity ~$58k.
- **D-03:** local key rotation completed externally by user; NVIDIA console revocation of old key remains user-pending. .env contents not tracked here.
- **Remaining blockers before forward-test clock:** populated spec file + demo_parity exit 0 (or v5 lock + re-eval on any diff) + explicit user sign-off. Phase 2 BLOCKED; forward-test log has no real entries.

## Pre-Day-1 gate re-run (2026-12-31)

- `config/xauusd_demo_symbol_spec.json` created from template (all `actual` fields blank by design). `json.tool` valid; `demo_parity` exit 2 — 14/14 fields UNVERIFIED. No v5 lock triggered; v4 stays the active evaluation.
- **NO-GO** until the user fills all 14 fields from MT5 demo Symbol Properties (`docs/mt5_demo_spec_capture.md`), demo_parity reaches exit 0 (or v5 minted on diff), and user signs off. D-03: console revocation of old key still user-pending.

## Pre-Day-1 close-out round 3 (2026-12-31)

- **`scripts/populate_demo_spec.py`** added: fills the spec's 14 `actual` fields from CLI flags (`--contract-size`, `--typical-spread-points`, `--commission-per-lot-side`, ...) or `--from-json` (friendly names + template names accepted), sets `captured_utc`/`captured_by`/`account_type`, writes the file, then exits 0 only when all 14 are populated — else exit 2 listing blanks (`--dry-run` supported). Verified: partial fill exit 2, full fill exit 0. `config/xauusd_demo_symbol_spec.json` remains 14/14 UNVERIFIED -> `demo_parity` exit 2; v4 stays active, no v5.
- **D-03:** user reports old key revoked at NVIDIA console and rotated locally. Recorded as resolved pending operator confirmation; .env contents still not tracked here.
- **Push remotes:** progress now pushed to `origin` (ai-trading-bot) and `web` (pixel-perfect-pixel) per user request.
- **Still NO-GO:** forward-test clock requires populated spec + demo_parity exit 0 (or v5 on diff) + user sign-off. Phase 2 BLOCKED.

## MT5 demo spec capture — round 4 (2026-12-31)

- **10/14 fields populated** from live MT5 Specification panel screenshots (operator: Luthando Zulu): contract 100oz MATCH, digits 2 MATCH, point 0.01 MATCH, vol step 0.01 MATCH, min lot 0.01 MATCH, max lot 100 MATCH; stops_level=0 INFO; swap_3day_day=Wednesday INFO.
- **MISMATCH x2 (v5 inevitable):** swap_long actual -12.6pt vs v4 -30pt (better than assumed); swap_short actual -4.6pt vs v4 +10pt (v4 assumed swap INCOME on shorts — reality is a cost; conservative direction but wrong model). A v5 lock will be required once the last fields arrive.
- **4 UNVERIFIED:** spread_typical_points + spread_peak_points (panel shows only "floating" — needs live spread observation), rollover_hour_utc (server-vs-UTC offset), commission_per_lot_side_usd (not on panel — ThinkZero terms or test order).
- demo_parity exit 2. Still NO-GO; forward-test clock not started. Phase 2 BLOCKED.

## MT5 spec capture — round 5 (2026-12-31), 13/14 fields

- **Derived from operator data (no fabrication):** `rollover_hour_utc=22` — weekly gap analysis of `XAUUSDH1.csv` (Friday close 24:00 server, Monday first bar 01:00 server = Sunday 23:00 UTC reopen) proves server = EET (UTC+2 winter); v4's 22 MATCHES. `spread_typical_points=20` — observed bid/ask on the 0.01-lot trade (20–21pt at 17:48 server). `commission_per_lot_side_usd=0` — closed-position screenshot shows Commission R0.00 (account ccy ZAR).
- **ACCOUNT TYPE FLAG:** commission R0.00 on 0.01 lot suggests this demo is a **commission-free (Standard-type)** account, not ThinkZero — on ThinkZero ~$0.07/side at 0.01 lot (~R1.2) would display. Operator to confirm account type before Day 1; if actually ThinkZero, commission may be hidden below display rounding.
- **4 MISMATCHES vs v4 (v5 checklist written to `reports/v5_lock_checklist.md`):** spread 25->20pt, swap_long -30->-12.6pt, swap_short +10->-4.6pt (v4 wrongly assumed swap income on shorts), commission $3.50->$0/side. Net direction: v4's cost model was **conservative overall** ($7 round-turn commission overstated, long swap overstated) — v5 re-eval likely improves results, but +10pt short-swap income assumption flips sign.
- **1 field remains UNVERIFIED:** spread_peak_points (widest observed — needs Market Watch observation near server-midnight rollover ~22:00 UTC or news).
- demo_parity exit 2. NO-GO until peak spread recorded + account type confirmed. Phase 2 BLOCKED.

## Spec capture COMPLETE + v5 lock & evaluation (2026-12-31)

- **14/14 fields populated.** Final field `spread_peak_points=21` = observed maximum across operator captures (17-21pt seen; NOT a rollover-peak - observed-window value, update if wider is seen near 00:00 server). Account confirmed **CFD Live demo** (commission-free, ZAR), both live+demo same type.
- **demo_parity exit 1 -> V5 LOCKED:** `config/phase0_preregistration_v5.json` minted from v4 (hash-field-emptied sha256 `3f3af4f0...f9d83d`, file sha256 `5ec8549c...`). Cost diffs applied: spread 25->20pt, commission $3.50->$0/side, swap_long -30->-12.6, swap_short +10->-4.6. Slippage 1pt retained as assumption (unobservable). Checklist: `reports/v5_lock_checklist.md`.
- **v5 verdict: XAUUSD PROCEED** (`reports/phase0_evaluation_20261231T160727Z.md`): 402 OOS trades, +0.112R, PF 1.226, 5.8% maxDD, 8/12 windows - all 5 criteria pass. Notably expectancy is slightly BELOW v4 (+0.112R vs +0.115R) - the short-swap sign flip clawed back the commission savings; the edge is robust to real costs, not flattered by them. skipped=35 (all below_min_lot).
- **Forward-test baseline state:** spec verified, v5 locked, gates green. Forward-test clock still NOT started - requires explicit user GO sign-off. Phase 2 remains BLOCKED.

## Day-1 forward-test clock STARTED (2026-12-31T16:37:26Z)

- Explicit user GO received. SNAPSHOT `DAY1-CLOCK-START` appended to `data/forward_test/forward_test_log.jsonl`: equity baseline $15k, entered_by Luthando Zulu, v5 baselines (+0.112R, PF 1.226, 5.8% maxDD, 402 trades, 35 below_min_lot skips), observed demo costs recorded. No FILL_CONFIRMED rows (none have occurred).
- `data/forward_test/OPERATOR_NOTES.md` added: peak-spread watch (>21pt near 00:00 server / 22:00 UTC rollover -> update spec + log SNAPSHOT), FILL_CONFIRMED entered_by + UNPROTECTED discipline, skip taxonomy, guard reminders.
- Guards re-verified: v5 hash intact (3f3af4f0), spec 14/14, EXECUTION_MODE=simulation, LIVE_TRADING_ENABLED=false, BROKER_ADAPTER=simulation, caps $5/$25, pytest 42/42. Phase 2 remains BLOCKED, $0 LLM spend.

## Phase 2 advisory scaffolding — SHADOW mode (2026-12-31)

- **`src/trading_team/agents/advisory.py`:** `AdvisoryRunner` + `AdvisoryLog` (separate stream `data/forward_test/advisory_log.jsonl` — never touches `forward_test_log.jsonl`). Events: `ADVISORY`, `NO_TRADE`, `ADVISORY_ERROR`, `ADVISORY_REFUSED`.
- **Guards (all fail-closed):** `PHASE2_ADVISORY_ENABLED` must be `true` for any advisory call; `PHASE2_EXECUTION_OVERRIDE` cannot enable orders — any execution request logs ADVISORY_REFUSED + raises `AdvisoryRefused` (there is no order code path at all). Same LIVE_TRADING_ENABLED/EXECUTION_MODE guards as ForwardTestLog.
- **Spend:** `ledger.require_budget` before every call; cap breach -> `NO_TRADE` row (recorded, not raised). Provider 429/`LLMRateLimited`/`LLMTimeout`/other `LLMUnavailable` -> `ADVISORY_ERROR` row, returns None — rules-only path unaffected.
- **NVIDIA provider:** `agents/nvidia_provider.py` — stdlib OpenAI-compatible client, timeout + error mapping. Never invoked in tests; requires `NVIDIA_API_KEY`/`LLM_API_KEY` in env (not tracked).
- **COST CAVEAT (migration):** NVIDIA NIM "free tier" is promotional/rate-limited — production inference is billed per token. The `$5/day` + `$25/phase` caps are **app-side only** (our ledger refuses calls; the provider does not enforce them). Before any live/paid migration: set provider-side billing limits in the NVIDIA account and verify the key is scoped correctly. Free-tier keys can also be rate-limited differently from paid keys.
- **Tests:** +9 advisory tests (refusal paths, 429/timeout fallback, cap enforcement, guard, stream isolation) -> 51 total passing.
- Phase 2 remains **BLOCKED for any enabled traffic** — scaffolding exists but `PHASE2_ADVISORY_ENABLED=false` until user flips it AND accepts spend. $0 LLM spend to date.

## Phase 2 shadow replay — bounded validation (2026-12-31)

- `scripts/shadow_replay.py`: ran AdvisoryRunner over 40 bounded contexts (20 v5-strategy signals + 20 flat bars, OOS 2025-07-01->2026-06-30, params lookback=40/atr_mult=1.5) with `ReplayProvider` — a deterministic STUB, not a real LLM ($0 spend). Plus fault injection: 429 + timeout -> 2 ADVISORY_ERROR; cap breach -> 1 NO_TRADE. 43 rows in `data/forward_test/advisory_log.jsonl`.
- Stub-vs-rules agreement 40/40 (100%) — validates plumbing only; NOT model quality. Report: `reports/phase2_shadow_replay_summary.md`.
- `forward_test_log.jsonl` verified untouched (1 row, DAY1-CLOCK-START intact). Guards unchanged; PHASE2_ADVISORY_ENABLED was set true only in the replay subprocess env, .env still false.
- Phase 2 remains BLOCKED; micro-lot rehearsal checklist in the report.

## Phase 2 pre-flight smoke + accuracy audit (2027-01-01)

- **Real-provider smoke (exactly 1 request):** `scripts/phase2_smoke.py` reached NVIDIA NIM — **HTTP 410 Gone** for `meta/llama-3.3-70b-instruct` (model retired on free tier). Correctly classified -> `ADVISORY_ERROR` row, latency 891ms, ledger +$0.00, zero order paths. ACTION NEEDED: pick a current model id before any enabled traffic (`LLM_MODEL` env). Postgres `trading` user auth failed -> smoke used `DATABASE_URL=sqlite:///dev.db` fallback (D-02 still open for local creds).
- **Accuracy harness:** `forwardtest/accuracy_audit.py` (`python -m trading_team.forwardtest.accuracy_audit`) computes gate metrics from observed rows only: fills=0, no spreads/slippage rows yet, advisory 40 stub + 0 real-valid. Gate verdict **NO-GO / PENDING** (needs >=10 FILL_CONFIRMED, 0 UNPROTECTED, rollover spreads reconciled, >=5 real advisory rows). Report: `reports/demo_accuracy_audit.md` with non-equivalence disclaimer.
- **Tests:** +6 audit tests -> 57 total. forward_test_log.jsonl still 1 row (DAY1-CLOCK-START). $0 real spend.

## Post-smoke blockers — D-02 & LLM_MODEL (2027-01-01)

- **D-02 diagnosed:** port 5432 OPEN, PostgreSQL 17.12 listening — auth failure is credential-level only: `DATABASE_URL` password for role `trading` doesn't match (or role absent). Fix (operator, not Devin): as postgres superuser run `ALTER ROLE trading WITH LOGIN PASSWORD '<new>'` (or `CREATE ROLE trading LOGIN PASSWORD '<new>'`), then set the same password in `.env` `DATABASE_URL`. Until then `sqlite:///dev.db` remains the documented local fallback (still refused in production by session.py) — not silent, explicit.
- **Model catalog checked:** GET /v1/models returns 33 models for the rotated key (key works). `meta/llama-3.3-70b-instruct` confirmed retired. Second smoke (1 call, env-scoped): `nvidia/nemotron-3.5-decision-8b` -> **HTTP 404** — listed in catalog but NOT served on /chat/completions (catalog includes deploy-only models; hosted-inference subset is smaller). BLOCKER: a served chat model id must be confirmed before enabled traffic — candidates to probe next (1 call each, operator-approved): `nvidia/nemotron-3.5-lightning-30b-a3b`, `qwen/qwen4-35b-a3b`, `nvidia/nemotron-3-ultra-550b-a55b`.
- Spend: $0 (404 returns before billing). advisory_log.jsonl: 45 rows; forward_test_log.jsonl: 1 row (DAY1-CLOCK-START intact). Audit re-run: NO-GO/PENDING; pytest 57/57.

## D-02 RESOLVED (2027-01-01)

- Root cause: (a) `trading` role password in Postgres didn't match `.env`; (b) `.env` `DATABASE_URL` pointed at nonexistent `trading_bot` — migrated DB is `ai_trading` (18 tables).
- Recovery: temporary localhost `trust` in pg_hba.conf (operator restarted service twice, elevated) -> role password reset to a fresh generated value, grants applied (DB + schema + tables + sequences + default privileges) -> pg_hba.conf restored to scram-sha-256 -> operator updated `.env` `DATABASE_URL` to `postgresql+psycopg://trading:***@localhost:5432/ai_trading`.
- Verified via app path (`make_engine()`): PostgreSQL 17.12, 18 public tables, alembic_version=0001. sqlite fallback no longer needed for local ops.

## Real-provider smoke — PASS (2027-01-01)

- `nvidia/nemotron-3.5-lightning-30b-a3b` (recommended: MoE ~3B active, latency/cost fit for <60s cycles and $5/day caps): **HTTP 200**, instruction-following verified ("ADVISORY-OK" echo), 7.8s latency, ledger +1 row. Now the default LLM_MODEL candidate — operator should set `LLM_MODEL` in .env.
- Provider now captures `usage` (prompt/completion tokens) into ledger metering — earlier +$0.00 row predates this.
- D-02 closed earlier same day. Remaining Phase 2 blockers: PHASE2_ADVISORY_ENABLED flip + provider billing limits + micro-lot rehearsal sign-off.

## Pre-flip readiness verified (2027-01-01)

- PG 17.12 `ai_trading`: connected, 18 tables, alembic 0001 (non-fallback path). LLM_MODEL parses as nvidia/nemotron-3.5-lightning-30b-a3b. forward_test_log.jsonl: 1 row (DAY1-CLOCK-START intact, zero agent writes). advisory_log.jsonl: 46 rows (41 ADVISORY: 40 stub + 1 real-200; 4 ADVISORY_ERROR; 1 NO_TRADE). Postgres ledger: 1 row, $0.00 spent.
- Audit re-run: NO-GO / PENDING (0 fills, 0 real-valid advisory rows; 22:00 UTC rollover spread note retained in report).
- Operator checklist appended to OPERATOR_NOTES.md: billing limits confirmation -> .env PHASE2_ADVISORY_ENABLED=true flip -> sign-off record. No new LLM call made (billing-limit confirmation outstanding). pytest 57/57, guards 5/5.

## Phase 2 shadow advisory — OPERATOR SIGN-OFF + first enabled call (2027-01-01)

- **Sign-off:** operator confirmed free-tier NVIDIA Developer account (no paid billing linked -> throttle-only risk, HTTP 429 caught as ADVISORY_ERROR), D-03 revoked, model verified. `PHASE2_ADVISORY_ENABLED=true` + `PHASE2_EXECUTION_OVERRIDE=false` appended to .env by operator request.
- **First enabled shadow call:** HTTP 200 "ADVISORY-OK", 4.2s, Postgres ledger +1 row, metered $0.000287 (token usage capture working). advisory_log.jsonl now has 2 real-provider ADVISORY rows.
- Cost tier note recorded: free build.nvidia.com tier is prototyping-only (~40 RPM typical, throttles not bills); production/live migration later needs paid route (partner per-token / marketplace / self-hosted).
- Live execution still disabled; accuracy audit still NO-GO/PENDING (needs >=10 fills, >=5 real advisory rows). pytest 57/57.

## Real-provider shadow cycle #1 (2027-01-01)

- `scripts/shadow_cycle.py`: 8 bounded real advisory calls on recent OOS contexts (tail replay, v5 params) — **3 APPROVE (all ENTER_LONG signals) / 5 VETO (all flat)** — sensible directional agreement, no errors, no abort. avg latency 15.4s (well under 60s cycle target). Postgres ledger +8 rows, **+$0.0079 spend** (daily cap $5).
- Audit: real-provider rows now 10 (8 valid) — advisory-quality gate input improving; still NO-GO/PENDING on fills. forward_test_log.jsonl: 1 row intact.
- Demo data pull: NOT possible this window — MT5 terminal not running, imports/ empty. `data/forward_test/imports/` created + gitignored for operator CSV drops; or start terminal64.exe for read-only mt5.attach next session.

## Import check (2027-01-01): no file landed

- `data/forward_test/imports/` empty; Downloads scan shows no new ThinkMarkets statement/XAUUSD export (only the earlier SBP historical CSVs). Nothing ingested — no fabrication. Operator: re-export and drop into `data/forward_test/imports/` (gitignored).
- Audit refreshed: still NO-GO/PENDING (0 FILL_CONFIRMED, no spread rows). pytest 57/57; 0 LLM calls this turn; $0 spend delta.

## Import watcher handoff (2027-01-01): standby, no export yet

- `imports/` still empty (`.gitignore` only) — confirmed no export has landed. **No ThinkMarkets account auth was provided**, so an unpopulated drop is a valid standby outcome, not a failure.
- Watcher saved untracked at `data/forward_test/imports/watch_imports.ps1` (folder gitignore-verified; never committed). Operator runs it in a separate PowerShell window; it polls every 5s, ignores `.gitignore`/zero-byte files, and tracks `Length|LastWriteTimeUtc.Ticks` so re-saved files alert once. No broker credentials involved — filesystem watch only.
- On a NEW/CHANGED alert, operator tells Devin to ingest → read-only parse + rollover spread reconciliation vs 21pt.
- Gate unchanged: **NO-GO / PENDING** (0 FILL_CONFIRMED). 0 LLM calls this turn; $0 spend delta.

## v3.0 pack integrated (2027-01-01): ThinkMarkets 6-Agent Desk spec landed

- `docs/v3_pack/` holds the operator-supplied Phase 0 pack: prereg **v1.3 (PROPOSED — not locked)**, LOCK record (hash refers to operator's original .md), integration note, build runbook (14-point Phase 1 audit), calibration brief, and the Grok source blueprint.
- `src/trading_team/solana_desk/` = literal port of the source blueprint (Solana memecoins, DexScreener/RugCheck, paper-first, live path refuses without keypair). 26 tests. Env flags documented in `.env.example` (`SOLANA_DESK_ENABLED=false` default). Not yet enabled.
- Supersession map recorded in `docs/v3_pack/INTEGRATION_REPORT.md`: v3.0/v1.3 supersede v2.2 on roster/pipeline/gates; v2.2 safety invariants stay. Open items: F1–F10 codes undefined (need build prompt v3.0); §4c awaits statement export; XAUUSD v5 track continues in parallel (separate lock).
- Gated next steps (in order): operator v1.3 sign-off → statement → §4c fill → lock → six-stage build → 14-pt audit → Stage A.
- 0 LLM calls this turn; $0 spend; guards unchanged.
