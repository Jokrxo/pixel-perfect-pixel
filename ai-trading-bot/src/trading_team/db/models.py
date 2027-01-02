"""Persistence schema — v2.2 §13 table list.

Targets PostgreSQL; SQLite is the documented local equivalent until the
user's Docker/PostgreSQL setup is ready (deviation D-02). All timestamps
are UTC. Human-entered values are flagged and attributed.
"""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

from sqlalchemy import (JSON, Boolean, DateTime, ForeignKey, Integer, Numeric,
                        String, Text, UniqueConstraint)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


def _uuid() -> str:
    return uuid.uuid4().hex


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Base(DeclarativeBase):
    pass


class _Id:
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=_uuid)


class _CreatedAt:
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, nullable=False
    )


class Agent(Base, _Id, _CreatedAt):
    __tablename__ = "agents"
    name: Mapped[str] = mapped_column(String(64), unique=True)
    role: Mapped[str] = mapped_column(String(64))  # coordinator | market_analyst | red_team
    prompt_version: Mapped[str] = mapped_column(String(32))
    model_version: Mapped[str] = mapped_column(String(128))
    active: Mapped[bool] = mapped_column(Boolean, default=True)


class AgentDecision(Base, _Id, _CreatedAt):
    __tablename__ = "agent_decisions"
    agent_id: Mapped[str] = mapped_column(ForeignKey("agents.id"))
    cycle_id: Mapped[str] = mapped_column(String(32), index=True)
    decision_mode: Mapped[str] = mapped_column(String(16))  # RULES_ONLY | AGENTS_ENABLED
    input_hash: Mapped[str] = mapped_column(String(64))
    output_json: Mapped[dict] = mapped_column(JSON)
    valid: Mapped[bool] = mapped_column(Boolean, default=True)
    prompt_version: Mapped[str] = mapped_column(String(32))
    model_version: Mapped[str] = mapped_column(String(128))
    input_tokens: Mapped[int] = mapped_column(Integer, default=0)
    output_tokens: Mapped[int] = mapped_column(Integer, default=0)
    latency_ms: Mapped[int] = mapped_column(Integer, default=0)


class MarketData(Base, _Id, _CreatedAt):
    __tablename__ = "market_data"
    __table_args__ = (UniqueConstraint("symbol", "timeframe", "bar_ts", "source"),)
    symbol: Mapped[str] = mapped_column(String(16))
    timeframe: Mapped[str] = mapped_column(String(4))
    bar_ts: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    open: Mapped[float] = mapped_column(Numeric(18, 6))
    high: Mapped[float] = mapped_column(Numeric(18, 6))
    low: Mapped[float] = mapped_column(Numeric(18, 6))
    close: Mapped[float] = mapped_column(Numeric(18, 6))
    volume: Mapped[float] = mapped_column(Numeric(18, 2), default=0)
    source: Mapped[str] = mapped_column(String(64))


class Strategy(Base, _Id, _CreatedAt):
    __tablename__ = "strategies"
    name: Mapped[str] = mapped_column(String(64))
    version: Mapped[str] = mapped_column(String(32))
    params_json: Mapped[dict] = mapped_column(JSON, default=dict)
    prereg_hash: Mapped[str | None] = mapped_column(String(64), nullable=True)


class TradeProposal(Base, _Id, _CreatedAt):
    __tablename__ = "trade_proposals"
    cycle_id: Mapped[str] = mapped_column(String(32), index=True)
    strategy_id: Mapped[str | None] = mapped_column(ForeignKey("strategies.id"), nullable=True)
    symbol: Mapped[str] = mapped_column(String(16))
    side: Mapped[str] = mapped_column(String(8))  # LONG | SHORT
    entry_type: Mapped[str] = mapped_column(String(16), default="market_next_open")
    stop_loss: Mapped[float] = mapped_column(Numeric(18, 6), nullable=False)
    take_profit: Mapped[float | None] = mapped_column(Numeric(18, 6), nullable=True)
    rationale: Mapped[str] = mapped_column(Text, default="")
    decision_mode: Mapped[str] = mapped_column(String(16))
    status: Mapped[str] = mapped_column(String(16), default="PENDING")  # PENDING|RISK_REJECTED|TICKETED|EXPIRED


