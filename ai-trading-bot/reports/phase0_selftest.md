# Phase 0 Report - SELFTEST
Generated: 2026-12-31 07:44 UTC

> **SYNTHETIC DATA - harness verification only.** This run exercises the backtest engine end-to-end. No strategy edge is claimed and no PROCEED/STOP verdict is issued. The real Phase 0 verdict requires a LOCKED pre-registration and authorised historical data.

## EURUSD - baseline_donchian_breakout
Windows: 5 | combos tested per window: 9 | total IS runs: 45

| Window | IS range | OOS range | Best params | OOS trades | OOS pnl |
|---|---|---|---|---|---|
| w0 | 2022-01-03->2022-09-30 | 2022-09-30->2022-12-29 | lookback=10,atr_mult=2.5 | 540 bars / 35 | -648.17 |
| w1 | 2022-04-03->2022-12-29 | 2022-12-29->2023-03-29 | lookback=40,atr_mult=2.5 | 540 bars / 19 | +578.32 |
| w2 | 2022-07-02->2023-03-29 | 2023-03-29->2023-06-27 | lookback=40,atr_mult=2.5 | 540 bars / 20 | +197.53 |
| w3 | 2022-09-30->2023-06-27 | 2023-06-27->2023-09-25 | lookback=40,atr_mult=2.5 | 540 bars / 14 | +282.08 |
| w4 | 2022-12-29->2023-09-25 | 2023-09-25->2023-12-24 | lookback=20,atr_mult=2.0 | 540 bars / 31 | +965.40 |

**Aggregate OOS:** trades=119 wins=50 losses=69 win_rate=42% PF=1.198 expectancy=+0.117R (+11.56) maxDD=14.1% skipped=0 rejected=0 expired=0
Longest losing streak (OOS): 13

## XAUUSD - baseline_donchian_breakout
Windows: 5 | combos tested per window: 9 | total IS runs: 45

| Window | IS range | OOS range | Best params | OOS trades | OOS pnl |
|---|---|---|---|---|---|
| w0 | 2022-01-03->2022-09-30 | 2022-09-30->2022-12-29 | lookback=40,atr_mult=1.5 | 540 bars / 37 | +1243.37 |
| w1 | 2022-04-03->2022-12-29 | 2022-12-29->2023-03-29 | lookback=40,atr_mult=1.5 | 540 bars / 27 | -534.91 |
| w2 | 2022-07-02->2023-03-29 | 2023-03-29->2023-06-27 | lookback=20,atr_mult=1.5 | 540 bars / 37 | +509.44 |
| w3 | 2022-09-30->2023-06-27 | 2023-06-27->2023-09-25 | lookback=20,atr_mult=1.5 | 540 bars / 36 | -269.66 |
| w4 | 2022-12-29->2023-09-25 | 2023-09-25->2023-12-24 | lookback=10,atr_mult=2.5 | 540 bars / 21 | +1144.73 |

**Aggregate OOS:** trades=158 wins=60 losses=98 win_rate=38% PF=1.273 expectancy=+0.129R (+13.25) maxDD=11.5% skipped=31 rejected=0 expired=0
Longest losing streak (OOS): 9

## Notes
- Synthetic provider: seeded random walk — deterministic, reproducible.
- Cost model: placeholder assumptions in DEFAULT_COST_MODEL (docs note).
- No user strategy hypothesis has been evaluated — baseline exerciser only.
- Random seed: 42

---
Every run above is reported, including failures. No result has been selected, tuned or withheld to meet a target.