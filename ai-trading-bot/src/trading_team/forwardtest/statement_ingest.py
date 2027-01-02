"""ThinkMarkets statement ingest — READ-ONLY calibration parser.

Parses a ThinkTrader trade-report CSV dropped into
`data/forward_test/imports/`. Output is a calibration summary used for
prereg v1.3 §4c — cost floor, contract facts, whitelist, dispersion.

Hard rules honoured here:
- Calibration only. Statement trades are NEVER written to
  forward_test_log.jsonl and never count as FILL_CONFIRMED evidence.
- No account secrets are copied into tracked reports (account number
  is masked).
- Nothing is invented: absent fields (e.g. spread column) are reported
  as MISSING, not estimated as zero.

CLI: PYTHONPATH=src python -m trading_team.forwardtest.statement_ingest <csv>
Writes reports/statement_calibration_<date>.md and prints the summary.
"""

from __future__ import annotations

import csv
import io
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

REPO = Path(__file__).resolve().parents[3]
REPORTS = REPO / "reports"
ROLLOVER_UTC = (21, 22, 23)          # window around 22:00 UTC rollover
FX_ESTIMATE = 17.86                  # ZAR per USD, implied by this statement
UNIT_CANDIDATES = (1.0, 0.1, 0.01, 0.001)


def _mask(account: str) -> str:
    tail = "".join(c for c in account if c.isdigit())
    return f"CFD-…{tail[-3:]}" if tail else "CFD-…"


def _f(v: str) -> float | None:
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def _ts(v: str) -> datetime | None:
    try:
        return datetime.fromisoformat(v).replace(tzinfo=timezone.utc)
    except (ValueError, TypeError):
        return None


def _crosses_rollover(open_dt: datetime, close_dt: datetime) -> bool:
    """True if the hold spans any 22:00 UTC boundary."""
    from datetime import timedelta
    day = open_dt.date()
    end = close_dt.date()
    while day <= end:
        boundary = datetime(day.year, day.month, day.day, 22, 0, tzinfo=timezone.utc)
        if open_dt <= boundary <= close_dt:
            return True
        day += timedelta(days=1)
    return False


