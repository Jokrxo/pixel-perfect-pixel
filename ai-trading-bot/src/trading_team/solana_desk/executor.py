"""AGENT 4: EXECUTOR — position sizing and entry discipline.

Blueprint: size = 0.08 x current balance, never more; one entry per
token ever (no averaging down, no re-entry); ~1.5% simulated slippage
+ swap fees deducted on paper fills.

Live path: a real Jupiter swap needs a wallet keypair that is NOT in
this repo by design. LiveExecutor refuses unless SOLANA_LIVE_ENABLED
is true AND a keypair is provisioned out of band — today that always
means refusal (fail-closed).
"""

from __future__ import annotations

from ..exceptions import ConfigError
from ..logconf import get_logger
from . import config as cfg
from .models import Position

log = get_logger("solana_desk.executor")


class PaperExecutor:
    """Simulated fills. balance is mutated by the desk, not here."""

    def __init__(self) -> None:
        self.traded_mints: set[str] = set()

    def entry(self, position: Position, *, balance: float, score: float,
              price: float | None) -> tuple[Position | None, float, str]:
        """Return (position_or_None, new_balance, note)."""
        mint = position.mint
        if mint in self.traded_mints:
            return None, balance, "SKIP: already traded this token"
        if score < cfg.MIN_ANALYST_SCORE:
            return None, balance, f"SKIP: score {score:.2f} < {cfg.MIN_ANALYST_SCORE}"
        if price is None or price <= 0:
            return None, balance, "SKIP: no usable price"

        size_usd = round(balance * cfg.MAX_POSITION_PCT, 2)
        if size_usd <= 0:
            return None, balance, "SKIP: balance too small"
        effective = round(size_usd * (1 - cfg.PAPER_SLIPPAGE_PCT), 2)
        self.traded_mints.add(mint)
        position.entry_price = price
        position.peak_price = price
        position.size_usd = effective
        return position, round(balance - size_usd, 2), (
            f"BUY {position.symbol} {mint[:8]}... size=${size_usd} "
            f"(slippage->{effective}) score={score:.2f}"
        )


class LiveExecutor:
    """Placeholder hard-stop: real swaps are not provisioned."""

    def entry(self, *args, **kwargs):
        raise ConfigError(
            "LiveExecutor invoked but live swaps are not provisioned "
            "(no wallet keypair in repo). Paper mode only."
        )
