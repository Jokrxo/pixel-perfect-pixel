from datetime import datetime, timezone

from trading_team.data import SyntheticProvider, validate_bars
from trading_team.models import Timeframe


def test_synthetic_deterministic():
    p1, p2 = SyntheticProvider(7), SyntheticProvider(7)
    a = p1.get_bars("EURUSD", Timeframe.H4,
                    datetime(2024, 1, 1, tzinfo=timezone.utc),
                    datetime(2024, 2, 1, tzinfo=timezone.utc))
    b = p2.get_bars("EURUSD", Timeframe.H4,
                    datetime(2024, 1, 1, tzinfo=timezone.utc),
                    datetime(2024, 2, 1, tzinfo=timezone.utc))
    assert a == b
    assert len(a) > 0


def test_validate_dedupes_and_flags_gaps():
    p = SyntheticProvider(1)
    bars = p.get_bars("EURUSD", Timeframe.H4,
                      datetime(2024, 1, 1, tzinfo=timezone.utc),
                      datetime(2024, 3, 1, tzinfo=timezone.utc))
    dup = bars + [bars[5]]
    missing = [b for i, b in enumerate(dup) if i not in (50, 51)]
    clean, issues = validate_bars(missing, Timeframe.H4)
    kinds = {i.kind for i in issues}
    assert "duplicate_timestamp" in kinds
    assert "gap" in kinds
    assert len(clean) == len(bars) - 2  # two bars removed, one duplicate dropped
