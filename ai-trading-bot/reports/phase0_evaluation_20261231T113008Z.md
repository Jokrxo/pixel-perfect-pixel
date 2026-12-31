# Phase 0 Report - EVALUATION
Generated: 2026-12-31 11:30 UTC

Data source: csv:data/historical (source: Strategy Builder Professional (Premium) - H1 CSV export (UTC-aligned))

## XAUUSD - baseline_donchian_breakout
Windows: 12 | combos tested per window: 4 | total IS runs: 48
Data issues: {'gap': 150}

| Window | IS range | OOS range | Best params | OOS trades | OOS pnl |
|---|---|---|---|---|---|
| w0 | 2024-01-01->2024-06-29 | 2024-06-29->2024-08-28 | lookback=40,atr_mult=1.5 | 964 bars / 38 | +269.05 |
| w1 | 2024-03-01->2024-08-28 | 2024-08-28->2024-10-27 | lookback=20,atr_mult=1.5 | 987 bars / 49 | -415.46 |
| w2 | 2024-04-30->2024-10-27 | 2024-10-27->2024-12-26 | lookback=40,atr_mult=1.5 | 959 bars / 34 | +513.04 |
| w3 | 2024-06-29->2024-12-26 | 2024-12-26->2025-02-24 | lookback=40,atr_mult=2.0 | 939 bars / 30 | +39.34 |
| w4 | 2024-08-28->2025-02-24 | 2025-02-24->2025-04-25 | lookback=40,atr_mult=2.0 | 988 bars / 30 | +574.02 |
| w5 | 2024-10-27->2025-04-25 | 2025-04-25->2025-06-24 | lookback=40,atr_mult=2.0 | 962 bars / 28 | -76.51 |
| w6 | 2024-12-26->2025-06-24 | 2025-06-24->2025-08-23 | lookback=40,atr_mult=2.0 | 1008 bars / 28 | -83.68 |
| w7 | 2025-02-24->2025-08-23 | 2025-08-23->2025-10-22 | lookback=40,atr_mult=1.5 | 964 bars / 43 | +924.40 |
| w8 | 2025-04-25->2025-10-22 | 2025-10-22->2025-12-21 | lookback=40,atr_mult=1.5 | 985 bars / 29 | -37.54 |
| w9 | 2025-06-24->2025-12-21 | 2025-12-21->2026-02-19 | lookback=40,atr_mult=1.5 | 936 bars / 24 | +256.19 |
| w10 | 2025-08-23->2026-02-19 | 2026-02-19->2026-04-20 | lookback=40,atr_mult=1.5 | 943 bars / 19 | +287.53 |
| w11 | 2025-10-22->2026-04-20 | 2026-04-20->2026-06-19 | lookback=40,atr_mult=1.5 | 1010 bars / 35 | +4.11 |

**Aggregate OOS:** trades=387 wins=152 losses=235 win_rate=39% PF=1.233 expectancy=+0.115R (+5.83) maxDD=6.3% skipped=35 (overlap=0 below_min_lot=35) rejected=0 expired=0
Longest losing streak (OOS): 7

| Criterion | Actual | Required | Pass |
|---|---|---|---|
| Expectancy per OOS trade | 0.115R | >= 0.05R | YES |
| Profit factor (OOS) | 1.233 | >= 1.15 | YES |
| Max drawdown (OOS) | 6.3% | <= 15.0% | YES |
| OOS trade count | 387 | >= 30 | YES |
| Profitable OOS windows | 67% (8/12) | >= 60.0% | YES |

## VERDICT (XAUUSD baseline_donchian_breakout): **PROCEED**

## Notes
- Pre-registration: config\phase0_preregistration_v4.json sha256:10b92483afe8487e locked 2026-12-31T12:00:00Z by Luthando Zulu
- Rolling WF interpretation: window IS/OOS blocks never overlap; declared ranges bound the total span.
- Multiple-testing disclosure: 4 combos per window x 12 windows = 48 IS runs; selection bias is real and disclosed.

---
Every run above is reported, including failures. No result has been selected, tuned or withheld to meet a target.