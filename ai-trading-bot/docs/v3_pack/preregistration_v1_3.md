# Phase 0 Pre-Registration — v1.3 (history-assisted fast track)

Grok 6-Agent Trading Desk — ThinkMarkets Edition · history-assisted fast track · fills Appendix B of build prompt v3.0 (supersedes v1.2 before locking)

**Status:** PROPOSED — the §4c table is filled from your statement, then locked on your confirmation (hash in `preregistration_v1_3.LOCK.txt`)

**Prepared:** 2 January 2027 · **Account:** ThinkMarkets / ThinkTrader — TF Global Markets (South Africa) (Pty) Ltd, FSP 49835 (FSCA)

> Transcription of operator-supplied `Phase0_PreRegistration_v1.3.html` (sha256 c0967ce2…30456b26). The declared lock hash applies to the operator's `.md` original, not this file.

## 0. Declaration

This document is the sealed search space for Phase 0 and every stage after it.

- **Proposed** values were drafted for you; they become **locked** when you confirm them.
- No Phase 1 or Stage result may be viewed before this is locked and hashed.
- Once locked, a version is never edited. Any change is a new dated version written with a note **before** new results are seen.
- If anything here is inconsistent, the safe reading is the more restrictive one.

**What changed from v1.2 (before locking)**

- §4c added — History-Assisted Calibration. Your ThinkMarkets statement becomes calibration input: it fixes the cost model, the contract facts and the bounded-loss number **before** the first live ticket.
- Stage A capped at ≤ 8 tickets (was ≤ 20). The statement takes over the "measure while we pilot" job, so the live pilot is a pure plumbing check — and the maximum pilot loss falls by 60%.
- Stage B and Stage C are unchanged: ≥ 14 days + ≥ 30 closed trades; ≥ 30 days + ≥ 100 closed trades.
- Stated explicitly: the 8% cap is a ceiling, not a requirement. Minimum volume is allowed in every stage.
- Stated explicitly: history never counts as a trade, a signal or evidence for H1.
- Everything else is unchanged.

## 1. Hypothesis H1

On SOL/USD 1-hour candles, a long opened when the last completed candle closes above a rising 50-period EMA with positive 3-bar momentum has positive expected value after round-trip costs over the following 24 hours.

**Machine-precise definitions** (the code must use exactly these):

- **EMA(50):** 50-period exponential moving average of 1-hour closes.
- **Rising** at bar t: EMA(50)[t] > EMA(50)[t−6].
- **Positive 3-bar momentum:** close[t] > close[t−3].
- **Entry:** at the open of bar t+1 after a signal at the close of bar t (paper fill = quote + half spread). No shorts in v1.3.
- **Exit:** hard stop at −6% from entry (judged on 1-minute closes); once unrealised PnL ≥ +12%, a trailing stop 6% below the peak; time stop at the 24th 1-hour close after entry.
- One position at a time; no averaging down; 4-hour cooldown after a stop-out.
- **Data:** Binance public SOL/USDT 1h klines, cross-checked against a second public feed; timestamps UTC.
- **Baseline window:** 1 January 2025 → 31 December 2026 (24 months of 1h bars), used for the Phase 0 baseline only — never for tuning.
- **Costs:** calibrated from your statement (§4c); until then, the spec-sheet defaults hold: spread, commission (ThinkTrader account: zero), swap for overnight holding, slippage on stops (stress at 1.5×).
- **Rules-only:** no LLM analyst call, no discretion anywhere in Phase 0.

## 2. Appendix B of v3.0 — all 13 blanks filled

