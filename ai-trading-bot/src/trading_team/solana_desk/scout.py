"""AGENT 1: SCOUT — polls DexScreener for new Solana pairs.

Blueprint: poll newly created/trending pools every cycle, extract mint
address, pool address and base metrics. Public API, no key required.
On fetch failure the scan returns empty (a quiet cycle, not a crash).
"""

from __future__ import annotations

from ..exceptions import DataQualityError
from ..logconf import get_logger
from .models import Candidate

log = get_logger("solana_desk.scout")

PROFILES_URL = "https://api.dexscreener.com/token-profiles/latest/v1"
TOKEN_PAIRS_URL = "https://api.dexscreener.com/latest/dex/tokens/{mint}"


class DexScreenerScout:
    def __init__(self, timeout: int = 10, max_candidates: int = 25) -> None:
        self.timeout = timeout
        self.max_candidates = max_candidates

    def poll(self) -> list[Candidate]:
        """Latest Solana token profiles enriched with best-liquidity pair."""
        from .http import get_json  # late import keeps tests cheap

        try:
            profiles = get_json(PROFILES_URL, self.timeout)
        except DataQualityError as e:
            log.warning("scout poll failed: %s", e)
            return []
        if not isinstance(profiles, list):
            return []

        out: list[Candidate] = []
        for p in profiles:
            if not isinstance(p, dict) or p.get("chainId") != "solana":
                continue
            mint = p.get("tokenAddress")
            if not mint:
                continue
            metrics, pair = self._metrics(mint)
            symbol = self._symbol(p, metrics)
            out.append(Candidate(mint=mint, symbol=symbol,
                                 pair_address=pair, metrics=metrics))
            if len(out) >= self.max_candidates:
                break
        return out

    def _metrics(self, mint: str) -> tuple[dict, str]:
        """Best-liquidity pair metrics for a mint; {} if unreachable."""
        from .http import get_json

        try:
            data = get_json(TOKEN_PAIRS_URL.format(mint=mint), self.timeout)
        except DataQualityError as e:
            log.warning("pair fetch %s failed: %s", mint[:8], e)
            return {}, ""
        pairs = data.get("pairs") or [] if isinstance(data, dict) else []
        sol = [x for x in pairs if x.get("chainId") == "solana"] or pairs
        if not sol:
            return {}, ""
        best = max(sol, key=lambda x: (x.get("liquidity") or {}).get("usd") or 0)
        return {
            "volume_h1": (best.get("volume") or {}).get("h1"),
            "liquidity_usd": (best.get("liquidity") or {}).get("usd"),
            "price_usd": _f(best.get("priceUsd")),
            "symbol": (best.get("baseToken") or {}).get("symbol"),
            "pair_created_at": best.get("pairCreatedAt"),
            "txns_h1_buys": ((best.get("txns") or {}).get("h1") or {}).get("buys"),
            "txns_h1_sells": ((best.get("txns") or {}).get("h1") or {}).get("sells"),
        }, best.get("pairAddress") or ""

    def _symbol(self, profile: dict, metrics: dict) -> str:
        if metrics.get("symbol"):
            return str(metrics["symbol"])
        desc = profile.get("description") or ""
        return desc.split()[0][:12] if desc else "?"


def _f(v) -> float | None:
    try:
        return float(v)
    except (TypeError, ValueError):
        return None
