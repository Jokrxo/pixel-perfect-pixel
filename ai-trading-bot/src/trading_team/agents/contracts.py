"""Agent contracts — structured output schemas (v2.2 §7).

Three agents, same model, correlated errors: agreement is NOT independent
confirmation and never feeds position sizing (§7.1). Invalid output is
rejected, recorded and treated as no-signal — one retry, then stop.
"""

from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import Literal, Optional

from pydantic import BaseModel, Field, field_validator, model_validator


class Regime(str, Enum):
    TRENDING_UP = "TRENDING_UP"
    TRENDING_DOWN = "TRENDING_DOWN"
    RANGING = "RANGING"
    HIGH_VOLATILITY = "HIGH_VOLATILITY"
    UNCLEAR = "UNCLEAR"


class AnalystFinding(BaseModel):
    """Market Analyst output. Must cite the data window analysed (§7)."""
    symbol: str
    timeframe: str
    data_window_start: datetime
    data_window_end: datetime
    regime: Regime
    findings: str = Field(min_length=20)
    key_levels: list[str] = Field(default_factory=list)


class RedTeamVerdict(str, Enum):
    OBJECTION = "OBJECTION"
    SURVIVES = "SURVIVES"


class RedTeamReview(BaseModel):
    """Red-Team Reviewer. Must return a substantive objection OR an
    explicit survival statement — never a bare agreement (§17)."""
    verdict: RedTeamVerdict
    strongest_counter_case: str = Field(min_length=20)
    data_quality_objections: list[str] = Field(default_factory=list)
    falsification_conditions: list[str] = Field(min_length=1)


class ProposalSide(str, Enum):
    LONG = "LONG"
    SHORT = "SHORT"


class CoordinatorOutput(BaseModel):
    """Final consolidated recommendation. `no_trade=True` or a complete
    proposal — never both. Cannot emit an order, only a proposal."""
    no_trade: bool
    symbol: Optional[str] = None
    side: Optional[ProposalSide] = None
    stop_loss_distance_points: Optional[float] = Field(default=None, gt=0)
    take_profit_distance_points: Optional[float] = Field(default=None, gt=0)
    rationale: str = Field(default="", max_length=4000)

    @model_validator(mode="after")
    def _complete_or_nothing(self) -> "CoordinatorOutput":
        if self.no_trade:
            if self.symbol is not None:
                raise ValueError("no_trade output must not carry proposal fields")
        else:
            missing = [
                f for f in ("symbol", "side", "stop_loss_distance_points")
                if getattr(self, f) is None
            ]
            if missing:
                raise ValueError(f"proposal missing required fields: {missing}")
        return self


class CycleDecision(BaseModel):
    """What the orchestrator produced for one decision cycle."""
    cycle_id: str
    decision_mode: Literal["RULES_ONLY", "AGENTS_ENABLED"]
    symbol: str
    proposal: Optional[CoordinatorOutput] = None
    suspended: bool = False
    suspend_reason: str = ""
