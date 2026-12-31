"""API spend ledger — every LLM call is metered, caps are hard (v2.2 §11).

Rules:
- Every call records timestamp, agent, model, tokens, estimated cost.
- Per-day and per-phase caps are USER-SUPPLIED (env). Unset => calls
  refused (fail-closed): no cap configured means no spend authorised.
- A refused call is itself recorded with refused=True and the reason.
- Never exceed a cap to "finish the test".
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .db.models import ApiSpendLedger
from .exceptions import BudgetExceeded, ConfigError

# Rough per-model price guesses for cost estimation only (USD per 1M tokens).
# Not authoritative — the user-supplied caps are the control, these are meters.
MODEL_PRICE_PER_1M = {
    "meta/llama-3.3-70b-instruct": (Decimal("0.40"), Decimal("0.40")),
}


def estimate_cost(model: str, input_tokens: int, output_tokens: int) -> Decimal:
    pin, pout = MODEL_PRICE_PER_1M.get(model, (Decimal("1.00"), Decimal("1.00")))
    cost = (Decimal(input_tokens) * pin + Decimal(output_tokens) * pout) / Decimal(1_000_000)
    return cost.quantize(Decimal("0.000001"))


def spend_since(session: Session, since: datetime) -> Decimal:
    q = select(func.coalesce(func.sum(ApiSpendLedger.estimated_cost_usd), 0)).where(
        ApiSpendLedger.created_at >= since, ApiSpendLedger.refused.is_(False)
    )
    return Decimal(str(session.execute(q).scalar_one()))


def record_call(
    session: Session,
    *,
    agent: str,
    model: str,
    input_tokens: int,
    output_tokens: int,
    cycle_id: str | None = None,
) -> ApiSpendLedger:
    """Meter a completed call. Enforce caps BEFORE calling the provider
    via require_budget()."""
    row = ApiSpendLedger(
        agent=agent, model=model, cycle_id=cycle_id,
        input_tokens=input_tokens, output_tokens=output_tokens,
        estimated_cost_usd=estimate_cost(model, input_tokens, output_tokens),
    )
    session.add(row)
    session.flush()
    return row


def require_budget(
    session: Session,
    *,
    agent: str,
    model: str,
    daily_cap: float | None,
    phase_cap: float | None,
    phase_started_at: datetime,
    cycle_id: str | None = None,
) -> None:
    """Hard cap check. Raises BudgetExceeded and records the refusal.
    Unset caps are a ConfigError — no spend is authorised without them."""
    if daily_cap is None or phase_cap is None:
        raise ConfigError(
            "API caps unset (API_DAILY_CAP_USD / API_PHASE_CAP_USD) — "
            "LLM calls are disabled until the user supplies them."
        )

    today = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    daily = spend_since(session, today)
    phase = spend_since(session, phase_started_at)

    reason = None
    if daily >= Decimal(str(daily_cap)):
        reason = f"daily cap reached ({daily} >= {daily_cap} USD)"
    elif phase >= Decimal(str(phase_cap)):
        reason = f"phase cap reached ({phase} >= {phase_cap} USD)"

    if reason:
        session.add(ApiSpendLedger(
            agent=agent, model=model, cycle_id=cycle_id,
            estimated_cost_usd=0, refused=True, refusal_reason=reason,
        ))
        session.flush()
        raise BudgetExceeded(reason)
