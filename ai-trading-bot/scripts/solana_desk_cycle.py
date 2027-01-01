"""Run N bounded solana_desk cycles (paper-first).

Usage:
    PYTHONPATH=src python scripts/solana_desk_cycle.py --cycles 1
    PYTHONPATH=src python scripts/solana_desk_cycle.py --cycles 8 --sleep 60

Refuses (exit 2) when SOLANA_DESK_ENABLED != true — fail-closed.
Zero order paths: paper executor logs fills only; the live executor
always raises (no keypair in repo).
"""

from __future__ import annotations

import argparse
import sys
import time

from trading_team.exceptions import ConfigError
from trading_team.solana_desk.desk import TradingDesk


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--cycles", type=int, default=1)
    ap.add_argument("--sleep", type=float, default=0.0,
                    help="seconds between cycles (blueprint: 60)")
    ap.add_argument("--balance", type=float, default=280.0)
    args = ap.parse_args()

    try:
        desk = TradingDesk(starting_balance=args.balance)
    except ConfigError as e:
        print(f"REFUSED: {e}", file=sys.stderr)
        return 2

    for i in range(args.cycles):
        s = desk.run_cycle()
        print(f"cycle {i+1}/{args.cycles} {s.cycle_id} "
              f"filtered={s.filtered_out} scored={s.scored} buys={s.buys} "
              f"exits={s.exits} analyst_err={s.analyst_errors} "
              f"open={s.open_positions} balance=${s.balance:.2f}")
        if i + 1 < args.cycles and args.sleep > 0:
            time.sleep(args.sleep)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
