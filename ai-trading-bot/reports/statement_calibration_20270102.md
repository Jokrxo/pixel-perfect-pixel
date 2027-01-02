# Statement Calibration — trade_reports_2027-01-02.csv

Generated: 2027-01-02T12:27:04.589068+00:00 · **CALIBRATION ONLY — never forward evidence (v1.3 §4c)**

- Account: `CFD-…240` · currency **ZAR**
  · balance 3.46 · equity 2.31
- Coverage: 2026-12-24 -> 2026-12-30 · trades: **41**
- Symbols: {"BTCUSD": 5, "XRPUSD": 1, "SOLUSD": 6, "ETHUSD": 14, "NAS100": 4, "XAUUSD": 10, "USDJPY": 1}
- Commission total: **0.0 ZAR** → commission-free
  CFD account confirmed (matches demo spec capture).
- Swap rows observed: 2
  - `125707810` SOLUSD swap -0.02 ZAR (2026-12-29T21:08:12+00:00 -> 2026-12-29T22:12:46+00:00)
  - `912814834` SOLUSD swap -0.22 ZAR (2026-12-27T21:23:03+00:00 -> 2026-12-27T22:16:09+00:00)
- Holds spanning 22:00 UTC rollover: 2
  → ['125707810', '912814834']
- Trades with no SL/TP attached: **41/41**
  (discretionary history; the desk's mandatory-stop rule is new discipline)
- Implied FX ≈ 17.86 ZAR/USD; residual cost (spread+slippage embedded):
  median -0.0 ZAR per trade (est.)
- **Spread column: MISSING — statement carries no per-trade spread field** — rollover spread vs 21pt
  remains UNRESOLVED from statements alone; needs live Market Watch capture.
- SOLUSD tradable on this account: **True**
  (whitelist candidate for v1.3; F3 spread ≤0.15% still unverified)
- XAUUSD trades: 10 (none crossed rollover here)

> History counts as calibration input only — zero rows appended to
> `forward_test_log.jsonl`; FILL_CONFIRMED count is unchanged.
