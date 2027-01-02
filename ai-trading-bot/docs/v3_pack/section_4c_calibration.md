# §4c Calibration — draft fill from `trade_reports_2027-01-02.csv`

Source: `data/forward_test/imports/trade_reports_2027-01-02.csv` (5,192 B, dropped 2027-01-02 13:59). Parsed read-only by `forwardtest/statement_ingest.py` → `reports/statement_calibration_20270102.md`. Account `CFD-…240`, ZAR, coverage **2026-12-24 → 2026-12-30**, 41 closed trades.

**Statement window ends before any lock date** — compatible with §4c cut-off rule. Calibration only: zero rows appended to `forward_test_log.jsonl`.

| Calibration item | Value | Confidence |
|---|---|---|
| Round-trip cost (spread + commission + slippage) as % of notional | **Commission = 0.00 on all 41 trades** (ThinkTrader CFD, commission-free — matches demo spec capture). Residual embedded spread+slippage ≈ **0.00 ZAR median per trade** (range −0.19…+0.23 ZAR at ~17.86 ZAR/USD) — i.e. statement-level residuals are sub-cent; the real cost is the quoted spread baked into fill prices | CONFIRMED |
| Overnight swap per night (incl. 3× Friday) | **SOLUSD: −0.22 ZAR / 100-qty / night; −0.02 ZAR / 10-qty** (two holds spanning 22:00 UTC on 2026-12-27 & 12-29). XAUUSD: no overnight holds in window → swap unobserved here | SOLUSD CONFIRMED, XAUUSD PENDING |
| SOL/USD contract facts | SOLUSD trades on this account: qty 10 & 100 filled; implied unit ≈ 0.01 SOL per qty-1 (P/L consistency). Contract size / min volume / margin still need the instrument-info page | PARTIAL — instrument-info still needed |
| Stage A bounded loss = 8 × min-vol notional × 6% + costs | **BLOCKED** — needs SOLUSD minimum volume + contract size from the instrument-info page | TO FILL |
| Instrument whitelist | Candidates with real fills: XAUUSD (10), ETHUSD (15), BTCUSD (4), NAS100 (4), **SOLUSD (6)**, XRPUSD (1), USDJPY (1). F3 spread ≤0.15% unverifiable from statement (no spread column) → whitelist stays PENDING live spread check | PARTIAL |
| Broker behaviour (fill lag, requotes, stop fill vs stop price) | **All 41 trades carried SL=0 / TP=0** — discretionary trading with no attached stops; no stop-fill data exists to reconcile. Fill lag/requotes not visible in this export | CONFIRMED ABSENT — plumbing sign-off still needed |
| Per-trade return dispersion at 6% stop | Computable: 41 P/L rows in ZAR (range −195.34…+39.77 ZAR). Dispersion usable for SE estimate once converted to stop-normalised R | DATA PRESENT |
| Statement period · closed trades | 2026-12-24 → 2026-12-30 · 41 closed | CONFIRMED |

## Remaining §4c blockers

1. **SOL/USD instrument-info** — contract size, minimum volume, margin, swap long/short (screenshot or numbers from ThinkTrader instrument page). Blocks the bounded-loss figure.
2. **No per-trade spread column** — rollover spread vs 21pt and the F3 ≤0.15% gate cannot be verified from statements; needs a live Market Watch / tick capture on the demo.
3. **XAUUSD swap** — no overnight XAUUSD hold in this window; swap long/short still only the screenshot-captured demo spec (−12.6/−4.6 pt).
4. FX: statement P/L is in **ZAR**; implied ~17.86 ZAR/USD. §4c figures should be recorded in ZAR with the rate noted.

## Effect on v1.3 status

Remains **PROPOSED** — table is partially filled; items 1–3 above are the pre-lock gaps. Operator sign-off required before lock regardless.
