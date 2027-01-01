"""RugCheck enrichment — authority / LP / holder metrics for FILTER.

https://api.rugcheck.xyz — public, no key. Normalised keys:
  mint_revoked, freeze_revoked, lp_locked_pct, top10_holders_pct, honeypot
Missing keys => FILTER rejects (unverifiable), per blueprint.
"""

from __future__ import annotations

from ..exceptions import DataQualityError
from ..logconf import get_logger
from .http import get_json

log = get_logger("solana_desk.enrich")

REPORT_URL = "https://api.rugcheck.xyz/v1/tokens/{mint}/report"


def enrich(mint: str, timeout: int = 10) -> dict:
    """Return normalised safety metrics; {} when unreachable."""
    try:
        rep = get_json(REPORT_URL.format(mint=mint), timeout)
    except DataQualityError as e:
        log.warning("rugcheck %s failed: %s", mint[:8], e)
        return {}
    if not isinstance(rep, dict):
        return {}

    markets = rep.get("markets") or []
    lp_locked = None
    for m in markets:
        lp = m.get("lp") or {}
        pct = lp.get("lpLockedPct")
        if pct is not None:
            lp_locked = max(lp_locked or 0.0, float(pct))

    top10 = rep.get("topHoldersPct") or rep.get("topHolders", None)
    if isinstance(top10, list):
        top10 = sum(float(h.get("pct") or 0) for h in top10[:10])

    risks = {r.get("name", "").lower() for r in rep.get("risks") or []}
    mint_active = any("mint authority" in r for r in risks)
    freeze_active = any("freeze authority" in r for r in risks)

    return {
        "mint_revoked": not mint_active,
        "freeze_revoked": not freeze_active,
        "lp_locked_pct": lp_locked,
        "top10_holders_pct": float(top10) if top10 is not None else None,
        "honeypot": bool(rep.get("honeypot", {}).get("isHoneypot"))
        if isinstance(rep.get("honeypot"), dict) else None,
        "rugcheck_score": rep.get("score"),
    }
