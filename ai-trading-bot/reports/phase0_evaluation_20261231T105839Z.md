# Phase 0 Report - EVALUATION
Generated: 2026-12-31 10:58 UTC

Data source: csv:data/historical (source: Strategy Builder Professional (Premium) - H1 CSV export (UTC-aligned))

## EURUSD - baseline_donchian_breakout
Windows: 12 | combos tested per window: 4 | total IS runs: 48
Data issues: {'gap': 150}

| Window | IS range | OOS range | Best params | OOS trades | OOS pnl |
|---|---|---|---|---|---|
| w0 | 2024-01-01->2024-06-29 | 2024-06-29->2024-08-28 | lookback=20,atr_mult=1.5 | 964 bars / 56 | -425.70 |
| w1 | 2024-03-01->2024-08-28 | 2024-08-28->2024-10-27 | lookback=20,atr_mult=2.0 | 987 bars / 38 | -349.97 |
| w2 | 2024-04-30->2024-10-27 | 2024-10-27->2024-12-26 | lookback=20,atr_mult=2.0 | 959 bars / 41 | -347.14 |
| w3 | 2024-06-29->2024-12-26 | 2024-12-26->2025-02-24 | lookback=20,atr_mult=2.0 | 939 bars / 40 | -315.33 |
| w4 | 2024-08-28->2025-02-24 | 2025-02-24->2025-04-25 | lookback=20,atr_mult=1.5 | 988 bars / 48 | +387.70 |
| w5 | 2024-10-27->2025-04-25 | 2025-04-25->2025-06-24 | lookback=20,atr_mult=1.5 | 962 bars / 47 | -366.75 |
| w6 | 2024-12-26->2025-06-24 | 2025-06-24->2025-08-23 | lookback=40,atr_mult=1.5 | 1008 bars / 34 | -240.86 |
| w7 | 2025-02-24->2025-08-23 | 2025-08-23->2025-10-22 | lookback=40,atr_mult=1.5 | 964 bars / 34 | -222.99 |
| w8 | 2025-04-25->2025-10-22 | 2025-10-22->2025-12-21 | lookback=20,atr_mult=2.0 | 985 bars / 34 | -59.15 |
| w9 | 2025-06-24->2025-12-21 | 2025-12-21->2026-02-19 | lookback=20,atr_mult=2.0 | 936 bars / 33 | +452.33 |
| w10 | 2025-08-23->2026-02-19 | 2026-02-19->2026-04-20 | lookback=20,atr_mult=2.0 | 943 bars / 38 | -553.92 |
| w11 | 2025-10-22->2026-04-20 | 2026-04-20->2026-06-19 | lookback=40,atr_mult=1.5 | 1010 bars / 35 | -95.88 |

**Aggregate OOS:** trades=478 wins=153 losses=325 win_rate=32% PF=0.865 expectancy=-0.088R (-4.47) maxDD=24.1% skipped=0 rejected=0 expired=0
Longest losing streak (OOS): 12

| Criterion | Actual | Required | Pass |
|---|---|---|---|
| Expectancy per OOS trade | -0.088R | >= 0.05R | NO |
| Profit factor (OOS) | 0.865 | >= 1.15 | NO |
| Max drawdown (OOS) | 24.1% | <= 15.0% | NO |
| OOS trade count | 478 | >= 30 | YES |
| Profitable OOS windows | 17% (2/12) | >= 60.0% | NO |

## VERDICT (EURUSD baseline_donchian_breakout): **STOP**

## XAUUSD - baseline_donchian_breakout
Windows: 12 | combos tested per window: 4 | total IS runs: 48
Data issues: {'gap': 150}

| Window | IS range | OOS range | Best params | OOS trades | OOS pnl |
|---|---|---|---|---|---|
| w0 | 2024-01-01->2024-06-29 | 2024-06-29->2024-08-28 | lookback=40,atr_mult=1.5 | 964 bars / 38 | +284.53 |
| w1 | 2024-03-01->2024-08-28 | 2024-08-28->2024-10-27 | lookback=40,atr_mult=1.5 | 987 bars / 36 | -372.29 |
| w2 | 2024-04-30->2024-10-27 | 2024-10-27->2024-12-26 | lookback=40,atr_mult=1.5 | 959 bars / 34 | +533.60 |
| w3 | 2024-06-29->2024-12-26 | 2024-12-26->2025-02-24 | lookback=40,atr_mult=2.0 | 939 bars / 30 | +61.66 |
| w4 | 2024-08-28->2025-02-24 | 2025-02-24->2025-04-25 | lookback=40,atr_mult=2.0 | 988 bars / 30 | +588.12 |
| w5 | 2024-10-27->2025-04-25 | 2025-04-25->2025-06-24 | lookback=40,atr_mult=2.0 | 962 bars / 28 | -71.75 |
| w6 | 2024-12-26->2025-06-24 | 2025-06-24->2025-08-23 | lookback=40,atr_mult=2.0 | 1008 bars / 28 | -72.82 |
| w7 | 2025-02-24->2025-08-23 | 2025-08-23->2025-10-22 | lookback=40,atr_mult=1.5 | 964 bars / 43 | +947.78 |
| w8 | 2025-04-25->2025-10-22 | 2025-10-22->2025-12-21 | lookback=40,atr_mult=1.5 | 985 bars / 29 | -30.38 |
| w9 | 2025-06-24->2025-12-21 | 2025-12-21->2026-02-19 | lookback=40,atr_mult=1.5 | 936 bars / 24 | +263.35 |
| w10 | 2025-08-23->2026-02-19 | 2026-02-19->2026-04-20 | lookback=40,atr_mult=1.5 | 943 bars / 19 | +291.11 |
| w11 | 2025-10-22->2026-04-20 | 2026-04-20->2026-06-19 | lookback=40,atr_mult=1.5 | 1010 bars / 35 | +7.51 |

**Aggregate OOS:** trades=374 wins=148 losses=226 win_rate=40% PF=1.264 expectancy=+0.129R (+6.50) maxDD=5.8% skipped=35 rejected=0 expired=0
Longest losing streak (OOS): 7

| Criterion | Actual | Required | Pass |
|---|---|---|---|
| Expectancy per OOS trade | 0.129R | >= 0.05R | YES |
| Profit factor (OOS) | 1.264 | >= 1.15 | YES |
| Max drawdown (OOS) | 5.8% | <= 15.0% | YES |
| OOS trade count | 374 | >= 30 | YES |
| Profitable OOS windows | 67% (8/12) | >= 60.0% | YES |

## VERDICT (XAUUSD baseline_donchian_breakout): **PROCEED**

## Notes
- Pre-registration: config\phase0_preregistration_v3.json sha256:fe89aeb17ea68712 locked 2026-12-31T09:15:00Z by Luthando Zulu
- Rolling WF interpretation: window IS/OOS blocks never overlap; declared ranges bound the total span.
- Multiple-testing disclosure: 4 combos per window x 12 windows = 48 IS runs; selection bias is real and disclosed.

---
Every run above is reported, including failures. No result has been selected, tuned or withheld to meet a target.