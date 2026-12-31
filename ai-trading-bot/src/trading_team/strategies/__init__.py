from .base import Strategy
from .breakout import DonchianBreakout
from .mean_reversion import BollingerMeanReversion

# Registry used by the harness. Both entries are BASELINE exercisers —
# the user's pre-registered strategy will be added under its own name.
STRATEGY_REGISTRY = {
    DonchianBreakout.name: DonchianBreakout,
    BollingerMeanReversion.name: BollingerMeanReversion,
}

__all__ = ["Strategy", "DonchianBreakout", "BollingerMeanReversion", "STRATEGY_REGISTRY"]
