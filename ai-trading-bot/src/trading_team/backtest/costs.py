"""Cost model — spread, commission, slippage, financing/swap.

Every number here is a declared assumption. Real figures come from the
locked pre-registration (section 4); the defaults below are placeholders
clearly labelled as assumptions, not measurements. `cost_multiplier`
supports the mandatory 1.5x stress case.
"""

from __future__ import annotations

from dataclasses import dataclass
from decimal import Decimal

from ..models import Instrument, Side


@dataclass(frozen=True)
class SymbolCosts:
    spread_points: float              # typical spread in instrument points
    commission_per_lot_side: Decimal  # account currency, per lot, per side
    slippage_points: float            # adverse slip per market fill
    swap_points_long: Decimal = Decimal("0")   # points per lot per night (signed)
    swap_points_short: Decimal = Decimal("0")


@dataclass(frozen=True)
class CostModel:
    per_symbol: dict[str, SymbolCosts]
    rollover_hour_utc: int = 22   # positions open past this UTC hour pay swap
    cost_multiplier: float = 1.0  # 1.5 => mandatory stress case

    def costs_for(self, symbol: str) -> SymbolCosts:
        if symbol not in self.per_symbol:
            raise KeyError(f"No cost assumptions declared for {symbol} — fail closed")
        return self.per_symbol[symbol]

    def _spread_price(self, symbol: str, inst: Instrument) -> float:
        return self.costs_for(symbol).spread_points * inst.point_size * self.cost_multiplier

    def _slip_price(self, symbol: str, inst: Instrument) -> float:
        return self.costs_for(symbol).slippage_points * inst.point_size * self.cost_multiplier

    def market_entry_price(self, symbol: str, inst: Instrument, side: Side, raw: float) -> float:
        """Long pays the ask + slip; short receives the bid - slip."""
        cost = self._spread_price(symbol, inst) / 2 + self._slip_price(symbol, inst)
        return raw + cost if side is Side.LONG else raw - cost

    def market_exit_price(self, symbol: str, inst: Instrument, side: Side, raw: float) -> float:
        cost = self._spread_price(symbol, inst) / 2 + self._slip_price(symbol, inst)
        return raw - cost if side is Side.LONG else raw + cost

    def stop_exit_price(self, symbol: str, inst: Instrument, side: Side, stop: float) -> float:
        """Stop orders slip; spread is already embedded in the trigger."""
        slip = self._slip_price(symbol, inst)
        return stop - slip if side is Side.LONG else stop + slip

    def limit_exit_price(self, side: Side, limit: float) -> float:
        return limit  # take-profit limit fills at the limit price

    def commission(self, symbol: str, volume_lots: float) -> Decimal:
        """One side. Caller applies it at entry and at exit."""
        c = self.costs_for(symbol).commission_per_lot_side
        return (c * Decimal(str(volume_lots)) * Decimal(str(self.cost_multiplier))).quantize(
            Decimal("0.01")
        )

    def swap_charge(self, symbol: str, inst: Instrument, side: Side, volume_lots: float) -> Decimal:
        """Signed financing for one night held past rollover (negative = cost)."""
        sc = self.costs_for(symbol)
        pts = sc.swap_points_long if side is Side.LONG else sc.swap_points_short
        money = pts * Decimal(str(inst.pip_value_per_lot())) * Decimal(str(volume_lots))
        return (money * Decimal(str(self.cost_multiplier))).quantize(Decimal("0.01"))


# Placeholder defaults — ASSUMPTIONS to be replaced by the locked
# pre-registration cost model before any evaluation verdict is issued.
DEFAULT_COST_MODEL = CostModel(
    per_symbol={
        "EURUSD": SymbolCosts(
            spread_points=1.0, commission_per_lot_side=Decimal("3.50"),
            slippage_points=0.5, swap_points_long=Decimal("-6.5"), swap_points_short=Decimal("1.5"),
        ),
        "GBPUSD": SymbolCosts(
            spread_points=1.5, commission_per_lot_side=Decimal("3.50"),
            slippage_points=0.8, swap_points_long=Decimal("-4.0"), swap_points_short=Decimal("0.5"),
        ),
        "XAUUSD": SymbolCosts(
            spread_points=15.0, commission_per_lot_side=Decimal("0.00"),
            slippage_points=8.0, swap_points_long=Decimal("-30.0"), swap_points_short=Decimal("10.0"),
        ),
        "US500": SymbolCosts(
            spread_points=5.0, commission_per_lot_side=Decimal("0.00"),
            slippage_points=2.0, swap_points_long=Decimal("-8.0"), swap_points_short=Decimal("2.0"),
        ),
    }
)
