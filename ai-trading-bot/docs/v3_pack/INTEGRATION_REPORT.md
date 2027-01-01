# v3.0 Integration Report (per integration_note_v3 "Required report back")

Date: 2027-01-01 · Build state: post-Phase-2-shadow-scaffold (commit `7ca9373` lineage)

## 1. Phase I am in now and what has passed

The existing build (v2.2, XAUUSD Donchian track) has passed:

- Phase 0 locked and evaluated through **v5** (`config/phase0_preregistration_v5.json`,
  hash `3f3af4f0…f9d83d`): 402 OOS trades, +0.112R, PF 1.226, 5.8% DD, 8/12 windows → **PROCEED**.
- Day-1 forward clock started 2026-12-31T16:37:26Z; 0 fills so far → accuracy gate **NO-GO / PENDING**.
- Phase 2 shadow advisory verified against NVIDIA `nvidia/nemotron-3.5-lightning-30b-a3b`
  (HTTP 200, metered, ~$0.008 total spend). Orchestrator AGENTS_ENABLED path still disabled.
- Postgres 17.12 `ai_trading` live (18 tables, alembic 0001); D-02/D-03 closed.
- 83 tests green (57 + 26 new solana_desk).

## 2. Integration diff — kept vs replaced, module by module

| v2.2 module | v3.0 disposition | Status |
|---|---|---|
| `agents/orchestrator.py` (Coordinator) | → pipeline orchestrator / state machine (SCOUT→FILTER→EXECUTOR→RISK→LOGGER) | **Mapped, not yet migrated.** v1.3 is PROPOSED; per its own ordering the build starts at lock. |
| `agents/` Market Analyst role | → ANALYST, the ONLY LLM call; provider NVIDIA (`llm_on`) | Provider proven (`nvidia_provider.py`, HTTP 200). Strict-JSON `{score,rationale,red_flags}` contract + `decision_mode` values `rules_only`/`llm_on` recorded in v1.3 §4b — implement at lock. |
| Red-Team Reviewer | → deterministic FILTER gate (F1–F10) + RISK checks | **Blocked: F1–F10 reason codes are referenced but never enumerated in this pack.** Definition needed from build prompt v3.0 (not yet received). |
| Execution-ticket model, broker-side stop, expiry, no unattended execution | unchanged (v2.2 stays in force) | In force. |
| Fail-closed exceptions, spend ledger, phase discipline | unchanged | In force; ledger metering verified on real NVIDIA calls. |
| `baseline_donchian_breakout` strategy | superseded for the new track — v1.3 H1 is SOL/USD EMA50+momentum | **Untouched** (locked track). See conflict C1. |
| `solana_desk/` (new) | literal port of the source blueprint (memecoins: DexScreener/RugCheck/xAI-shape analyst) | Built + tested; clearly separate subsystem — the v3.0 desk is the CFD edition, not this package. |

## 3. 14-point Phase 1 audit — status against the v3.0 pipeline

The audit targets the six-stage pipeline build, which per v1.3 ordering starts at lock.
Current standing (existing platform capabilities):

| # | Check | Status |
|---|---|---|
| 1 | Deterministic paper replay | ☐ — forwardtest replay exists for the locked track; new-pipeline replay unbuilt |
| 2 | 100% of proposals through deterministic gate | ☐ — pipeline unbuilt |
| 3 | Rejection reason codes F1–F10 | ☐ — **codes not enumerated in pack** |
| 4 | 0 LLM in protective path; NVIDIA analyst; invalid JSON/timeout → 0 | partial — NVIDIA provider verified; JSON-score contract unbuilt |
| 5 | 100% tickets carry stop; 0 UNPROTECTED | ☐ — enforced in existing sim path; new pipeline unbuilt |
| 6 | Ticket expiry 10 min | partial — ticket lifecycle exists in v2.2 model |
| 7 | No EXECUTED without user-recorded fill | ✓ — forward_test_log requires operator FILL_CONFIRMED rows |
| 8 | Stale data > 60 s → reject/halt | partial — `validate_bars` staleness checks exist |
| 9 | Daily kill −2% / 2 stop-outs | partial — daily-loss machinery exists in risk config; synthetic test needed |
| 10 | Ledger 7 tables (scans·filter_results·analyst_scores·tickets·fills·equity_snapshots·incidents) | ☐ — current schema (18 tables) is the v2.2 model; the 7-table forward ledger is a new schema |
| 11 | Morning recap from SQLite alone + CSV export | ☐ — unbuilt |
| 12 | 0 unattended execution paths; no broker creds in code | ✓ — verified every session; guards 5/5 |
| 13 | Costs deducted in paper (spread+swap+slippage) | partial — v5 cost model exists for XAUUSD track; SOL/USD costs await §4c |
| 14 | Sizing arithmetic 8%×6%=0.48% | ✓ — arithmetic confirmed in solana_desk executor tests (same formula) |

**0/14 fully ticked for the new pipeline — expected: it starts at the v1.3 lock.**

## 4. Conflicts / gaps I could not resolve from the documents

- **C1 — Instrument universe.** v1.3 declares SOL/USD-only for the new desk; the running forward test is XAUUSD Donchian under the v5 lock. Treated as **two parallel locked tracks** — v1.3 says nothing about retiring the XAUUSD experiment, so it continues untouched. Flag for operator confirmation.
- **C2 — F1–F10 reason codes** are referenced throughout (gate, audit #3) but never enumerated. Cannot implement FILTER faithfully without the v3.0 build prompt itself. **Request: drop prompt v3.0.**
- **C3 — §4c data source.** SOL/USD contract facts need the ThinkMarkets statement + instrument info (screenshot or numbers). Pending the same export drop the `imports/` watcher is armed for.
- **C4 — Lock sequence.** LOCK.txt is dated 2027-01-02 and status PROPOSED: §4c fill → operator confirmation → lock. Nothing in this integration asserts the lock; all 13 thresholds and §4c remain proposal-state.
- **C5 — decision_mode naming.** v1.3 uses `rules_only`/`llm_on`; existing code uses `RULES_ONLY`/`AGENTS_ENABLED`. Cosmetic; will map at migration.

## Bottom line

Docs integrated verbatim; `solana_desk` port lands the shared risk/sizing/filter DNA with tests;
the v3.0 ThinkMarkets desk build is **gated on**: (a) your v1.3 sign-off, (b) the statement export
for §4c, (c) build prompt v3.0 for the F1–F10 definitions. No locks, thresholds, or live paths changed.
