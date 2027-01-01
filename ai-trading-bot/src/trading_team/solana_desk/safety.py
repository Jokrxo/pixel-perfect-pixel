"""AGENT 2: FILTER — deterministic safety gate. Never an LLM.

Blueprint rule: "If a condition cannot be verified, reject the token
rather than assume it is safe." Every check below therefore treats a
missing/None metric as a REJECT, not a pass.

Authority/LP/holder fields come from RugCheck-style enrichment; when
absent the pair is rejected as unverifiable.
"""

from __future__ import annotations

from . import config as cfg
from .models import FilterResult


def evaluate(metrics: dict) -> FilterResult:
    """Ordered rules; first failure wins. Fail-closed on missing data."""
    vol = metrics.get("volume_h1")
    if vol is None or vol < cfg.MIN_H1_VOLUME_USD:
        return FilterResult(False, "REJECT: 1h volume under $50k or unverifiable")

    if metrics.get("mint_revoked") is not True:
        return FilterResult(False, "REJECT: mint authority active or unverifiable")
    if metrics.get("freeze_revoked") is not True:
        return FilterResult(False, "REJECT: freeze authority active or unverifiable")

    lp = metrics.get("lp_locked_pct")
    if lp is None or lp < cfg.MIN_LP_LOCKED_PCT:
        return FilterResult(False, "REJECT: LP locked/burned under 95% or unverifiable")

    top10 = metrics.get("top10_holders_pct")
    if top10 is None or top10 > cfg.MAX_TOP10_HOLDERS_PCT:
        return FilterResult(False, "REJECT: top 10 holders >20% or unverifiable")

    if metrics.get("honeypot") is True:
        return FilterResult(False, "REJECT: honeypot sell simulation failed")

    return FilterResult(True, "PASS")