class RiskAssessment(Base, _Id, _CreatedAt):
    __tablename__ = "risk_assessments"
    proposal_id: Mapped[str] = mapped_column(ForeignKey("trade_proposals.id"))
    decision: Mapped[str] = mapped_column(String(16))  # APPROVED | REJECTED
    checks_json: Mapped[dict] = mapped_column(JSON, default=dict)
    reasons_json: Mapped[list] = mapped_column(JSON, default=list)
    config_version_id: Mapped[str | None] = mapped_column(
        ForeignKey("configuration_versions.id"), nullable=True
    )


class ExecutionTicket(Base, _Id, _CreatedAt):
    __tablename__ = "execution_tickets"
    proposal_id: Mapped[str] = mapped_column(ForeignKey("trade_proposals.id"))
    risk_assessment_id: Mapped[str] = mapped_column(ForeignKey("risk_assessments.id"))
    idempotency_key: Mapped[str] = mapped_column(String(64), unique=True)
    instrument: Mapped[str] = mapped_column(String(16))
    side: Mapped[str] = mapped_column(String(8))
    order_type: Mapped[str] = mapped_column(String(16), default="market")
    volume_lots: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False)
    entry_price: Mapped[float | None] = mapped_column(Numeric(18, 6), nullable=True)
    stop_loss: Mapped[float] = mapped_column(Numeric(18, 6), nullable=False)  # hard precondition
    take_profit: Mapped[float | None] = mapped_column(Numeric(18, 6), nullable=True)
    max_slippage_points: Mapped[float | None] = mapped_column(Numeric(10, 2), nullable=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    instruction_text: Mapped[str] = mapped_column(Text)  # human-readable order text
    adapter: Mapped[str] = mapped_column(String(32))  # simulation | attended
    status: Mapped[str] = mapped_column(String(16), default="ISSUED")  # ISSUED|CONFIRMED|REJECTED|EXPIRED|CLOSED


class TicketConfirmation(Base, _Id, _CreatedAt):
    __tablename__ = "ticket_confirmations"
    ticket_id: Mapped[str] = mapped_column(ForeignKey("execution_tickets.id"))
    outcome: Mapped[str] = mapped_column(String(16))  # EXECUTED|NOT_EXECUTED|REJECTED|EXPIRED
    fill_price: Mapped[float | None] = mapped_column(Numeric(18, 6), nullable=True)
    fill_time: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    broker_ref: Mapped[str | None] = mapped_column(String(128), nullable=True)
    broker_stop_confirmed: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    entered_by: Mapped[str] = mapped_column(String(64))   # human attribution
    entered_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    human_entered: Mapped[bool] = mapped_column(Boolean, default=True)


class OpenPosition(Base, _Id, _CreatedAt):
    __tablename__ = "open_positions"
    ticket_id: Mapped[str] = mapped_column(ForeignKey("execution_tickets.id"))
    symbol: Mapped[str] = mapped_column(String(16))
    side: Mapped[str] = mapped_column(String(8))
    volume_lots: Mapped[float] = mapped_column(Numeric(12, 2))
    entry_price: Mapped[float] = mapped_column(Numeric(18, 6))
    stop_loss: Mapped[float] = mapped_column(Numeric(18, 6))
    take_profit: Mapped[float | None] = mapped_column(Numeric(18, 6), nullable=True)
    unprotected: Mapped[bool] = mapped_column(Boolean, default=False)
    adapter: Mapped[str] = mapped_column(String(32))
    opened_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class ClosedPosition(Base, _Id, _CreatedAt):
    __tablename__ = "closed_positions"
    position_id: Mapped[str] = mapped_column(ForeignKey("open_positions.id"))
    close_price: Mapped[float] = mapped_column(Numeric(18, 6))
    close_time: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    reason: Mapped[str] = mapped_column(String(64))
    realised_pnl: Mapped[float | None] = mapped_column(Numeric(18, 2), nullable=True)


class ExecutionEvent(Base, _Id, _CreatedAt):
    __tablename__ = "execution_events"
    ticket_id: Mapped[str | None] = mapped_column(ForeignKey("execution_tickets.id"), nullable=True)
    event_type: Mapped[str] = mapped_column(String(48))
    payload_json: Mapped[dict] = mapped_column(JSON, default=dict)


class AccountSnapshot(Base, _Id, _CreatedAt):
    __tablename__ = "account_snapshots"
    source: Mapped[str] = mapped_column(String(32))  # simulation | human_entered
    balance: Mapped[float] = mapped_column(Numeric(18, 2))
    equity: Mapped[float] = mapped_column(Numeric(18, 2))
    margin_used: Mapped[float | None] = mapped_column(Numeric(18, 2), nullable=True)
    is_unverified_mirror: Mapped[bool] = mapped_column(Boolean, default=True)
    taken_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    entered_by: Mapped[str | None] = mapped_column(String(64), nullable=True)


class SystemEvent(Base, _Id, _CreatedAt):
    __tablename__ = "system_events"
    level: Mapped[str] = mapped_column(String(16))
    event_type: Mapped[str] = mapped_column(String(48))
    message: Mapped[str] = mapped_column(Text)
    payload_json: Mapped[dict] = mapped_column(JSON, default=dict)


class ErrorLog(Base, _Id, _CreatedAt):
    __tablename__ = "error_logs"
    level: Mapped[str] = mapped_column(String(16), default="ERROR")
    source: Mapped[str] = mapped_column(String(64))
    error_type: Mapped[str] = mapped_column(String(64))
    message: Mapped[str] = mapped_column(Text)
    traceback: Mapped[str | None] = mapped_column(Text, nullable=True)
    context_json: Mapped[dict] = mapped_column(JSON, default=dict)


class PerformanceMetric(Base, _Id, _CreatedAt):
    __tablename__ = "performance_metrics"
    period: Mapped[str] = mapped_column(String(32))  # e.g. "2026-W53", "cycle:<id>"
    metric: Mapped[str] = mapped_column(String(64))
    value: Mapped[float] = mapped_column(Numeric(18, 6))
    computed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class ConfigurationVersion(Base, _Id, _CreatedAt):
    __tablename__ = "configuration_versions"
    key: Mapped[str] = mapped_column(String(64))
    version: Mapped[int] = mapped_column(Integer)
    value_json: Mapped[dict] = mapped_column(JSON)
    sha256: Mapped[str] = mapped_column(String(64))
    created_by: Mapped[str] = mapped_column(String(64))
    __table_args__ = (UniqueConstraint("key", "version"),)


class ApiSpendLedger(Base, _Id, _CreatedAt):
    __tablename__ = "api_spend_ledger"
    agent: Mapped[str] = mapped_column(String(64))
    model: Mapped[str] = mapped_column(String(128))
    cycle_id: Mapped[str | None] = mapped_column(String(32), nullable=True)
    input_tokens: Mapped[int] = mapped_column(Integer, default=0)
    output_tokens: Mapped[int] = mapped_column(Integer, default=0)
    estimated_cost_usd: Mapped[float] = mapped_column(Numeric(12, 6))
    refused: Mapped[bool] = mapped_column(Boolean, default=False)
    refusal_reason: Mapped[str | None] = mapped_column(String(128), nullable=True)


ALL_TABLES = [
    "agents", "agent_decisions", "market_data", "strategies", "trade_proposals",
    "risk_assessments", "execution_tickets", "ticket_confirmations",
    "open_positions", "closed_positions", "execution_events",
    "account_snapshots", "system_events", "error_logs", "performance_metrics",
    "configuration_versions", "api_spend_ledger",
]
