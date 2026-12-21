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

/** Use deterministic candle-engine levels and rule checks rather than trusting AI-generated numbers. */
export function groundPlanInSignal(plan: TradePlan, signal: InstrumentSignal): TradePlan {
  const levels = { entry: signal.entry, stop: signal.stop, target: signal.target };
  const geometry = planGeometry(levels);
  const sideConflictsWithTrend =
    (signal.side === "long" && signal.trend === "bearish") ||
    (signal.side === "short" && signal.trend === "bullish");

  let verdict: TradePlan["verdict"];
  if (!signal.pattern) verdict = "rejected";
  else if (signal.side === "none" || sideConflictsWithTrend || signal.trend === "neutral") verdict = "watchlist";
  else if (!geometry || (signal.side === "long" ? geometry.side !== "Long" : geometry.side !== "Short") || geometry.rr < 2) verdict = "rejected";
  else verdict = "approved";

  const riskNote = signal.symbol === "NAS100"
    ? "Levels are from the QQQ ETF proxy, not NAS100 execution prices; confirm your broker quote and size from percentage distance."
    : "Levels are candle-derived, not broker fills; confirm the live quote, costs and account risk before any decision.";

  return {
    ...plan,
    symbol: signal.symbol,
    verdict,
    bias: signal.trend,
    setup: signal.pattern,
    ...levels,
    riskNote,
  };
}

export function canProceedWithPlan(
  plan: TradePlan,
  guard: { ready: boolean; locked: boolean },
) {
  const geometry = planGeometry(plan);
  return plan.verdict === "approved" && geometry !== null && geometry.rr >= 2 && guard.ready && !guard.locked;
}