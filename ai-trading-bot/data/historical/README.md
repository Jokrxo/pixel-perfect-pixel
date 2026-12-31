# Authorised historical data goes here

Place user-supplied exports as `<SYMBOL>_<TIMEFRAME>.csv`, e.g.
`EURUSD_H1.csv`, `XAUUSD_H1.csv`.

```
timestamp,open,high,low,close[,volume]
2024-01-01T00:00:00Z,1.1040,1.1048,1.1035,1.1046
```

Requirements: UTC timestamps, ascending, H1 or slower (locked prereg
uses H1). The source and usage permission must be declared in
`config/phase0_preregistration.json` §3 — the evaluation refuses
without it.
