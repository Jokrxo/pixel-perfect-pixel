# Devin build runbook — Phase 1 → Phase 2

> Transcription of `Devin_Build_Runbook_Phase1-2.html` (sha256 97170c91…dcde7767). Use with: build prompt v3.0 · Phase 0 pre-registration v1.3 · Analyst_LLM_Provider_NVIDIA_note · `grok_6agent_blueprint.md`.

## 1. Kickoff

Read the attached prompt v3.0, the Phase 0 pre-registration v1.3, the NVIDIA analyst note and the guide in full. Begin at Phase 0 only. Stop and report at the Phase 0 gate.

## 2. Phase 0 gate — what must be reported

- Confirms all 13 pre-registered values are read from v1.3 (and stops if anything is missing), and that the §4c calibration values were read from the statement — never from historical PnL.
- Confirms historical (pre-lock) trades are in no way counted as closed trades, signals or evidence.
- Rules-only baseline of H1 on the 24-month window: signal count, entry count, basic stats — no tuning, no LLM analyst, no look-ahead.
- Confirms Phase 1 or stage results are not viewed before the pre-registration is locked and hashed.

## 3. Phase 1 acceptance audit — 14 points (all must be ✓)

| # | Check | ✓ |
|---|---|---|
| 1 | Paper replay is deterministic — same inputs produce the same decisions twice | ☐ |
| 2 | 100% of proposals go through the deterministic gate — zero bypasses | ☐ |
| 3 | Every rejection carries a reason code (F1–F10) | ☐ |
| 4 | 0 LLM calls in the protective path; ANALYST calls the NVIDIA endpoint (`llm_on`, model id recorded); invalid JSON / timeout → score 0 | ☐ |
| 5 | 100% of tickets carry a mandatory stop price; 0 unresolved `UNPROTECTED` | ☐ |
| 6 | Ticket expiry is enforced (default 10 min) | ☐ |
| 7 | No ticket becomes `EXECUTED` without a user-recorded fill | ☐ |
| 8 | Stale-data path tested: data > 60 s → reject / halt | ☐ |
| 9 | Daily kill tested on a synthetic sequence: −2% or 2 stop-outs | ☐ |
| 10 | Ledger has all seven tables: scans · filter_results · analyst_scores · tickets · fills · equity_snapshots · incidents | ☐ |
| 11 | Morning recap reproduces from SQLite alone; CSV export works | ☐ |
| 12 | 0 unattended execution paths; no broker credentials in code | ☐ |
| 13 | Costs deducted in paper: spread + swap + slippage recorded | ☐ |
| 14 | Sizing arithmetic printed: 8% notional × 6% stop = 0.48% equity | ☐ |

If any box is unticked: fix it before Stage A.

## 4. The stage ladder (v1.3)

| Stage | When allowed | Size | Caps |
|---|---|---|---|
| Stage A — live pilot | After the Phase 1 audit is ✓ (from lock) | smallest volume the contract spec allows | ≤ 1 ticket/day · ≤ 8 tickets total · broker-side stop on every ticket · daily kill |
| Stage B — pilot gate | ≥ 14 calendar days and ≥ 30 closed trades (paper and/or live-pilot), mean net PnL per trade > 0 | unlocks the 8% notional cap (a ceiling — minimum volume stays allowed) | max 3 tickets/day · daily loss limit |
| Stage C — confirmation gate | ≥ 30 calendar days and ≥ 100 closed trades, mean > 0 and bootstrap 95% CI lower bound > 0 | continued full size; scaling only under a fresh pre-registration | — |

**STOP at any gate when mean ≤ 0 or max drawdown ≥ 15% of equity.**

Before the first live ticket: the §4c calibration table of v1.3 is filled from your ThinkMarkets statement — cost floor, swap, contract facts, Stage A bounded loss = 8 × minimum-volume notional × 6% stop (+ costs), whitelist. The bounded-loss figure is written in the ledger before ticket 1.

## 5. Forward-paper protocol (runs alongside every stage)

- Run **both** `decision_mode` values: `rules_only` and `llm_on` — same feed, same starting equity, same dates.
- Start date recorded in the ledger. No changes during the run.
- Weekly: check health only (did it run? any incidents?) — **do not look at PnL** and do not tune.
- At each gate (pre-registered end only): compute from the ledger: closed trades, mean net PnL per trade, bootstrap 95% CI (≥ 10,000 paths, seed recorded), max drawdown, incident count, slippage (ticket vs fill).
- Stage B gate: mean > 0 across ≥ 30 closed trades and ≥ 14 calendar days.
- Stage C gate: mean > 0 and CI lower bound > 0 across ≥ 100 closed trades and ≥ 30 calendar days. STOP = mean ≤ 0 or max drawdown ≥ 15%.
- `llm_on` stays in only if it beats `rules_only` net of the LLM API cost (the `decision_mode` comparison is recorded).
- Record the decision in the change log, whichever way it goes.

**During the run (hard rules):**

- No threshold changes, no new instruments, no new rules. Anything you want different → write v1.3 first and start a new dated run.
- Any incident (stale data, missed ticket, unplaced stop) is written to `incidents` and surfaces in the morning recap.
- If the desk misses a ticket because you were away, it expires — that is the correct outcome.

## 6. Decision rule at a gate

| Result | Action |
|---|---|
| Stage B PASS | Raise size to the 8% notional cap; every ticket still carries a broker-side stop |
| Stage C PASS | Continue full size; scaling only under a fresh pre-registration |
| STOP | Stop. A negative result is a result. No re-tune-and-rerun without a new dated pre-registration |
| Incident unresolved | Fix, then re-run the affected part only |

## 7. Send at each gate

The morning-recap CSV · the incident list · the gate computation (mean, CI, drawdown, count).
