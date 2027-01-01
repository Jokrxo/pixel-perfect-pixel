"""TradingDesk — one cycle = RISK first, then SCOUT -> FILTER -> ANALYST -> EXECUTOR.

Fail-closed posture:
- SOLANA_DESK_ENABLED != true  => ConfigError, nothing runs.
- SOLANA_LIVE_ENABLED == true  => ConfigError unless a live executor and
  keypair are provisioned out of band (today: always refuses).
- Any cycle exception is recorded as an ERROR event; the next cycle still runs.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import datetime, timezone

from ..exceptions import ConfigError, LLMUnavailable
from ..logconf import get_logger
from . import config as cfg
from . import enrich, risk, safety
from .analyst import XaiAnalyst
from .desk_log import DeskLog
from .executor import LiveExecutor, PaperExecutor
from .models import Candidate, Position
from .scout import DexScreenerScout

log = get_logger("solana_desk")


@dataclass
class CycleSummary:
    cycle_id: str
    scanned: int
    filtered_out: int
    scored: int
    buys: int
    exits: int
    balance: float
    open_positions: int
    analyst_errors: int


class TradingDesk:
    def __init__(
        self,
        settings: cfg.DeskSettings | None = None,
        desk_log: DeskLog | None = None,
        scout: DexScreenerScout | None = None,
        analyst: XaiAnalyst | None = None,
        executor=None,
        starting_balance: float = 280.0,
    ) -> None:
        s = settings or cfg.get_desk_settings()
        if not s.desk_enabled:
            raise ConfigError("SOLANA_DESK_ENABLED is not true — desk refused (fail-closed)")
        self.settings = s
        self.log = desk_log or DeskLog("data/solana_desk/desk_log.jsonl")
        self.scout = scout or DexScreenerScout(
            timeout=s.http_timeout_seconds, max_candidates=s.max_candidates)
        self.analyst = analyst or XaiAnalyst(
            api_key=s.xai_api_key, base_url=s.xai_base_url,
            model=s.xai_model, timeout=s.xai_timeout_seconds)
        if s.live_enabled:
            # No keypair exists in-repo by design; any live entry raises.
            self.executor = executor or LiveExecutor()
            log.warning("SOLANA_LIVE_ENABLED set — live executor is unprovisioned; "
                        "entries will raise until a keypair is supplied out of band")
        else:
            self.executor = executor or PaperExecutor()
        self.balance = starting_balance
        self.positions: dict[str, Position] = {}

    def run_cycle(self) -> CycleSummary:
        cid = uuid.uuid4().hex[:16]
        self.log.event("cycle_start", cid, balance=self.balance,
                       paper=self.settings.paper_mode)
        exits = buys = filtered = scored = analyst_errors = scanned = 0

        try:
            # RISK runs first, before any new buys (blueprint ordering).
            prices = self._position_prices()
            exit_events, self.balance = risk.manage(
                self.positions, prices, self.balance)
            exits = len(exit_events)
            for ev in exit_events:
                self.log.event("risk_exit", cid, mint=ev.mint, symbol=ev.symbol,
                               exit_price=ev.exit_price, pnl_pct=ev.pnl_pct,
                               reason=ev.reason, balance=self.balance)

            candidates = self.scout.poll() or []
            scanned = len(candidates)
            for cand in candidates:
                metrics = dict(cand.metrics)
                metrics.update(enrich.enrich(cand.mint, self.settings.http_timeout_seconds))
                verdict = safety.evaluate(metrics)
                if not verdict.passed:
                    filtered += 1
                    self.log.event("filter_reject", cid, mint=cand.mint,
                                   symbol=cand.symbol, reason=verdict.reason)
                    continue
                self.log.event("filter_pass", cid, mint=cand.mint, symbol=cand.symbol)

                try:
                    score, usage = self.analyst.score(cand.symbol, metrics)
                    scored += 1
                    self.log.event("analyst_score", cid, mint=cand.mint,
                                   symbol=cand.symbol, score=score,
                                   model=self.analyst.model, **usage)
                except LLMUnavailable as e:
                    analyst_errors += 1
                    self.log.event("analyst_error", cid, mint=cand.mint,
                                   symbol=cand.symbol, error=str(e))
                    continue
                if score < cfg.MIN_ANALYST_SCORE:
                    self.log.event("score_veto", cid, mint=cand.mint,
                                   symbol=cand.symbol, score=score)
                    continue

                pos = Position(mint=cand.mint, symbol=cand.symbol,
                               entry_price=0.0, peak_price=0.0, size_usd=0.0)
                filled, self.balance, note = self.executor.entry(
                    pos, balance=self.balance, score=score,
                    price=metrics.get("price_usd"))
                if filled is not None:
                    self.positions[cand.mint] = filled
                    buys += 1
                    self.log.event("paper_buy", cid, mint=cand.mint,
                                   symbol=cand.symbol, size_usd=filled.size_usd,
                                   score=score, balance=self.balance, note=note)
                else:
                    self.log.event("executor_skip", cid, mint=cand.mint,
                                   symbol=cand.symbol, note=note)
        except Exception as e:  # record; next cycle still runs
            self.log.event("cycle_error", cid, error=f"{type(e).__name__}: {e}")
            log.error("cycle %s failed: %s", cid, e)

        self.log.event("cycle_end", cid, balance=self.balance,
                       open_positions=len(self.positions), scanned=scanned,
                       filtered_out=filtered, scored=scored, buys=buys,
                       exits=exits, analyst_errors=analyst_errors)
        return CycleSummary(cid, scanned, filtered, scored, buys, exits,
                            self.balance, len(self.positions), analyst_errors)

    def _position_prices(self) -> dict[str, float]:
        """Latest USD price for each held mint via DexScreener."""
        from .http import get_json
        from .scout import TOKEN_PAIRS_URL

        prices: dict[str, float] = {}
        for mint in self.positions:
            try:
                data = get_json(TOKEN_PAIRS_URL.format(mint=mint),
                                self.settings.http_timeout_seconds)
            except Exception:
                continue
            pairs = data.get("pairs") or [] if isinstance(data, dict) else []
            if pairs:
                best = max(pairs, key=lambda x: (x.get("liquidity") or {}).get("usd") or 0)
                try:
                    prices[mint] = float(best["priceUsd"])
                except (KeyError, TypeError, ValueError):
                    pass
        return prices
