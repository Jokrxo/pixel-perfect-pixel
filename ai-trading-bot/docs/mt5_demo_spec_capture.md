# Capturing XAUUSD Symbol Properties — MT5 ThinkMarkets demo

Purpose: reconcile the broker's actual contract against the v4 locked
assumptions **before** the forward-test clock starts. Every blank field is
UNVERIFIED (fail-closed); every mismatch requires a v5 lock.

## Steps

1. Open MT5 on the **ThinkMarkets demo** account (ThinkZero if that is the
   intended demo type — record which).
2. `Ctrl+M` (Market Watch) -> right-click `XAUUSD` -> **Specification**.
3. Transcribe each field into
   `config/xauusd_demo_symbol_spec.json` (copy of the template), under
   `actual`. Fill `captured_utc` and `captured_by`.
4. Run:
   ```
   PYTHONPATH=src .venv/Scripts/python -m trading_team.demo_parity \
       --spec config/xauusd_demo_symbol_spec.json \
       --checklist-out reports/v5_checklist.md
   ```

## Field map (template field -> MT5 Specification panel)

| template field | MT5 panel field | v4 assumption |
|---|---|---|
| `contract_size_oz` | Contract size | 100 oz |
| `digits` | Digits | 2 |
| `point_size` | derived: 1 point = 10^-digits | 0.01 |
| `volume_step_lot` | Volume step | 0.01 |
| `min_lot` | Minimal volume | 0.01 |
| `max_lot` | Maximal volume | 100 |
| `spread_typical_points` | Spread (typical, observe quotes) | 25 pt |
| `spread_peak_points` | observed widest spread (rollover/news) | not assumed |
| `swap_long_points` | Swap long | -30 pt |
| `swap_short_points` | Swap short | +10 pt |
| `swap_3day_day` | 3-days swap | unknown |
| `rollover_hour_utc` | server midnight vs UTC offset | 22:00 UTC |
| `commission_per_lot_side_usd` | account schedule (ThinkZero) | $3.50/side ($7 round-turn) |
| `stops_level_points` | Stops level (min SL/TP distance) | not assumed |

## Notes

- Commission is not in the Specification panel — confirm the account's
  commission schedule from the ThinkMarkets demo terms or a test order.
- `spread_peak_points` and `stops_level_points` have no v4 assumption —
  record them anyway; stops_level affects the floor SL distance in
  `forwardtest.parity --stops-level`.
- Exit codes: `0` = full parity, `1` = mismatch (v5 required),
  `2` = fields still UNVERIFIED.
