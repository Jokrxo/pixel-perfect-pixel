"""Min-lot / equity parity check (read-only).

The v4 skip audit showed 35 below_min_lot skips: 0.5% risk on $10k can't
fund a >=0.01-lot position at wide ATR stops. This helper answers, BEFORE
the forward-test clock starts: at what demo equity does the same failure
mode disappear for the observed XAUUSD ATR distribution?

CLI:
  python -m trading_team.forwardtest.parity --equity 10000 [--data data/historical/XAUUSD_H1.csv]
"""

from __future__ import annotations

import argparse
import math
import sys
from pathlib import Path

from ..models import Instrument, INSTRUMENTS


def required_volume_lots(
    equity: float,
    risk_per_trade: float,
    stop_distance_price: float,
    instrument: Instrument,
) -> float:
    """Risk-compliant volume (pre-margin). If below min_lot, the trade
    is skipped by the engine — same rule as the backtest."""
    if stop_distance_price <= 0:
        return 0.0
    risk_amount = equity * risk_per_trade
    per_lot_risk = stop_distance_price * instrument.contract_size * instrument.quote_to_account_rate
    return instrument.round_volume(risk_amount / per_lot_risk)


def min_equity_for_stop(
    stop_distance_price: float,
    risk_per_trade: float,
    instrument: Instrument,
    target_lots: float | None = None,
) -> float:
    """Equity needed to take `target_lots` (default min_lot) at this stop."""
    lots = target_lots or instrument.min_lot
    per_lot_risk = stop_distance_price * instrument.contract_size * instrument.quote_to_account_rate
    return lots * per_lot_risk / risk_per_trade


def atr_distribution(csv_path: str, period: int = 14) -> list[float]:
    """ATR(14) series from a SYMBOL_TF.csv (timestamp,o,h,l,c)."""
    import csv as csvmod

    rows = []
    with open(csv_path, newline="", encoding="utf-8") as f:
        for r in csvmod.DictReader(f):
            rows.append((float(r["high"]), float(r["low"]), float(r["close"])))
    trs = [
        max(h - l, abs(h - rows[i - 1][2]), abs(l - rows[i - 1][2]))
        for i, (h, l, c) in enumerate(rows[1:], 1)
    ]
    return [sum(trs[i - period : i]) / period for i in range(period, len(trs))]


def report(symbol: str, equity: float, risk_per_trade: float, csv_path: str) -> str:
    inst = INSTRUMENTS[symbol]
    atrs = atr_distribution(csv_path)
    atrs.sort()
    lines = [
        f"Min-lot parity report — {symbol} (contract {inst.contract_size}, "
        f"min_lot {inst.min_lot}, step {inst.lot_step})",
        f"demo equity assumption: {equity:.2f} | risk/trade: {risk_per_trade:.3%}",
        f"ATR(14) percentiles over {len(atrs)} observations:",
    ]
    for pct in (0.5, 0.75, 0.9, 0.95, 0.99):
        a = atrs[int(pct * (len(atrs) - 1))]
        # v4 stops = atr_mult * ATR; show at the winning atr_mult range
        for mult in (1.5, 2.0):
            stop = mult * a
            vol = required_volume_lots(equity, risk_per_trade, stop, inst)
            need = min_equity_for_stop(stop, risk_per_trade, inst)
            flag = "SKIP below_min_lot" if vol < inst.min_lot else f"ok vol={vol:.2f}"
            lines.append(
                f"  p{pct*100:.0f} ATR={a:.2f} stop@{mult}x={stop:.2f}: "
                f"{flag} | equity needed for min_lot: {need:,.0f}"
            )
    return "\n".join(lines)


def tier_table(
    symbol: str,
    equities: list[float],
    risk_per_trade: float,
    csv_path: str,
    stops_level_points: float = 0.0,
) -> str:
    """Skip-rate sensitivity across equity tiers.

    For each equity, the share of historical ATR observations whose
    1.5x/2.0x stop distance would fall below min_lot — the expected
    below_min_lot skip rate vs v4's 35/387 (9.0%).
    `stops_level_points` (broker min SL distance) raises the floor stop.
    """
    inst = INSTRUMENTS[symbol]
    atrs = sorted(atr_distribution(csv_path))
    n = len(atrs)
    floor = stops_level_points * inst.point_size
    lines = [
        f"Equity-tier skip-rate table - {symbol} | risk/trade {risk_per_trade:.3%} | "
        f"min_lot {inst.min_lot} | stops_level {stops_level_points}pt",
        f"{'equity':>10} | {'skip@1.5xATR':>13} | {'skip@2.0xATR':>13} | "
        f"{'worst-stop equity needed':>24}",
        "-" * 70,
    ]
    worst = max(atrs) * 2.0 + floor
    need_worst = min_equity_for_stop(worst, risk_per_trade, inst)
    for eq in equities:
        shares = []
        for mult in (1.5, 2.0):
            skips = sum(
                1 for a in atrs
                if required_volume_lots(eq, risk_per_trade, max(mult * a, floor), inst)
                < inst.min_lot
            )
            shares.append(f"{skips}/{n} ({skips/n:.1%})")
        lines.append(f"{eq:>10,.0f} | {shares[0]:>13} | {shares[1]:>13} | {need_worst:>24,.0f}")
    return "\n".join(lines)


def main() -> int:
    ap = argparse.ArgumentParser(prog="forwardtest.parity")
    ap.add_argument("--equity", type=float, required=True)
    ap.add_argument("--risk", type=float, default=0.005)
    ap.add_argument("--symbol", default="XAUUSD")
    ap.add_argument("--data", default="data/historical/XAUUSD_H1.csv")
    ap.add_argument("--tiers", default=None,
                    help="comma-separated equity levels for the skip-rate table")
    ap.add_argument("--stops-level", type=float, default=0.0,
                    help="broker min SL distance in points (raises floor stop)")
    args = ap.parse_args()
    if not Path(args.data).exists():
        print(f"no data file {args.data}", file=sys.stderr)
        return 2
    print(report(args.symbol, args.equity, args.risk, args.data))
    if args.tiers:
        eqs = [float(x) for x in args.tiers.split(",")]
        print()
        print(tier_table(args.symbol, eqs, args.risk, args.data, args.stops_level))
    return 0


if __name__ == "__main__":
    sys.exit(main())