| # | Blank | Value | Why |
|---|---|---|---|
| 1 | Strategy hypothesis | H1 above | one sentence, testable, long-only |
| 2 | Instrument universe | SOL/USD only | smallest possible test; add more only in a new version |
| 3 | Max notional per trade (Stage B onward) | 8% of equity | the guide's cap — a ceiling, not a requirement |
| 4 | Hard stop | −6% from entry, judged on the 1-minute close | guide default + its whipsaw lesson |
| 5 | Trailing | activate at +12% unrealised; stop 6% below the peak | guide default |
| 6 | Analyst score threshold | ≥ 0.60 | guide default |
| 7 | Volatility band | ATR(14, 1h) between 0.40% and 4.00% of price | below: no move after costs; above: stop whipsaw |
| 8 | Max same-direction correlated crypto exposure | 1 position; ≤ 8% notional total | single-instrument cap |
| 9 | Daily loss limit · max tickets | −2% of equity **or** 2 stop-outs (whichever comes first) · max 3 tickets per day | survive bad days |
| 10 | Cost gate (F3) | spread ≤ 0.15% of price **and** round-trip cost ≤ 25% of ATR(14, 1h) | costs must not eat the move |
| 11 | Event blackout | ±30 min around high-impact US macro (CPI, FOMC, NFP) | don't enter into an event |
| 12 | Cooldown after a stop-out | 4 hours (4 × 1h bars) | no revenge re-entry |
| 13 | Gate ladder (three stages) | Stage A — live pilot (from lock): min volume · ≤ 1 ticket/day · ≤ 8 tickets · broker-side stop every ticket. Stage B — pilot gate: ≥ 14 calendar days and ≥ 30 closed trades (paper and/or live-pilot) → PASS when mean net PnL per trade > 0 → unlocks the 8% notional cap. Stage C — confirmation gate: ≥ 30 calendar days and ≥ 100 closed trades → PASS when mean net PnL per trade > 0 and bootstrap 95% CI lower bound > 0 → continued full size; scale only under a fresh pre-registration. STOP at any gate when mean ≤ 0 or max drawdown ≥ 15% of equity | fast track to live at bounded size; the gates now control size, not permission to start |

## 3. Gates fixed in advance

| Gate | Pass condition | What it unlocks |
|---|---|---|
| Phase 0 | This document locked and hashed · the §4c calibration table filled from the statement · the rules-only baseline of H1 yields ≥ 100 signals on the 24-month window (baseline measurement only — no tuning) | Start of Phase 1 build |
| Phase 1 | The 14-point Phase 1 audit checklist in `build_runbook_phase1_2.md` is all ✓ | Paper desk + Stage A live pilot |
| Stage A — live pilot | Permitted at lock. Min volume · ≤ 1 ticket/day · ≤ 8 tickets total · broker-side stop every ticket · 0 unresolved UNPROTECTED | Live experience and slippage measurement at bounded loss |
| Stage B — pilot gate | ≥ 14 calendar days and ≥ 30 closed trades (paper and/or live-pilot), mean net PnL per trade > 0 | The 8% notional cap (the ceiling; minimum volume remains allowed) |
| Stage C — confirmation gate | ≥ 30 calendar days and ≥ 100 closed trades, mean > 0 and bootstrap 95% CI lower bound > 0 | Continued full size; scale only under a fresh pre-registration |

## 4. Risk arithmetic, pre-committed

- Per trade at full size: 8% notional × 6% stop = **0.48% of equity at risk** before slippage.
- Stage A bounded loss: 8 tickets × minimum-volume notional × 6% stop (+ costs). The figure is computed from the statement (§4c) and written in the ledger before ticket 1.
- In Stage A the size is the **minimum volume the contract spec allows** — far below the 8% cap; the cap does not apply until Stage B passes.
- Worst day allowed: the first of −2% equity or 2 stop-outs (≈ 0.96% before slippage).
- Ruin definition: equity ≤ 70% of phase-start equity (30% drawdown).
- Action rule: if the risk-of-ruin bootstrap (≥ 10,000 paths, seed recorded) shows P(ruin) > 5% at the chosen size, halve the size and rerun the table.
- No leverage increase; position size is set by the notional cap in force, not by available margin.

### 4a. Forward-ledger rules (the watcher) — what makes the clock count

- **Only a live, forward ledger counts.** Historical data never counts as forward evidence, and the LLM analyst is never evaluated on historical bars (look-ahead).
- **Start date:** recorded in the ledger as the first 1h bar evaluated forward under *this locked version's rules and thresholds*. If the watcher was running under earlier rules, those days do not count — reset start_date to the lock date.
- **Statement cut-off:** the calibration statement closes at least one day before the lock date. No historical row is ever appended to the ledger.
- The ledger records, every cycle: scan (timestamp · instrument · price · source) · filter result with reason code F1–F10 · analyst score JSON · ticket (issued/expired/executed) · fill · daily equity snapshot · incidents.
- **Closed trades** = paper trades and live-pilot closed trades, each tagged with its mode; both count toward the Stage B and Stage C samples. A signal that was filtered out is not a trade; an open position is not a closed trade.
- **No peeking:** PnL is read only at a gate.