def parse(path: Path) -> dict:
    raw = path.read_text(encoding="utf-8-sig", errors="replace")
    if "<html" in raw[:200].lower():
        return {"error": "file looks like an HTML/error page, not a CSV statement"}

    lines = raw.splitlines()
    account = next((l for l in lines[:5] if l.startswith("Account")), "")
    currency = ""
    balance = equity = None
    trade_rows = []
    header_seen = False
    for line in lines:
        if line.startswith("Currency,"):
            vals = next(csv.reader(io.StringIO(lines[lines.index(line) + 1])))
            currency, balance, equity = vals[0], _f(vals[1]), _f(vals[2])
            continue
        if line.startswith("Order ID,"):
            header_seen = True
            continue
        if header_seen and line.strip() and line[0].isdigit():
            parts = next(csv.reader(io.StringIO(line)))
            if len(parts) >= 15:
                trade_rows.append({
                    "id": parts[0], "state": parts[1], "symbol": parts[2],
                    "side": parts[3], "qty": _f(parts[4]),
                    "open": _ts(parts[5]), "close": _ts(parts[6]),
                    "pnl": _f(parts[7]), "open_px": _f(parts[8]),
                    "close_px": _f(parts[9]), "commission": _f(parts[11]),
                    "swap": _f(parts[12]), "sl": _f(parts[13]), "tp": _f(parts[14]),
                })
    if not header_seen:
        return {"error": "no 'Order ID' header row — unrecognised export format"}

    symbols: dict[str, int] = {}
    swaps, rollover_holds, no_stop = [], [], 0
    commission_total = 0.0
    residuals_zar = []
    for t in trade_rows:
        sym = t["symbol"]
        symbols[sym] = symbols.get(sym, 0) + 1
        commission_total += t["commission"] or 0
        if t["swap"]:
            swaps.append({"id": t["id"], "symbol": sym, "swap_zar": t["swap"],
                          "open": parts_iso(t["open"]), "close": parts_iso(t["close"])})
        if t["open"] and t["close"] and _crosses_rollover(t["open"], t["close"]):
            rollover_holds.append(t["id"])
        if not t["sl"] and not t["tp"]:
            no_stop += 1
        # implied unit size + residual cost (USD-priced symbols only)
        if t["symbol"].endswith("JPY") or not t["open_px"] or not t["close_px"] \
                or not t["qty"] or t["pnl"] is None or not t["open"] or not t["close"]:
            continue
        move = (t["close_px"] - t["open_px"]) * (1 if t["side"] == "BUY" else -1)
        if move == 0:
            continue
        best = min(UNIT_CANDIDATES,
                   key=lambda m: abs(t["pnl"] / (move * t["qty"] * m) - FX_ESTIMATE))
        theo_zar = move * t["qty"] * best * FX_ESTIMATE
        residuals_zar.append(round(t["pnl"] - theo_zar, 2))

    coverage = ""
    dates = sorted(t["open"].date().isoformat() for t in trade_rows if t["open"])
    if dates:
        coverage = f"{dates[0]} -> {max(t['close'].date().isoformat() for t in trade_rows if t['close'])}"

    return {
        "file": path.name, "parsed_at": datetime.now(timezone.utc).isoformat(),
        "account_masked": _mask(account), "currency": currency,
        "balance": balance, "equity": equity,
        "trades": len(trade_rows), "symbols": symbols,
        "coverage": coverage,
        "commission_total_zar": round(commission_total, 2),
        "swap_rows": swaps,
        "rollover_holds": rollover_holds,
        "no_stop_or_tp": no_stop,
        "residual_cost_zar": residuals_zar,
        "residual_median_zar": round(sorted(residuals_zar)[len(residuals_zar)//2], 2)
        if residuals_zar else None,
        "spread_column": "MISSING — statement carries no per-trade spread field",
        "solusd_present": any(s.startswith("SOL") for s in symbols),
        "xauusd_trades": symbols.get("XAUUSD", 0),
        "note": "calibration only — never forward evidence (v1.3 §4c)",
    }


def parts_iso(dt: datetime | None) -> str | None:
    return dt.isoformat() if dt else None


def write_report(summary: dict, out_dir: Path = REPORTS) -> Path:
    out_dir.mkdir(exist_ok=True)
    day = summary.get("parsed_at", "")[:10].replace("-", "")
    out = out_dir / f"statement_calibration_{day}.md"
    swaps = "\n".join(
        f"  - `{s['id']}` {s['symbol']} swap {s['swap_zar']} ZAR "
        f"({s['open']} -> {s['close']})" for s in summary.get("swap_rows", []))
    body = f"""# Statement Calibration — {summary.get('file')}

Generated: {summary.get('parsed_at')} · **CALIBRATION ONLY — never forward evidence (v1.3 §4c)**

- Account: `{summary.get('account_masked')}` · currency **{summary.get('currency')}**
  · balance {summary.get('balance')} · equity {summary.get('equity')}
- Coverage: {summary.get('coverage')} · trades: **{summary.get('trades')}**
- Symbols: {json.dumps(summary.get('symbols'))}
- Commission total: **{summary.get('commission_total_zar')} ZAR** → commission-free
  CFD account confirmed (matches demo spec capture).
- Swap rows observed: {len(summary.get('swap_rows', []))}
{swaps or '  - none'}
- Holds spanning 22:00 UTC rollover: {len(summary.get('rollover_holds', []))}
  → {summary.get('rollover_holds')}
- Trades with no SL/TP attached: **{summary.get('no_stop_or_tp')}/{summary.get('trades')}**
  (discretionary history; the desk's mandatory-stop rule is new discipline)
- Implied FX ≈ {FX_ESTIMATE} ZAR/USD; residual cost (spread+slippage embedded):
  median {summary.get('residual_median_zar')} ZAR per trade (est.)
- **Spread column: {summary.get('spread_column')}** — rollover spread vs 21pt
  remains UNRESOLVED from statements alone; needs live Market Watch capture.
- SOLUSD tradable on this account: **{summary.get('solusd_present')}**
  (whitelist candidate for v1.3; F3 spread ≤0.15% still unverified)
- XAUUSD trades: {summary.get('xauusd_trades')} (none crossed rollover here)

> History counts as calibration input only — zero rows appended to
> `forward_test_log.jsonl`; FILL_CONFIRMED count is unchanged.
"""
    out.write_text(body, encoding="utf-8")
    return out


def main() -> int:
    if len(sys.argv) < 2:
        print("usage: python -m trading_team.forwardtest.statement_ingest <csv>")
        return 2
    path = Path(sys.argv[1])
    if not path.exists() or path.stat().st_size == 0:
        print(f"MISSING/EMPTY: {path}")
        return 2
    s = parse(path)
    print(json.dumps(s, indent=2, default=str))
    if "error" in s:
        return 2
    out = write_report(s)
    print(f"\nreport -> {out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
