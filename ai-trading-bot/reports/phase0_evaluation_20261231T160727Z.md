# Phase 0 Report - EVALUATION
Generated: 2026-12-31 16:07 UTC

Data source: csv:data/historical (source: Strategy Builder Professional (Premium) - H1 CSV export (UTC-aligned))

## XAUUSD - baseline_donchian_breakout
Windows: 12 | combos tested per window: 4 | total IS runs: 48
Data issues: {'gap': 150}

| Window | IS range | OOS range | Best params | OOS trades | OOS pnl |
|---|---|---|---|---|---|
| w0 | 2024-01-01->2024-06-29 | 2024-06-29->2024-08-28 | lookback=20,atr_mult=1.5 | 964 bars / 53 | +195.65 |
| w1 | 2024-03-01->2024-08-28 | 2024-08-28->2024-10-27 | lookback=20,atr_mult=1.5 | 987 bars / 49 | -395.03 |
| w2 | 2024-04-30->2024-10-27 | 2024-10-27->2024-12-26 | lookback=40,atr_mult=1.5 | 959 bars / 34 | +527.02 |
| w3 | 2024-06-29->2024-12-26 | 2024-12-26->2025-02-24 | lookback=40,atr_mult=2.0 | 939 bars / 30 | +54.23 |
| w4 | 2024-08-28->2025-02-24 | 2025-02-24->2025-04-25 | lookback=40,atr_mult=2.0 | 988 bars / 30 | +582.79 |
| w5 | 2024-10-27->2025-04-25 | 2025-04-25->2025-06-24 | lookback=40,atr_mult=2.0 | 962 bars / 28 | -73.62 |
| w6 | 2024-12-26->2025-06-24 | 2025-06-24->2025-08-23 | lookback=40,atr_mult=2.0 | 1008 bars / 28 | -78.57 |
| w7 | 2025-02-24->2025-08-23 | 2025-08-23->2025-10-22 | lookback=40,atr_mult=1.5 | 964 bars / 43 | +940.60 |
| w8 | 2025-04-25->2025-10-22 | 2025-10-22->2025-12-21 | lookback=40,atr_mult=1.5 | 985 bars / 29 | -32.36 |
| w9 | 2025-06-24->2025-12-21 | 2025-12-21->2026-02-19 | lookback=40,atr_mult=1.5 | 936 bars / 24 | +260.90 |
| w10 | 2025-08-23->2026-02-19 | 2026-02-19->2026-04-20 | lookback=40,atr_mult=1.5 | 943 bars / 19 | +289.92 |
| w11 | 2025-10-22->2026-04-20 | 2026-04-20->2026-06-19 | lookback=40,atr_mult=1.5 | 1010 bars / 35 | +6.26 |

**Aggregate OOS:** trades=402 wins=156 losses=246 win_rate=39% PF=1.226 expectancy=+0.112R (+5.67) maxDD=5.8% skipped=35 (overlap=0 below_min_lot=35) rejected=0 expired=0
Longest losing streak (OOS): 7

| Criterion | Actual | Required | Pass |
|---|---|---|---|
| Expectancy per OOS trade | 0.112R | >= 0.05R | YES |
| Profit factor (OOS) | 1.226 | >= 1.15 | YES |
| Max drawdown (OOS) | 5.8% | <= 15.0% | YES |
| OOS trade count | 402 | >= 30 | YES |
| Profitable OOS windows | 67% (8/12) | >= 60.0% | YES |

## VERDICT (XAUUSD baseline_donchian_breakout): **PROCEED**

## Notes
- Pre-registration: config\phase0_preregistration_v5.json sha256:5ec8549c5c73c35f locked 2026-12-31T16:10:00Z by Luthando Zulu
- Rolling WF interpretation: window IS/OOS blocks never overlap; declared ranges bound the total span.
- Multiple-testing disclosure: 4 combos per window x 12 windows = 48 IS runs; selection bias is real and disclosed.

---
Every run above is reported, including failures. No result has been selected, tuned or withheld to meet a target.