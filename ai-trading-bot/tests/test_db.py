from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import inspect, select

from trading_team.db import ALL_TABLES, init_db, make_engine, session_scope
from trading_team.db.models import (ApiSpendLedger, ExecutionTicket,
                                    RiskAssessment, SystemEvent, TradeProposal)


@pytest.fixture()
def engine():
    eng = make_engine("sqlite:///:memory:")
    init_db(eng)
    return eng


def test_all_spec_tables_created(engine):
    present = set(inspect(engine).get_table_names())
    for t in ALL_TABLES:
        assert t in present, f"missing table {t}"


def test_audit_chain_rows(engine):
    """proposal -> risk assessment -> ticket chain is persistable."""
    with session_scope(engine) as s:
        p = TradeProposal(cycle_id="c1", symbol="EURUSD", side="LONG",
                          stop_loss=1.09, take_profit=1.12,
                          rationale="test", decision_mode="RULES_ONLY")
        s.add(p)
        s.flush()
        ra = RiskAssessment(proposal_id=p.id, decision="APPROVED",
                            checks_json={"stop_present": True})
        s.add(ra)
        s.flush()
        t = ExecutionTicket(
            proposal_id=p.id, risk_assessment_id=ra.id,
            idempotency_key="k1", instrument="EURUSD", side="LONG",
            volume_lots=0.5, stop_loss=1.09, expires_at=datetime.now(timezone.utc) + timedelta(hours=4),
            instruction_text="Buy 0.5 EURUSD market, SL 1.09", adapter="simulation",
        )
        s.add(t)
    with session_scope(engine) as s:
        assert s.execute(select(TradeProposal)).scalar_one().id == p.id
        assert s.execute(select(ExecutionTicket)).scalar_one().idempotency_key == "k1"


def test_system_event_written(engine):
    from trading_team.db import system_event
    with session_scope(engine) as s:
        system_event(s, "INFO", "test", "hello", key="val")
    with session_scope(engine) as s:
        ev = s.execute(select(SystemEvent)).scalar_one()
        assert ev.event_type == "test" and ev.payload_json["key"] == "val"
