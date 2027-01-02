"""Exception hierarchy.

Fail-closed design: configuration and data problems raise specific,
catchable errors; callers either handle them or the cycle aborts —
nothing silently degrades.
"""

from __future__ import annotations


class TradingTeamError(Exception):
    """Base for all project errors."""


class ConfigError(TradingTeamError):
    """Missing/invalid required configuration. Must fail closed."""


class DataQualityError(TradingTeamError):
    """Market data failed validation (stale, gaps beyond tolerance, invalid)."""


class BudgetExceeded(TradingTeamError):
    """API spend cap reached. Recorded in the ledger; no further calls."""


class LLMUnavailable(TradingTeamError):
    """LLM provider unreachable/invalid output. New proposals suspend;
    deterministic risk monitoring continues unaffected."""


class RiskRejection(TradingTeamError):
    """Deterministic risk engine rejected a proposal. Expected, not an error."""


class UncertainStateError(TradingTeamError):
    """An order/ticket outcome is unknown. Blocks new tickets until resolved."""


class UnprotectedPositionError(TradingTeamError):
    """A confirmed position lacks a broker-side stop. Blocks new tickets."""


class AdvisoryRefused(TradingTeamError):
    """Phase 2 advisory path refused: advisory flag off, execution
    attempted, or guards not satisfied. Fail-closed; recorded."""


class LLMRateLimited(LLMUnavailable):
    """Provider returned 429 / quota exceeded."""


class LLMTimeout(LLMUnavailable):
    """Provider call exceeded the configured timeout."""
