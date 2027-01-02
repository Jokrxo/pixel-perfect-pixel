# Forward-test log schema (baseline)

File: `data/forward_test/forward_test_log.jsonl` — one JSON object per
lifecycle event, appended in order. This is the record of truth for the
attended forward test; it is compared to the v4 expectations
(+0.115R expectancy, PF 1.233, 6.3% maxDD).

Writer: `trading_team.forwardtest.ForwardTestLog` — refuses to write if
`LIVE_TRADING_ENABLED=true` or `EXECUTION_MODE` is not `simulation`/`demo`.

## Events

| event | meaning | required extras |
|---|---|---|
| `SIGNAL` | rules-only signal on a closed H1 bar | side, strategy, planned_entry, stop_loss |
| `TICKET_ISSUED` | ticket passed risk checks, ready for human execution | volume_lots, stop_loss, expires implied by note |
| `FILL_CONFIRMED` | user manually entered the demo fill | fill_price, fill_time_utc, entered_by, broker_stop_confirmed |
| `TICKET_EXPIRED` | ticket lapsed unfilled | note |
| `TICKET_REJECTED` | broker/user rejected | note |
| `SKIPPED` | engine skipped a signal | skip_reason: position_overlap \| below_min_lot \| risk_rejected |
| `POSITION_CLOSED` | position closed (SL/TP/manual/time) | fill_price, realised_pnl, commission_usd, swap_usd |
| `SNAPSHOT` | periodic equity/balance mirror | equity, balance, drawdown_pct |

## Field contract

- `ts_utc`, `event`, `ticket_id`, `symbol` — always present.
- `broker_stop_confirmed=true` is required on `FILL_CONFIRMED`; anything
  else tags the row `[UNPROTECTED POSITION]` and blocks new tickets (v2.2 §12).
- `entered_by` (human attribution) is mandatory on `FILL_CONFIRMED`.
- `commission_usd`, `swap_usd`, `slippage_points` capture the REALISED
  costs — the parity evidence against the v4 assumptions (D-07).
- `vs_v4_expectancy_r` optional rolling comparison to the v4 baseline.
