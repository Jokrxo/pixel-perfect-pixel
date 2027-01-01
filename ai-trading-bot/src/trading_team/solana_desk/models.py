"""Typed records for the desk pipeline."""

from __future__ import annotations

from dataclasses import dataclass, field


@dataclass(frozen=True)
class Candidate:
    """SCOUT output: a newly seen Solana pair."""
    mint: str
    symbol: str
    pair_address: str
    metrics: dict = field(default_factory=dict)


@dataclass(frozen=True)
class FilterResult:
    """FILTER output: deterministic pass/fail with the exact reason."""
    passed: bool
    reason: str


@dataclass
class Position:
    """An open paper (or live) position tracked by RISK."""
    mint: str
    symbol: str
    entry_price: float
    peak_price: float
    size_usd: float
    trailing_active: bool = False


@dataclass(frozen=True)
class ExitEvent:
    mint: str
    symbol: str
    exit_price: float
    pnl_pct: float
    reason: str
