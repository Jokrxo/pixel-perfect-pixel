"""Typed domain models for the trading-team prototype.

Conventions:
- All timestamps are timezone-aware UTC.
- Prices are floats (market data); money is Decimal.
- Instruments cover Forex, Gold and Indices only.
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from enum import Enum
from typing import Optional


class Timeframe(Enum):
    """Allowed decision timeframes. Sub-H1 is prohibited by the spec."""

    H1 = "H1"
    H4 = "H4"
    D1 = "D1"

    @property
    def delta(self) -> timedelta:
        return {"H1": timedelta(hours=1), "H4": timedelta(hours=4), "D1": timedelta(days=1)}[
            self.value
        ]


class AssetClass(Enum):
    FOREX = "FOREX"
    METAL = "METAL"
    INDEX = "INDEX"


class Side(Enum):
    LONG = 1
    SHORT = -1


@dataclass(frozen=True)
class Instrument:
    """Static instrument specification.

    `point_size` is the smallest price increment. Pip value per lot =
    contract_size * point_size * quote_to_account_rate, in account currency.
    """

    symbol: str
    asset_class: AssetClass
    point_size: float
    contract_size: float  # units per 1.0 lot
    min_lot: float = 0.01
    lot_step: float = 0.01
    max_lot: float = 100.0
    # Conversion from quote currency to account currency (USD assumed).
    # 1.0 for USD-quoted instruments. For others, a static approximation —
    # documented limitation; refine when real account data exists.
    quote_to_account_rate: float = 1.0

    def pip_value_per_lot(self) -> float:
        return self.contract_size * self.point_size * self.quote_to_account_rate

    def round_volume(self, lots: float) -> float:
        stepped = math.floor(lots / self.lot_step) * self.lot_step
        return round(min(stepped, self.max_lot), 10)


# Default registry — values are assumptions to be confirmed against the
# user's authorised data feed before any attended forward test.
INSTRUMENTS: dict[str, Instrument] = {
    "EURUSD": Instrument("EURUSD", AssetClass.FOREX, point_size=0.0001, contract_size=100_000),
    "GBPUSD": Instrument("GBPUSD", AssetClass.FOREX, point_size=0.0001, contract_size=100_000),
    "XAUUSD": Instrument("XAUUSD", AssetClass.METAL, point_size=0.01, contract_size=100),
    "US500": Instrument("US500", AssetClass.INDEX, point_size=0.1, contract_size=1),
}


@dataclass(frozen=True)
class Bar:
    """One OHLC candle. `timestamp` is the bar open time, UTC."""

    symbol: str
    timeframe: Timeframe
    timestamp: datetime
    open: float
    high: float
    low: float
    close: float
    volume: float = 0.0

    def __post_init__(self) -> None:
        if self.timestamp.tzinfo is None:
            raise ValueError(f"Bar timestamp must be UTC-aware: {self.symbol} {self.timestamp}")
        if self.timestamp.utcoffset() != timedelta(0):
            raise ValueError(f"Bar timestamp must be UTC: {self.symbol} {self.timestamp}")
        for name in ("open", "high", "low", "close"):
            v = getattr(self, name)
            if not math.isfinite(v) or v <= 0:
                raise ValueError(f"Invalid {name}={v} in bar {self.symbol} {self.timestamp}")
        if self.high < max(self.open, self.close) or self.low > min(self.open, self.close):
            raise ValueError(
                f"Inconsistent OHLC in bar {self.symbol} {self.timestamp}: "
                f"o={self.open} h={self.high} l={self.low} c={self.close}"
            )


class SignalKind(Enum):
    ENTER_LONG = "ENTER_LONG"
    ENTER_SHORT = "ENTER_SHORT"
    EXIT = "EXIT"


@dataclass(frozen=True)
class Signal:
    """Strategy output on a closed bar. Entries MUST carry a stop-loss.

    Stops/targets may be given as an absolute price or as a distance in
    price units from the actual fill (resolved by the engine at fill time).
    """

    kind: SignalKind
    reason: str
    stop_loss_price: Optional[float] = None
    stop_loss_distance: Optional[float] = None
    take_profit_price: Optional[float] = None
    take_profit_distance: Optional[float] = None

    def validate(self) -> None:
        if self.kind is SignalKind.EXIT:
            return
        if self.stop_loss_price is None and self.stop_loss_distance is None:
            raise ValueError(
                "Entry signal rejected: no stop-loss. "
                "A broker-side stop is a hard precondition (spec §6.1/§12)."
            )
        if self.stop_loss_distance is not None and self.stop_loss_distance <= 0:
            raise ValueError("stop_loss_distance must be positive")
        if self.take_profit_distance is not None and self.take_profit_distance <= 0:
            raise ValueError("take_profit_distance must be positive")


@dataclass
class Trade:
    """A completed round-trip in the backtest."""

    trade_id: str
    symbol: str
    side: Side
    entry_time: datetime
    entry_price: float
    exit_time: Optional[datetime] = None
    exit_price: Optional[float] = None
    volume_lots: float = 0.0
    stop_loss: float = 0.0
    take_profit: Optional[float] = None
    exit_reason: str = ""
    gross_pnl: Decimal = Decimal("0")
    commission: Decimal = Decimal("0")
    swap: Decimal = Decimal("0")
    pnl: Decimal = Decimal("0")
    risk_planned: Decimal = Decimal("0")  # account currency at risk at entry
    window_tag: str = ""  # e.g. "IS:w0" / "OOS:w0" — reporting attribution

    @property
    def r_multiple(self) -> Optional[float]:
        if self.risk_planned <= 0:
            return None
        return float(self.pnl / self.risk_planned)


@dataclass
class EquityPoint:
    timestamp: datetime
    equity: Decimal
    open_positions: int = 0
