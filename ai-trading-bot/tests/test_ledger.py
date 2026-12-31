from datetime import datetime, timedelta, timezone
from decimal import Decimal

import pytest

from trading_team.db import init_db, make_engine, session_scope
from trading_team.db.models import ApiSpendLedger
from trading_team.exceptions import BudgetExceeded, ConfigError
from trading_team.ledger import estimate_cost, record_call, require_budget, spend_since


@pytest.fixture()
def engine():
    eng = make_engine("sqlite:///:memory:")
    init_db(eng)
    return eng


def test_unset_caps_fail_closed(engine):
    with session_scope(engine) as s:
        with pytest.raises(ConfigError, match="caps unset"):
            require_budget(s, agent="a", model="m", daily_cap=None, phase_cap=None,
                           phase_started_at=datetime.now(timezone.utc))


def test_daily_cap_blocks_and_records_refusal(engine):
    with session_scope(engine) as s:
        record_call(s, agent="a", model="m", input_tokens=10_000_000, output_tokens=0)
        # est cost at default $1/1M => $10 — over a $5 daily cap
        with pytest.raises(BudgetExceeded):
            require_budget(s, agent="a", model="m", daily_cap=5.0, phase_cap=100.0,
                           phase_started_at=datetime.now(timezone.utc) - timedelta(days=1))
    with session_scope(engine) as s:
        refusals = s.query(ApiSpendLedger).filter_by(refused=True).all()
        assert len(refusals) == 1
        assert "daily cap" in refusals[0].refusal_reason


def test_estimate_cost_deterministic():
    c = estimate_cost("unknown-model", 1_000_000, 0)
    assert c == Decimal("1.000000")