### 4b. Analyst provider — NVIDIA API

The ANALYST role is provider-agnostic: any OpenAI-compatible chat-completions endpoint. The provider is NVIDIA (`https://integrate.api.nvidia.com/v1`); `decision_mode` values are `rules_only` and `llm_on`.

Unchanged: strict JSON `{"score": 0.0–1.0, "rationale": "...", "red_flags": [...]}`, threshold 0.60, invalid JSON or timeout → score 0, temperature 0, no LLM in the protective path, forward-only evaluation, spend ledger.

Lost vs xAI Grok: live X search. The score uses the numeric metrics only.

The exact model id is part of the experiment: record it in the ledger; changing it = a new version.

### 4c. History-Assisted Calibration (calibration only — never evidence)

**Rule.** Your ThinkMarkets account history — the statement covering trades closed before the lock date — is allowed to set the **cost model, the contract facts and the instrument whitelist** before the first live ticket. It is **not** a signal, **not** a closed trade, **not** evidence for H1, and it cannot move a gate.

| Calibration item | Taken from the statement | Enters the record as | Value |
|---|---|---|---|
| Round-trip cost (spread + commission + slippage) as % of notional | entry/exit prices vs bid-ask; commission column | fixed cost floor used in every paper and live PnL | TO FILL |
| Overnight swap per night (incl. 3× Friday) | swap column / balance operations | holding cost in the ledger | TO FILL |
| SOL/USD contract facts: contract size, minimum volume, margin | statement + platform instrument info | Stage A ticket size and bounded-loss figure | TO FILL |
| Stage A bounded loss = 8 × minimum-volume notional × 6% stop + costs | calculated from the row above | written in the ledger before ticket 1 | TO FILL |
| Instrument whitelist — instruments with real fills and spread inside the F3 gate (≤ 0.15%) | statement | universe for Stage A–C (SOL/USD required) | TO FILL |
| Broker behaviour: median fill lag, requotes/rejections, stop-order fill price vs stop price | orders vs fills | plumbing sign-off; slippage stress factor | TO FILL |
| Per-trade return dispersion at the same 6% stop distance | closed positions | standard error of the mean at n = 30 and n = 100 | TO FILL |
| Statement period · number of closed trades | statement | proves the window ends before the lock date | TO FILL |

**Rules for using it**

- The statement window must end **before the lock date**. No row may overlap the forward ledger (no look-ahead).
- Calibration sets the **cost floor** and the **whitelist** only. It does not change any of the 13 thresholds in §2.
- If the statement shows a §2 threshold is infeasible (e.g. the F3 cost gate would block nearly every signal), that is a **pre-lock** finding: record it, issue a new version, then lock. After any forward result is seen, thresholds are never changed.
- Once v1.3 is locked, the cost model in this table is fixed — it is never revised in either direction.
- Calibrated values do not count toward any gate. A gate is computed only from the forward ledger (§4a).

## 5. What falsifies H1

Mean net PnL per trade ≤ 0 at a gate (Stage B or Stage C).

## 6. Change log

| Version | Date | Change | Locked? |
|---|---|---|---|
| v1.0 | 2 Jan 2027 | Initial proposal — all 13 blanks filled | superseded before locking |
| v1.1 | 2 Jan 2027 | Blank #13 split into pilot (14 d / 30 trades) and confirmation (30 d / 100 trades) gates; forward-ledger rules added | superseded by v1.2 before locking |
| v1.2 | 2 Jan 2027 | Live pilot (Stage A) permitted from lock; gates now unlock size (Stage B → 8% cap; Stage C → scale); ANALYST provider NVIDIA API (llm_on); ledger counts paper + live-pilot closed trades | superseded by v1.3 before locking |
| v1.3 | 2 Jan 2027 | History-assisted fast track: §4c calibration from the ThinkMarkets statement (cost model, contract facts, whitelist, bounded-loss figure before ticket 1); Stage A cap 20 → 8 tickets; 8% cap stated as a ceiling; history excluded from samples and evidence | **PROPOSED — awaiting the statement and your confirmation** |

## 7. Sign-off

- [ ] I confirm v1.3 as written → the hash in `preregistration_v1_3.LOCK.txt` is the locked version.
- [ ] I change these fields (list them) → this becomes v1.4 before locking.
