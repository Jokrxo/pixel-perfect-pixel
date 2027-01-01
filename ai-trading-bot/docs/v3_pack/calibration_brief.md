# Trading history — what it can and cannot fast-track

> Transcription of `Trading_History_Calibration_Brief.html` (sha256 84a69dcd…e3c42adbb5). Companion to prereg v1.3 §4c.

## 1. The short answer

ThinkMarkets history is genuinely useful — but for **what trading costs and how the broker behaves**, not for whether the strategy works. It is calibration input, never evidence. Used that way it does two real things: the cost numbers become measured instead of assumed, and the live-pilot stage shrinks from ≤ 20 tickets to ≤ 8.

It does **not** lift the two bars that set the calendar: 30 closed trades / 14 days (Stage B) and 100 closed trades / 30 days (Stage C). Those are counts of trades the desk took **forward, under these rules**. Past trades were discretionary — different rules, no pre-registration, and the benefit of hindsight. Counting them would be the exact look-ahead the Phase 0 design exists to block.

## 2. What the statement buys

| What we extract | Why it matters | What it changes |
|---|---|---|
| **Your real cost per round trip** — spread actually paid, commission, slippage | Cost is the first thing that decides whether a 6% stop can pay | The cost floor in every paper and live PnL calculation |
| **Swap charged per night** (incl. 3× Friday) | Overnight holds pay swap; the hypothesis holds up to 24 h | Holding-cost line in the ledger |
| **Contract facts** — contract size, minimum volume, margin for SOL/USD | The Stage A ticket size and the worst-case loss are currently estimates | The Stage A bounded-loss figure, in currency, written down before ticket 1 |
| **Broker behaviour** — fill lag, requotes/rejections, where stops actually filled vs where they sat | The plan depends on a broker-side stop being honoured | Plumbing sign-off: what "the stop is attached" has to look like in practice |
| **Spread by time of day** vs the F3 gate (≤ 0.15%) | If the spread is usually wider than the gate, the desk would sit idle | Feasibility check **before** locking — not discovered mid-pilot |
| **Dispersion of per-trade returns** at a similar 6% stop | Tells us the noise around the mean | Standard error at 30 and 100 trades — how much a gate result can be trusted |

The last one is worth being blunt about: it can come back saying 30 trades is too few to tell anything. That is useful to know before you trade, not after.

## 3. What it cannot buy

- **It does not count as closed trades.** Stage B and Stage C count only forward-ledger trades (paper and live-pilot) taken under this pre-registration.
- **It is not evidence for the hypothesis.** Discretionary trades with no fixed rules cannot confirm or refute H1.
- **It cannot change a threshold.** Calibration fixes the cost floor and the instrument whitelist only; the 13 numbers in §2 of v1.3 stay as written.
- **It cannot make a past win repeat.** Previous profits say the old approach made money — not that this desk will.
- **It cannot overlap the live period.** The statement has to end before the lock date; nothing historical enters the forward ledger.

## 4. What actually changes in v1.3

| | v1.2 | v1.3 |
|---|---|---|
| Stage A cap | ≤ 20 tickets (≤ 1/day) | ≤ 8 tickets (≤ 1/day) |
| Stage A worst case | 20 × min volume × 6% + costs | 8 × min volume × 6% + costs (60% smaller) |
| Cost model | taken from the spec sheet, checked later | measured from your statement, fixed before ticket 1 |
| Stage B gate | ≥ 14 days · ≥ 30 closed trades | unchanged |
| Stage C gate | ≥ 30 days · ≥ 100 closed trades | unchanged |

Where the time actually goes: once the paper desk is running (from the day the Phase 1 audit passes), the 14-day and 30-day floors are what set the pace — the 8-ticket cap no longer sits in front of them the way 20 tickets did. If you were planning to run **live only**, Stage B now arrives about 12 days earlier. And the 8% cap is a ceiling, not an obligation — minimum volume stays allowed at any stage.

## 5. What to export (10 minutes)

- **Account statement, longest available period** — ideally every closed position on the account.
- Include: **closed positions** (open/close time, direction, volume, entry price, exit price, swap, commission, profit), **orders**, and **balance operations** (deposits, withdrawals, swap, commission) so the numbers reconcile.
- Any format is fine — CSV, HTML or PDF export from ThinkTrader. CSV is best.
- **SOL/USD instrument info** — a screenshot or the numbers for contract size, minimum volume, margin/leverage and swap long/short.
- State the **reporting currency** and whether there were any withdrawals/deposits in the period.

Small history is fine: a handful of fills still fixes the cost numbers. Even a statement with almost no trades still gives the contract facts from the instrument-info page.

## 6. What comes back

- The §4c table of v1.3 **filled in** — cost floor, swap, contract facts, Stage A bounded loss in currency, whitelist, broker behaviour, dispersion, statement coverage.
- Any pre-lock finding (e.g. the F3 spread gate too tight for the actual spread) written up as a new version **before** anything is locked.
- Then, on your word, the hash lock for v1.3.
