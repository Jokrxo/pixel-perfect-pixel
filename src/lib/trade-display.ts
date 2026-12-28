import type { TradePlan } from "@/lib/analyst.functions";
import type { InstrumentSignal } from "@/lib/signals.server";

export function planGeometry(plan: Pick<TradePlan, "entry" | "stop" | "target">) {
  const { entry, stop, target } = plan;
  if (
    entry === null || stop === null || target === null ||
    ![entry, stop, target].every(Number.isFinite) || entry <= 0 || stop <= 0 || target <= 0
  ) return null;
  const long = stop < entry && target > entry;
  const short = stop > entry && target < entry;
  if (!long && !short) return null;
  const risk = Math.abs(entry - stop);
  const reward = Math.abs(target - entry);
  const rr = reward / risk;
  const stopPct = risk / entry * 100;
  if (risk <= 0 || ![risk, reward, rr, stopPct].every(Number.isFinite)) return null;
  return { entry, stop, target, risk, reward, rr, stopPct, side: long ? "Long" : "Short" };
}

export const MAX_CANDLE_AGE_MS = 30 * 60_000;

export function candleFreshness(asOf: string | null | undefined, nowMs = Date.now()) {
  if (!asOf) return { fresh: false, ageMs: null, reason: "The candle timestamp is missing." };
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(asOf)
    ? `${asOf.replace(" ", "T")}Z`
    : asOf;
  const time = Date.parse(normalized);
  if (!Number.isFinite(time)) return { fresh: false, ageMs: null, reason: "The candle timestamp is invalid." };
  const ageMs = nowMs - time;
  if (ageMs < 0) return { fresh: false, ageMs, reason: "The candle timestamp is in the future." };
  return ageMs <= MAX_CANDLE_AGE_MS
    ? { fresh: true, ageMs, reason: null }
    : { fresh: false, ageMs, reason: "The 15-minute candle is older than the 30-minute limit." };
}

export function applyFreshnessGate(plan: TradePlan, nowMs = Date.now()): TradePlan {
  const freshness = candleFreshness(plan.marketAsOf, nowMs);
  if (freshness.fresh) return plan;
  return {
    ...plan,
    verdict: "rejected",
    summary: "Rejected automatically because this market snapshot is stale or has no valid timestamp.",
    riskNote: freshness.reason ?? "Candle freshness could not be confirmed.",
  };
}

/** Use deterministic candle-engine levels and rule checks rather than trusting AI-generated numbers. */
export function groundPlanInSignal(plan: TradePlan, signal: InstrumentSignal, nowMs = Date.now()): TradePlan {
  const levels = { entry: signal.entry, stop: signal.stop, target: signal.target };
  const geometry = planGeometry(levels);
  const freshness = candleFreshness(signal.asOf, nowMs);
  const sideConflictsWithTrend =
    (signal.side === "long" && signal.trend === "bearish") ||
    (signal.side === "short" && signal.trend === "bullish");

  let verdict: TradePlan["verdict"];
  if (!freshness.fresh) verdict = "rejected";
  else if (!signal.pattern) verdict = "rejected";
  else if (signal.side === "none" || sideConflictsWithTrend || signal.trend === "neutral") verdict = "watchlist";
  else if (!geometry || (signal.side === "long" ? geometry.side !== "Long" : geometry.side !== "Short") || geometry.rr < 2) verdict = "rejected";
  else verdict = "approved";

  const riskNote = !freshness.fresh
    ? freshness.reason ?? "Candle freshness could not be confirmed."
    : signal.symbol === "NAS100"
    ? "Levels are from the QQQ ETF proxy, not NAS100 execution prices; confirm your broker quote and size from percentage distance."
    : "Levels are candle-derived, not broker fills; confirm the live quote, costs and account risk before any decision.";

  return applyFreshnessGate({
    ...plan,
    symbol: signal.symbol,
    verdict,
    bias: signal.trend,
    setup: signal.pattern,
    marketAsOf: signal.asOf,
    ...levels,
    riskNote,
  }, nowMs);
}

export function canProceedWithPlan(
  plan: TradePlan,
  guard: { ready: boolean; locked: boolean; limits: { max_daily_loss: number | null } },
  nowMs = Date.now(),
) {
  const geometry = planGeometry(plan);
  const hasDailyLossLimit = guard.limits.max_daily_loss !== null && guard.limits.max_daily_loss > 0;
  return plan.verdict === "approved" &&
    candleFreshness(plan.marketAsOf, nowMs).fresh &&
    geometry !== null && geometry.rr >= 2 &&
    hasDailyLossLimit && guard.ready && !guard.locked;
}