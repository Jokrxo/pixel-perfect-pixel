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
- **D-03 status (2026-12-31, verified):** `.env` still contains the **compromised** key — sha256 matches the value exposed in chat. Rotation has NOT happened in this file; only the 10-char prefix `nvapi-UwMx…` appears in tracked docs (full key absent from git history). Required before Phase 2: paste the rotated key into `.env` (do not resend it in chat — edit the file directly) and revoke the old key in the NVIDIA console. LLM traffic remains zero until Phase 2 approval.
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
