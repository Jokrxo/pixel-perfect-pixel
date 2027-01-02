# Live-Migration Path — adapter audit + cutover checklist

Prepared 2027-01-02 · baseline `origin/main` `6afe207` · **verdict today: NO-GO** (`live_preflight` exit 2)

## A. Broker adapter audit — what's actually missing

`BROKER_ADAPTER` is a **configuration flag only** — there is no broker
adapter module in the codebase at all:

| Required for live MT5 | Present today |
|---|---|
| Order-placement interface (`BrokerAdapter` protocol: quote/order_send/position queries) | **None — zero order paths exist anywhere** |
| Simulation adapter | Implicit — `backtest/engine.py` + `forwardtest/` replay fills; no adapter abstraction |
| Live MT5 adapter (`mt5.order_send`, SL/TP attach, retcode handling, `UncertainStateError` on ambiguous fills) | **Missing — must be built** (see `docs/future_adapter_guide.md`) |
| Server name + live-account check | `live_preflight.check_mt5_live()` — attach, `trade_mode==REAL`, server echo |
| Symbol suffix mapping (e.g. `XAUUSD` vs broker variant) | Demo spec exists (`config/xauusd_demo_symbol_spec.json`); live variant unknown until live terminal attach |
| Min lot / margin floor validation | `check_mt5_live` reads `volume_min`; margin floor needs live instrument info |
| SL/TP validation (`trade_stops_level`, freeze level) | `symbol_info` available when attached; not yet wired into a validator |
| Kill-switch / max-daily-loss guard | v2.2 risk model defines −2% daily kill; no live-side enforcer module yet |
| Position reconciliation on restart | **Missing** — DB has position tables; no startup reconcile routine vs `mt5.positions_get()` |

Existing fail-closed seams that DO work: `forwardtest/logger.py` refuses to
write unless sim/demo + `LIVE_TRADING_ENABLED=false`; `advisory.py` refuses
when live is enabled; every spend is ledger-capped.

**Bottom line:** "live" today = build the adapter module first; the safety
harness around it already exists and this turn adds the gate that blocks it.

## B. Go-live gate (fail-closed, already running)

`PYTHONPATH=src python -m trading_team.live_preflight` — exit 0 GO / 2 NO-GO.
Today: **NO-GO** on 4 of 5 items:

- `demo_fills` — FILL_CONFIRMED 0/10 (forward ledger only; statement trades are §4c calibration, never evidence)
- `rollover_spreads` — 0 spread rows observed vs 21pt peak
- `real_advisory` — **PASS** (8 valid real-provider rows ≥5)
- `mt5_live_account` — MT5 attach fails / demo-only terminal
- `operator_confirmed` — `GO_LIVE_OPERATOR_CONFIRMED` unset by design

Even a GO here does not flip anything — the operator sets
`EXECUTION_MODE=live`, `LIVE_TRADING_ENABLED=true`, `BROKER_ADAPTER=mt5`
manually after reviewing the report.

## C. Step-by-step live cutover (operator)

1. **Account:** open/link a **live** ThinkMarkets MT5 account (separate
   login from demo 45746240). Fund it. The recommended margin floor for the
   XAUUSD track is ~$15k; below that the desk must run the reduced-lot risk
   tier (v5 `below_min_lot` bands — expect skip-heavy behaviour under ~$5k).
2. **Verify instrument parity on live:** symbol name/suffix, contract size
   100 oz, digits, min volume, swap long/short, stops_level — capture via the
   same `scripts/populate_demo_spec.py` flow into a **live** spec file.
3. **Build the adapter** (engineering task, ordered):
   `src/trading_team/brokers/mt5_adapter.py` implementing the
   `docs/future_adapter_guide.md` contract — `order_send` with SL/TP attached
   atomically, retcode→fill mapping, `UncertainStateError` on timeouts,
   `positions_get()` reconcile on startup, daily-loss kill-switch.
4. **Close the demo gate first:** ≥10 forward FILL_CONFIRMED on demo with
   0 UNPROTECTED + rollover spread rows captured near 22:00 UTC.
5. **Re-run `live_preflight`** on the live terminal — expect all 5 items PASS.
6. **Operator sets** `GO_LIVE_OPERATOR_CONFIRMED=true` (out-of-band), then
   the three env flips — **attended first ticket only**, micro-lot,
   broker-side stop verified on the ticket before release.
7. **First live ticket = plumbing check:** micro-lot attended trade,
   reconcile fill vs ticket, confirm stop attached at broker, record
   FILL_CONFIRMED + slippage in the forward log. Then STOP and report —
   Stage A caps (≤1 ticket/day, ≤8 total) apply from the v1.3 lock.

## D. What this deliberately does NOT do

- No env flags flipped; `GO_LIVE_OPERATOR_CONFIRMED` remains the operator's alone.
- No adapter built — the audit lists the work; building it before the demo
  gate passes is wasted surface area.
- No `FILL_CONFIRMED` rows fabricated — statement fills are §4c calibration.
