from datetime import datetime, timezone

import pytest

from trading_team.agents import DecisionMode, DecisionOrchestrator
from trading_team.agents.contracts import (CoordinatorOutput, ProposalSide,
                                           RedTeamReview, RedTeamVerdict)
from trading_team.data import SyntheticProvider
from trading_team.db import init_db, make_engine, session_scope
from trading_team.db.models import SystemEvent, TradeProposal
from trading_team.models import INSTRUMENTS, Timeframe
from trading_team.strategies import DonchianBreakout

START = datetime(2024, 1, 1, tzinfo=timezone.utc)
END = datetime(2024, 6, 1, tzinfo=timezone.utc)


@pytest.fixture()
def engine():
    eng = make_engine("sqlite:///:memory:")
    init_db(eng)
    return eng


def _bars():
    return SyntheticProvider(9).get_bars("XAUUSD", Timeframe.H4, START, END)


def test_rules_only_cycle_audited(engine):
    with session_scope(engine) as s:
        orch = DecisionOrchestrator(s, mode=DecisionMode.RULES_ONLY)
        res = orch.run_cycle(_bars(), INSTRUMENTS["XAUUSD"], DonchianBreakout(), Timeframe.H4)
        assert res.mode is DecisionMode.RULES_ONLY and not res.suspended
        events = s.query(SystemEvent).filter(SystemEvent.payload_json["cycle_id"].as_string() == res.cycle_id).all()
        types = {e.event_type for e in events}
        assert "cycle_start" in types and "cycle_end" in types


def test_agents_enabled_suspends_until_phase2(engine):
    with session_scope(engine) as s:
        orch = DecisionOrchestrator(s, mode=DecisionMode.AGENTS_ENABLED)
        res = orch.run_cycle(_bars(), INSTRUMENTS["XAUUSD"], DonchianBreakout(), Timeframe.H4)
        assert res.suspended and res.proposal_id is None
        ev = s.query(SystemEvent).filter_by(event_type="llm_unavailable").one()


def test_coordinator_contract_enforces_completeness():
    with pytest.raises(Exception):
        CoordinatorOutput(no_trade=False, symbol="XAUUSD")  # missing side/stop
    CoordinatorOutput(no_trade=True)  # valid


def test_red_team_requires_substance():
    with pytest.raises(Exception):
        RedTeamReview(verdict=RedTeamVerdict.SURVIVES, strongest_counter_case="ok",
                      falsification_conditions=[])
    RedTeamReview(verdict=RedTeamVerdict.OBJECTION,
                  strongest_counter_case="the breakout is late in a ranging regime",
                  falsification_conditions=["price fails to hold above prior high"])
