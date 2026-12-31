"""Populate config/xauusd_demo_symbol_spec.json from MT5 demo Symbol Properties.

Fills `actual` values for all 14 fields. Friendly CLI names map onto the
template's field names. Writes the spec file, then validates completeness:
exit 0 when all fields are filled, exit 2 listing still-blank fields
(fail-closed; never fabricates values).

Usage:
    python scripts/populate_demo_spec.py \
        --contract-size 100 --digits 2 --point 0.01 --volume-step 0.01 \
        --min-lot 0.01 --max-lot 100 --typical-spread-points 25 \
        --peak-spread-points 80 --swap-long-points -30 --swap-short-points 10 \
        --swap-3day-day Wednesday --rollover-hour-utc 22 \
        --commission-per-lot-side 3.50 --stops-level-points 30 \
        --captured-by "your name" --account-type "ThinkZero demo"

    # or from a JSON file using the same friendly keys (template field
    # names are also accepted):
    python scripts/populate_demo_spec.py --from-json my_capture.json \
        --captured-by "your name" --account-type "ThinkZero demo"
"""

import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
DEFAULT_SPEC = REPO / "config" / "xauusd_demo_symbol_spec.json"
TEMPLATE = REPO / "config" / "xauusd_demo_symbol_spec.template.json"

# friendly name -> template field name
FIELD_MAP = {
    "contract_size": "contract_size_oz",
    "digits": "digits",
    "point": "point_size",
    "volume_step": "volume_step_lot",
    "min_lot": "min_lot",
    "max_lot": "max_lot",
    "typical_spread_points": "spread_typical_points",
    "peak_spread_points": "spread_peak_points",
    "swap_long_points": "swap_long_points",
    "swap_short_points": "swap_short_points",
    "swap_3day_day": "swap_3day_day",
    "rollover_hour_utc": "rollover_hour_utc",
    "commission_per_lot_side": "commission_per_lot_side_usd",
    "stops_level_points": "stops_level_points",
}


def _coerce(v):
    """Keep strings as strings; convert numeric-looking values to float/int."""
    if isinstance(v, (int, float)) and not isinstance(v, bool):
        return v
    s = str(v).strip()
    if s == "":
        return None
    try:
        f = float(s)
        return int(f) if f.is_integer() and "." not in s else f
    except ValueError:
        return s


def apply_values(spec: dict, values: dict) -> list[str]:
    """Apply friendly- or template-named values to spec fields.
    Returns list of unknown keys rejected."""
    fields = spec.setdefault("fields", {})
    template_names = set(FIELD_MAP.values())
    unknown = []
    for key, val in values.items():
        if val is None:
            continue
        name = FIELD_MAP.get(key, key if key in template_names else None)
        if name is None:
            unknown.append(key)
            continue
        fields.setdefault(name, {})["actual"] = _coerce(val)
    return unknown


def blank_fields(spec: dict) -> list[str]:
    return [k for k, v in spec.get("fields", {}).items() if v.get("actual") is None]


def main() -> int:
    ap = argparse.ArgumentParser(prog="populate_demo_spec")
    ap.add_argument("--spec", default=str(DEFAULT_SPEC))
    ap.add_argument("--from-json", default=None,
                    help="JSON file with field values (friendly or template names)")
    ap.add_argument("--captured-by", default=None)
    ap.add_argument("--account-type", default=None)
    ap.add_argument("--dry-run", action="store_true",
                    help="validate and report without writing the file")
    for friendly in FIELD_MAP:
        ap.add_argument("--" + friendly.replace("_", "-"), dest=friendly, default=None)
    args = ap.parse_args()

    spec_path = Path(args.spec)
    if spec_path.exists():
        spec = json.loads(spec_path.read_text(encoding="utf-8"))
    else:
        if not spec_path.resolve().exists() and not TEMPLATE.exists():
            print(f"template missing: {TEMPLATE}", file=sys.stderr)
            return 2
        spec = json.loads(TEMPLATE.read_text(encoding="utf-8"))
        print(f"created {spec_path} from template")

    values = {f: getattr(args, f) for f in FIELD_MAP if getattr(args, f) is not None}
    if args.from_json:
        extra = json.loads(Path(args.from_json).read_text(encoding="utf-8"))
        extra.update(values)  # CLI flags override file values
        values = extra
    unknown = apply_values(spec, values)
    if unknown:
        print(f"warning: unknown keys ignored: {unknown}", file=sys.stderr)

    if args.account_type:
        spec["account_type"] = args.account_type
    if args.captured_by:
        spec["captured_by"] = args.captured_by
    if values:
        spec["captured_utc"] = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    blanks = blank_fields(spec)
    if args.dry_run:
        print(f"DRY RUN - {len(blanks)} blank field(s): {blanks}")
        return 2 if blanks else 0
    spec_path.write_text(json.dumps(spec, indent=2) + "\n", encoding="utf-8")
    if blanks:
        print(f"SPEC INCOMPLETE - {len(blanks)} field(s) still blank:")
        for b in blanks:
            print(f"  - {b}")
        print("capture values from MT5: Market Watch -> XAUUSD -> Specification "
              "(see docs/mt5_demo_spec_capture.md)", file=sys.stderr)
        return 2
    print(f"spec complete: {spec_path} ({len(spec['fields'])} fields populated)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
